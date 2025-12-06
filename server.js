require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const { google } = require('googleapis');

// Local modules
const db = require('./src/database');
const GameEngine = require('./src/gameEngine');
const YouTubePoller = require('./src/youtubePoller');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize Systems
const gameEngine = new GameEngine(io, db);
const youtubePoller = new YouTubePoller(gameEngine, io);
const AutoplayManager = require('./src/autoplayManager');
const autoplayManager = new AutoplayManager(gameEngine, io);

// Hook into Game Loop
// We need to know when a question ends to schedule the next one.
// GameEngine emits 'questionEnded' via IO, but we can also attach a listener if we modify GameEngine 
// OR just listen to the socket event if we were a client, but we are server.
// Easier: Modify GameEngine to emit an internal event or just monkey-patch/wrap.
// Let's wrap endQuestion or listen to internal logic. 
// Actually since we passed 'io' to GameEngine, we can just intercept the emit? 
// No, cleaner to add a callback or event emitter to gameEngine.
// For now, let's just use a simple hack: override the `endQuestion` or just emit a specific event internally.
// But wait, `server.js` doesn't see `questionEnded` unless GameEngine extends EventEmitter.
// Let's assume for this prototype we just add a manual hook.

// Monkey-patch gameEngine.endQuestion to trigger autoplay
const originalEndQuestion = gameEngine.endQuestion.bind(gameEngine);
gameEngine.endQuestion = () => {
    originalEndQuestion();
    if (autoplayManager.active) {
        autoplayManager.scheduleNext();
    }
};

// --- Google Auth Setup (Server-side) ---
// Note: In a real production app, you'd implement the full OAuth2 flow.
// For this prototype, we'll assume using an API Key or pre-generated tokens from env if available,
// or just rely on manual simulation/logging if credentials aren't present.
let authClient = null;
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.REFRESH_TOKEN) {
    const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        'http://localhost:3000/oauth2callback' // Placeholder redirect
    );
    oauth2Client.setCredentials({
        refresh_token: process.env.REFRESH_TOKEN
    });
    authClient = oauth2Client;
    console.log("Google Auth initialized with refresh token.");
} else if (process.env.GOOGLE_API_KEY) {
    // API Key fallback (some endpoints might work, but liveChat usually needs OAuth)
    authClient = process.env.GOOGLE_API_KEY;
    console.log("Google Auth initialized with API Key.");
} else {
    console.warn("No Google Credentials found in .env. YouTube Poller will not connect to real API.");
}

// Start Poller if credentials and video ID exist
if (authClient && process.env.VIDEO_ID) {
    youtubePoller.init(authClient, process.env.VIDEO_ID);
}


// --- Routes ---

// Serve Admin Page
app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Serve Overlay
app.get('/overlay', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'overlay.html'));
});

// API: Start a Question
app.post('/ask', (req, res) => {
    // Basic auth check using a secret in header or query, or just open for prototype
    const secret = req.headers['x-admin-secret'];
    if (process.env.ADMIN_SECRET && secret !== process.env.ADMIN_SECRET) {
        return res.status(403).json({ error: 'Unauthorized' });
    }

    const { question, answer, durationSeconds, points, fuzzyThreshold, options, type } = req.body;

    if (!question || !answer) {
        return res.status(400).json({ error: 'Question and Answer are required' });
    }

    const questionData = {
        id: Date.now().toString(),
        question,
        answer,
        durationSeconds: durationSeconds || 30,
        points: points || 10,
        fuzzyThreshold: fuzzyThreshold || 0.8,
        options: options || null,
        type: type || 'text'
    };

    gameEngine.startQuestion(questionData);
    res.json({ success: true, message: 'Question started', data: questionData });
});

app.post('/stop-question', (req, res) => {
    const secret = req.headers['x-admin-secret'];
    if (process.env.ADMIN_SECRET && secret !== process.env.ADMIN_SECRET) {
        return res.status(403).json({ error: 'Unauthorized' });
    }

    gameEngine.endQuestion();
    res.json({ success: true, message: 'Question stopped' });
});

// API: Get Presets
app.get('/api/presets', (req, res) => {
    try {
        const questions = require('./src/questions');
        const grouped = questions.reduce((acc, q) => {
            acc[q.category] = acc[q.category] || [];
            acc[q.category].push(q);
            return acc;
        }, {});
        res.json(grouped);
    } catch (e) {
        res.status(500).json({ error: "Could not load presets" });
    }
});

// API: Get Leaderboard
app.get('/api/leaderboard', async (req, res) => {
    try {
        const rows = await db.getLeaderboard(20);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// API: Reset Leaderboard
app.post('/api/reset', async (req, res) => {
    const secret = req.headers['x-admin-secret'];
    if (process.env.ADMIN_SECRET && secret !== process.env.ADMIN_SECRET) {
        return res.status(403).json({ error: 'Unauthorized' });
    }
    await db.resetLeaderboard();
    io.emit('leaderboard', []);
    res.json({ success: true, message: 'Leaderboard reset' });
});

// API: Autoplay Control
app.post('/api/autoplay/start', (req, res) => {
    const { category, intermission } = req.body;
    const questions = require('./src/questions');

    // Filter questions by category
    const setQuestions = questions.filter(q => q.category === category);

    if (setQuestions.length === 0) {
        return res.status(404).json({ error: 'No questions found for category' });
    }

    autoplayManager.startSet(setQuestions, category, intermission || 10);
    res.json({ success: true, message: `Autoplay started for ${category}` });
});

app.post('/api/autoplay/stop', (req, res) => {
    autoplayManager.stop();
    gameEngine.endQuestion(); // Also stop current question
    res.json({ success: true, message: 'Autoplay stopped' });
});

// API: Simulate Chat Message (For testing without YouTube)
app.post('/api/simulate-chat', (req, res) => {
    const secret = req.headers['x-admin-secret'];
    // Allow simulation in dev mode or with secret
    if (process.env.NODE_ENV === 'production' && (!process.env.ADMIN_SECRET || secret !== process.env.ADMIN_SECRET)) {
        return res.status(403).json({ error: 'Unauthorized' });
    }

    const { user, message } = req.body;
    // user: { id, name }
    if (!user || !message) {
        return res.status(400).json({ error: 'User and Message required' });
    }

    console.log(`[SIMULATION] ${user.name}: ${message}`);
    gameEngine.checkAnswer(user, message);
    res.json({ success: true });
});


// Socket.IO Connection
io.on('connection', (socket) => {
    console.log('Client connected');

    // Send current state
    if (gameEngine.currentQuestion && gameEngine.currentQuestion.active) {
        socket.emit('newQuestion', gameEngine.currentQuestion);
    }

    db.getLeaderboard().then(rows => socket.emit('leaderboard', rows));

    socket.on('disconnect', () => {
        console.log('Client disconnected');
    });
});


const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Overlay available at http://localhost:${PORT}/overlay`);
    console.log(`Admin available at http://localhost:${PORT}/admin`);
});
