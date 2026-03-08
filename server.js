/**
 * APH Pharmacy — Real-Time Sync Server
 * ------------------------------------
 * Replaces localStorage-only sync so the Kiosk and Pharmacy
 * dashboard work across any browser / device / network.
 *
 * Stack: Node.js + ws (WebSocket) + express (static files)
 *
 * Install:  npm install ws express
 * Run:      node server.js
 * Default port: 3000  (set PORT env var to override)
 *
 * Subdomain deployment (e.g. Render / Railway / VPS):
 *   - Point your subdomain DNS to the server IP
 *   - Set PORT=443 + add TLS termination (or use a reverse proxy like nginx/caddy)
 *   - The HTML files auto-detect wss:// when served over HTTPS
 */

const express   = require('express');
const http      = require('http');
const { WebSocketServer, WebSocket } = require('ws');
const path      = require('path');

const PORT = process.env.PORT || 3000;

// ── In-memory store (survives tab refreshes; lost on server restart) ──────────
// For persistence across restarts, swap with a JSON file or SQLite.
let state = {
  allQueues:     {},   // { 'YYYY-MM-DD': [ ...patients ] }
  queueCounters: {}    // { 'YYYY-MM-DD': number }
};

// ── Express app (serves static HTML files) ───────────────────────────────────
const app    = express();
const server = http.createServer(app);

app.use(express.static(path.join(__dirname, 'public')));

// Health check
app.get('/health', (_req, res) => res.json({ ok: true, patients: Object.values(state.allQueues).flat().length }));

// ── WebSocket server ──────────────────────────────────────────────────────────
const wss = new WebSocketServer({ server });

function broadcast(data, excludeSocket = null) {
  const msg = JSON.stringify(data);
  wss.clients.forEach(client => {
    if (client !== excludeSocket && client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  });
}

wss.on('connection', (ws, req) => {
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  console.log(`[WS] Client connected: ${ip}  (total: ${wss.clients.size})`);

  // Send full current state to the newly connected client
  ws.send(JSON.stringify({ type: 'FULL_STATE', payload: state }));

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    switch (msg.type) {

      // Kiosk: patient checked in
      case 'CHECKIN': {
        const { dateKey, patient, counter } = msg.payload;
        if (!state.allQueues[dateKey]) state.allQueues[dateKey] = [];
        // Deduplicate by patient id
        if (!state.allQueues[dateKey].find(p => p.id === patient.id)) {
          state.allQueues[dateKey].unshift(patient);
        }
        state.queueCounters[dateKey] = counter;
        console.log(`[CHECKIN] ${patient.name} → ${patient.queueNum} (${dateKey})`);
        // Relay to all OTHER clients (pharmacy dashboards)
        broadcast({ type: 'CHECKIN', payload: msg.payload }, ws);
        break;
      }

      // Pharmacy: full state update (status change, edit, delete)
      case 'STATE_UPDATE': {
        state = { ...state, ...msg.payload };
        console.log(`[STATE_UPDATE] from pharmacy`);
        broadcast({ type: 'FULL_STATE', payload: state }, ws);
        break;
      }

      // Any client requesting a fresh full state
      case 'GET_STATE': {
        ws.send(JSON.stringify({ type: 'FULL_STATE', payload: state }));
        break;
      }

      default:
        console.warn('[WS] Unknown message type:', msg.type);
    }
  });

  ws.on('close', () => {
    console.log(`[WS] Client disconnected (total: ${wss.clients.size})`);
  });

  ws.on('error', (err) => console.error('[WS] Error:', err.message));
});

// ── Start ─────────────────────────────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`\n✅  APH Sync Server running on http://localhost:${PORT}`);
  console.log(`   Place APH-Kiosk.html and APH-Pharm-modified.html inside ./public/`);
  console.log(`   WebSocket endpoint: ws://localhost:${PORT}\n`);
});
