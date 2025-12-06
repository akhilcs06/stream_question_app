# YouTube Live Quiz System

A real-time quiz system for YouTube Live streams, featuring an OBS overlay, admin panel, and chat integration.

## Features
- **Real-time Chat Polling**: Reads answers directly from YouTube Live chat.
- **OBS Overlay**: Transparent browser source showing questions, timer, and notifications.
- **Leaderboard**: Tracks scores with SQLite persistence.
- **Admin Panel**: Control questions and manage the game.
- **Fuzzy Matching**: Accepts answers with minor typos (configurable).

## Prerequisites
- Node.js (v18+)
- Google Cloud Project with YouTube Data API v3 enabled.
- OBS Studio (for overlay).

## Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Copy `.env.example` to `.env` and fill in your details:
```bash
cp .env.example .env
```

**Google Credentials:**
1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Create a project and enable **YouTube Data API v3**.
3. Create OAuth 2.0 Client credentials (or use an API Key for limited usage).
4. For full chat polling reliability, OAuth is recommended.
5. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `REFRESH_TOKEN` in `.env`.

**Video ID:**
- Set `VIDEO_ID` in `.env` to your active live stream's video ID.

### 3. Run the Server
```bash
npm start
```
Server runs on `http://localhost:3000`.

## Usage

### OBS Setup
1. Add a **Browser Source** in OBS.
2. Set URL to `http://localhost:3000/overlay`.
3. Set Width: 1920, Height: 1080 (or your canvas size).
4. Check "Refresh browser when scene becomes active".

### Admin Control
1. Go to `http://localhost:3000/admin`.
2. Enter the `ADMIN_SECRET` defined in your `.env`.
3. Use the form to send questions.

### Simulation (No YouTube)
If you just want to test without a live stream:
1. Go to the Admin panel.
2. Use the "Chat Simulation" box at the bottom.
3. Enter a username and message to simulate a chat event.

## Security & Safety
- **Anti-Cheat**: Only the first correct answer per user is counted.
- **Rate Limiting**: Built-in simple debounce (extendable).
- **Agent Safety**: `AGENT_SAFE_MODE` is enabled by default in our practices; this code performs no system-level changes outside its directory.

## Testing
Run unit and integration tests:
```bash
npm test
```
