# Project Summary: YouTube Live Quiz System

**Status**: Phase 3 Complete (Autoplay & Sets)
**Tech Stack**: Node.js, Express, Socket.IO, SQLite, YouTube Data API.

## Features
- **Design**: Premium Glassmorphism overlay for OBS.
- **Autoplay**: Queue entire categories of questions to run automatically with intermissions.
- **Content**: Built-in Math & General Knowledge library (`src/questions.js`).
- **Admin**: Control Panel with Presets, Autoplay controls, and Simulation.
- **Engaging**: Overlay shows countdowns during intermissions and celebrates winners.

## Files
- `server.js`: Main backend with Autoplay integration.
- `src/autoplayManager.js`: Handles question sequencing.
- `src/questions.js`: Question library.
- `public/overlay.html`: Premium OBS overlay.
- `public/admin.html`: Admin dashboard.

## How to Run
1. `npm install`
2. Configure `.env` (see README).
3. `npm start`

## Usage
- **Admin**: Go to `http://localhost:3000/admin`.
    - **Manual**: Click a preset → "Go Live".
    - **Autoplay**: Click "▶ Auto" next to a category header. Enter intermission time.
- **OBS**: Add Browser Source `http://localhost:3000/overlay`.
- **Simulation**: Use the bottom box in Admin to test chat.

## Next Steps
- Implement full OAuth2 flow.
- Add sound effects to Overlay.
