const { google } = require('googleapis');

class YouTubePoller {
    constructor(gameEngine, io) {
        this.gameEngine = gameEngine;
        this.io = io;
        this.youtube = google.youtube('v3');
        this.liveChatId = null;
        this.nextPageToken = null;
        this.pollingInterval = 5000;
        this.isPolling = false;
        this.intervalId = null;
    }

    async init(auth, videoId) {
        if (!auth) {
            console.warn('No Google Auth provided. YouTube polling will be disabled.');
            return;
        }
        this.service = google.youtube({ version: 'v3', auth });

        if (videoId) {
            try {
                const response = await this.service.videos.list({
                    part: 'liveStreamingDetails',
                    id: videoId
                });
                const items = response.data.items;
                if (items && items.length > 0) {
                    this.liveChatId = items[0].liveStreamingDetails.activeLiveChatId;
                    console.log(`Found Live Chat ID: ${this.liveChatId}`);
                    this.startPolling();
                } else {
                    console.error('Video not found or not live.');
                }
            } catch (error) {
                console.error('Error fetching video details:', error.message);
            }
        } else {
            console.log("No Video ID provided. Waiting for manual Live Chat ID or simulation.");
        }
    }

    setLiveChatId(chatId) {
        this.liveChatId = chatId;
        if (!this.isPolling) this.startPolling();
    }

    startPolling() {
        if (this.isPolling) return;
        this.isPolling = true;
        console.log('Started polling YouTube chat...');
        this.poll();
    }

    stopPolling() {
        this.isPolling = false;
        if (this.intervalId) clearTimeout(this.intervalId);
        console.log('Stopped polling YouTube chat.');
    }

    async poll() {
        if (!this.isPolling || !this.liveChatId) return;

        try {
            const response = await this.service.liveChatMessages.list({
                liveChatId: this.liveChatId,
                part: 'snippet,authorDetails',
                pageToken: this.nextPageToken
            });

            const data = response.data;
            this.nextPageToken = data.nextPageToken;

            // Adjust polling interval based on API recommendation
            this.pollingInterval = Math.max(data.pollingIntervalMillis || 5000, 1000);

            // Process messages
            if (data.items) {
                data.items.forEach(item => {
                    const message = item.snippet.displayMessage;
                    const user = {
                        id: item.authorDetails.channelId,
                        name: item.authorDetails.displayName,
                        profileImageUrl: item.authorDetails.profileImageUrl
                    };

                    this.gameEngine.checkAnswer(user, message);
                });
            }

        } catch (error) {
            console.error('Error polling chat:', error.message);
            // Backoff slightly on error
            this.pollingInterval = 10000;
        }

        this.intervalId = setTimeout(() => this.poll(), this.pollingInterval);
    }
}

module.exports = YouTubePoller;
