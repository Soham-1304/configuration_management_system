const WebSocket = require('ws');

const service = 'payment';
const env = 'prod';

// Your server accepts query params from the websocket URL
const ws = new WebSocket(`ws://localhost:3000?service=${service}&env=${env}`);

ws.on('open', () => {
  console.log(`Connected and subscribed to ${service}.${env}`);
});

ws.on('message', (data) => {
  try {
    const message = JSON.parse(data.toString());
    console.log('WS MESSAGE:', message);
  } catch (err) {
    console.log('WS RAW:', data.toString());
  }
});

ws.on('close', () => {
  console.log('WebSocket connection closed');
});

ws.on('error', (err) => {
  console.error('WebSocket error:', err.message);
});