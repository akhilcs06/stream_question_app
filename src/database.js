const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, '../sqlite.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        initDb();
    }
});

function initDb() {
    db.run(`CREATE TABLE IF NOT EXISTS leaderboard (
        userId TEXT PRIMARY KEY,
        userName TEXT,
        score INTEGER DEFAULT 0
    )`);
}

function updateScore(userId, userName, points) {
    return new Promise((resolve, reject) => {
        db.run(`INSERT INTO leaderboard (userId, userName, score) 
                VALUES (?, ?, ?) 
                ON CONFLICT(userId) 
                DO UPDATE SET score = score + ?, userName = ?`,
            [userId, userName, points, points, userName],
            function (err) {
                if (err) reject(err);
                else resolve(this.lastID);
            }
        );
    });
}

function getLeaderboard(limit = 10) {
    return new Promise((resolve, reject) => {
        db.all(`SELECT userName, score FROM leaderboard ORDER BY score DESC LIMIT ?`, [limit], (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
}

function resetLeaderboard() {
    return new Promise((resolve, reject) => {
        db.run(`DELETE FROM leaderboard`, (err) => {
            if (err) reject(err);
            else resolve();
        });
    });
}

module.exports = {
    db,
    updateScore,
    getLeaderboard,
    resetLeaderboard
};
