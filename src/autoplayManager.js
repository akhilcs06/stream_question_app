class AutoplayManager {
    constructor(gameEngine, io) {
        this.gameEngine = gameEngine;
        this.io = io;
        this.queue = [];
        this.currentIndex = 0;
        this.active = false;
        this.intermissionTimer = null;
        this.intermissionSeconds = 10;
        this.currentCategory = null;
    }

    startSet(questions, category, intermissionSeconds = 10) {
        this.stop(); // Clear any existing

        this.queue = questions;
        this.currentCategory = category;
        this.intermissionSeconds = intermissionSeconds;
        this.currentIndex = 0;
        this.active = true;

        console.log(`Starting Autoplay Set: ${category} with ${questions.length} questions.`);
        this.playNext();
    }

    stop() {
        this.active = false;
        this.queue = [];
        this.currentCategory = null;
        this.currentIndex = 0;
        if (this.intermissionTimer) clearTimeout(this.intermissionTimer);
        this.io.emit('autoplayStatus', { active: false });
    }

    scheduleNext() {
        if (!this.active) return;

        this.currentIndex++;
        if (this.currentIndex >= this.queue.length) {
            console.log("Autoplay Set Complete.");
            this.stop();
            return;
        }

        console.log(`Autoplay: specific next question in ${this.intermissionSeconds}s...`);

        // Notify frontend of intermission
        this.io.emit('intermission', {
            seconds: this.intermissionSeconds,
            nextQuestionIndex: this.currentIndex + 1,
            totalQuestions: this.queue.length
        });

        this.intermissionTimer = setTimeout(() => {
            this.playNext();
        }, this.intermissionSeconds * 1000);
    }

    playNext() {
        if (!this.active || this.currentIndex >= this.queue.length) return;

        const q = this.queue[this.currentIndex];
        // Ensure unique ID for this instance if needed, or just use preset ID
        // gameEngine expects specific fields

        console.log(`Autoplay: Playing question ${this.currentIndex + 1}/${this.queue.length}`);

        this.gameEngine.startQuestion({
            ...q,
            id: Date.now().toString(), // Force new ID
            totalInSet: this.queue.length,
            currentInSet: this.currentIndex + 1
        });

        this.io.emit('autoplayStatus', {
            active: true,
            category: this.currentCategory,
            current: this.currentIndex + 1,
            total: this.queue.length
        });
    }
}

module.exports = AutoplayManager;
