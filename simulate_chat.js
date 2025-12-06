const http = require('http');

// Configuration
const PORT = 3000;
const HOST = 'localhost';

function simulateMessage(user, message) {
    const data = JSON.stringify({
        user: { id: user.toLowerCase(), name: user },
        message: message
    });

    const options = {
        hostname: HOST,
        port: PORT,
        path: '/api/simulate-chat',
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': data.length,
            // 'x-admin-secret': 'change_this_secret_for_admin_actions' // Uncomment if you enabled auth
        }
    };

    const req = http.request(options, (res) => {
        // console.log(`Sent ${message} from ${user}: ${res.statusCode}`);
    });

    req.on('error', (error) => {
        console.error(error);
    });

    req.write(data);
    req.end();
}

console.log("Starting Simulation...");
console.log("Ensure the server is running on http://localhost:3000 w/ default env");

// Interactive or scripted flow
setTimeout(() => simulateMessage('UserA', 'hello'), 1000);
setTimeout(() => simulateMessage('UserB', 'test'), 1500);
setTimeout(() => simulateMessage('UserC', 'The Answer Is 42'), 2000); // Assuming we ask a question about 42
setTimeout(() => simulateMessage('UserA', '42'), 2500);

console.log("Simulation commands sent. Check server logs and overlay.");
