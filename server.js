const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const brainflow = require('brainflow');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static('public')); // serve frontend

/* // Setup BrainFlow
const params = new brainflow.BrainFlowInputParams();
params.mac_address = 'de:6a:a6:b0:5f:6f'; // <-- replace with your BrainBit MAC */
const MAC_ADDRESS = process.env.BRAINBIT_MAC || 'de:6a:a6:b0:5f:6f'; // Use environment variable or default
const params = new brainflow.BrainFlowInputParams();  
params.mac_address = MAC_ADDRESS; // Set MAC address for BrainBit

const boardId = brainflow.BoardIds.BRAINBIT_BOARD;
const boardShim = new brainflow.BoardShim(boardId, params);

let isStreaming = false;

async function startEEG() {
 /*  await boardShim.prepareSession();
  await boardShim.startStream();
  console.log('BrainBit streaming...'); */
if (isStreaming) {
    console.log('Already streaming EEG data.');
    return;
  }
  try {
    await boardShim.prepareSession();
    await boardShim.startStream();
    console.log('BrainBit streaming...');
    isStreaming = true;

  while (isStreaming) {
    const data = await boardShim.getCurrentBoardData(50); // last 50 samples
  const eegChannels = brainflow.BoardShim.getEegChannels(boardId);
    const eegSample = eegChannels.map((ch) => data[ch]);
    
    // Each element: an array of last 50 samples for 1 channel

    const payload = {
      timestamp: Date.now(),
      data: eegSample,
    };

    // Broadcast to all connected clients
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(payload));
      }
    });

    await new Promise((r) => setTimeout(r, 200)); // ~5Hz update
  }
} catch (error) {
    console.error('Error starting EEG stream:', error);
    isStreaming = false;
  } try {
    await boardShim.stopStream();
    await boardShim.releaseSession();
   } catch (cleanupErr) { console.log('Errror during cleanup:', cleanupErr); 

   }
  }

startEEG().catch(console.error);

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down...');
  isStreaming = false;
  try {
    await boardShim.stopStream();
    await boardShim.releaseSession();
    console.log('Session closed.');
  } catch (err) {
    console.error('Error during shutdown:', err);
  } 
 /*  await boardShim.stopStream();
  await boardShim.releaseSession();
  console.log('\nSession closed.'); */
  process.exit();
});

// Start HTTP server
const PORT = 3000;
server.listen(PORT, () => console.log(`Dashboard at http://localhost:${PORT}`));
