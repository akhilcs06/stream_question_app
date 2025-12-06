const levenshtein = require('fast-levenshtein'); // We might need to install this or implement it simply.
// Actually, let's implement a simple levenshtein or just use strict matching for now as per constraints "default strict". 
// Wait, prompt said "Provide optional fuzzy-match using Levenshtein". I should probably add 'fast-levenshtein' to package.json or implement a small helper. 
// I'll implement a small helper to avoid extra deps if possible, or just add it. `fast-levenshtein` is standard. 
// I'll use a simple implementation to keep deps low for now options, or just exact match as default.

function getLevenshteinDistance(a, b) {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;
    const matrix = [];
    for (let i = 0; i <= b.length; i++) {
        matrix[i] = [i];
    }
    for (let j = 0; j <= a.length; j++) {
        matrix[0][j] = j;
    }
    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j - 1] + 1,
                    matrix[i][j - 1] + 1,
                    matrix[i - 1][j] + 1
                );
            }
        }
    }
    return matrix[b.length][a.length];
}

class GameEngine {
    constructor(io, db) {
        this.io = io;
        this.db = db;
        this.currentQuestion = null;
        this.questionTimeout = null;
        this.answeredUsers = new Set(); // Track users who answered the current question correctly to avoid duplicates
    }

    startQuestion(questionData) {
        // questionData: { id, question, answer, durationSeconds, points, fuzzyThreshold }
        this.currentQuestion = {
            ...questionData,
            startTime: Date.now(),
            active: true
        };
        this.answeredUsers.clear();

        console.log(`Starting question: ${questionData.question}`);
        this.io.emit('newQuestion', this.currentQuestion);

        if (this.questionTimeout) clearTimeout(this.questionTimeout);

        this.questionTimeout = setTimeout(() => {
            this.endQuestion();
        }, questionData.durationSeconds * 1000);
    }

    endQuestion() {
        if (!this.currentQuestion || !this.currentQuestion.active) return;

        console.log('Question ended.');
        this.currentQuestion.active = false;
        this.io.emit('questionEnded');
        this.currentQuestion = null;
    }

    normalizeAnswer(text) {
        if (!text) return '';
        // trim, lowercase, strip punctuation, collapse whitespace
        return text.toString()
            .toLowerCase()
            .replace(/[^\w\s]|_/g, "") // remove punctuation
            .replace(/\s+/g, " ")      // collapse whitespace
            .trim();
    }

    checkAnswer(user, rawMessage) {
        if (!this.currentQuestion || !this.currentQuestion.active) return;
        if (this.answeredUsers.has(user.id)) return; // User already answered this question correctly

        const normalizedInput = this.normalizeAnswer(rawMessage);
        const normalizedTarget = this.normalizeAnswer(this.currentQuestion.answer);

        let isCorrect = false;

        // 1. Direct text match
        if (normalizedInput === normalizedTarget) {
            isCorrect = true;
        }
        // 2. Option Label (A, B, C...) or Number (1, 2, 3...) match
        else if (this.currentQuestion.options && Array.isArray(this.currentQuestion.options)) {
            // Find which option index is the correct answer
            // We assume the strict answer text matches one of the options options.
            // If strict match fails, we try normalized match to find the index.
            let correctIndex = this.currentQuestion.options.findIndex(opt => opt === this.currentQuestion.answer);

            if (correctIndex === -1) {
                // Try normalized match if exact text match fails
                correctIndex = this.currentQuestion.options.findIndex(opt => this.normalizeAnswer(opt) === normalizedTarget);
            }

            if (correctIndex !== -1) {
                const correctLetter = String.fromCharCode(97 + correctIndex); // 97 = 'a'
                const correctNumber = (correctIndex + 1).toString();

                if (normalizedInput === correctLetter || normalizedInput === correctNumber) {
                    isCorrect = true;
                }
            }
        }

        // 3. Fuzzy match (only if not already correct)
        if (!isCorrect && this.currentQuestion.fuzzyThreshold) {
            // Calculate similarity
            const distance = getLevenshteinDistance(normalizedInput, normalizedTarget);
            const maxLength = Math.max(normalizedInput.length, normalizedTarget.length);
            const similarity = 1 - (distance / maxLength);

            if (similarity >= parseFloat(this.currentQuestion.fuzzyThreshold)) {
                isCorrect = true;
            }
        }

        if (isCorrect) {
            console.log(`User ${user.name} answered correctly!`);
            this.answeredUsers.add(user.id);
            this.io.emit('correctAnswer', { user: user.name, answer: this.currentQuestion.answer }); // Notify frontend

            // Update score
            this.db.updateScore(user.id, user.name, this.currentQuestion.points || 1)
                .then(() => this.db.getLeaderboard())
                .then(leaderboard => {
                    this.io.emit('leaderboard', leaderboard);
                })
                .catch(err => console.error('Score update failed', err));
        }
    }
}

module.exports = GameEngine;
