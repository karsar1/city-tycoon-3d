import http from 'node:http';
import os from 'node:os';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';

/** @type {Map<string, { host: import('ws').WebSocket | null, guests: Map<string, import('ws').WebSocket> }>} */
const rooms = new Map();

function getLocalAddresses() {
  const out = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        out.push(net.address);
      }
    }
  }
  return out;
}

function sendJson(ws, payload) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
}

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(
    JSON.stringify({
      ok: true,
      service: 'city-tycoon-3d-relay',
      rooms: rooms.size,
      uptime: Math.round(process.uptime()),
    })
  );
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  let role = '';
  let roomCode = '';
  let peerId = `p_${Math.random().toString(36).slice(2, 10)}`;

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'CREATE_ROOM') {
      roomCode = String(msg.roomCode || '').trim().toUpperCase();
      if (!roomCode) {
        sendJson(ws, { type: 'RELAY_ERROR', message: 'Empty room code' });
        return;
      }
      role = 'host';
      rooms.set(roomCode, { host: ws, guests: new Map() });
      sendJson(ws, { type: 'ROOM_CREATED', roomCode, peerId });
      console.log(`[relay] room created: ${roomCode}`);
      return;
    }

    if (msg.type === 'JOIN_ROOM') {
      roomCode = String(msg.roomCode || '').trim().toUpperCase();
      const room = rooms.get(roomCode);
      if (!room || !room.host || room.host.readyState !== 1) {
        sendJson(ws, { type: 'RELAY_ERROR', message: `Комната ${roomCode} не найдена.` });
        return;
      }
      role = 'guest';
      room.guests.set(peerId, ws);
      sendJson(ws, { type: 'ROOM_JOINED', roomCode, peerId });
      console.log(`[relay] guest ${peerId} joined ${roomCode} (total guests: ${room.guests.size})`);
      return;
    }

    if (msg.type === 'TO_HOST') {
      const room = rooms.get(roomCode);
      if (room && room.host && room.host.readyState === 1) {
        sendJson(room.host, { type: 'FROM_GUEST', peerId, payload: msg.payload });
      }
      return;
    }

    if (msg.type === 'TO_GUEST') {
      const room = rooms.get(roomCode);
      const target = room?.guests.get(msg.peerId);
      if (target && target.readyState === 1) {
        sendJson(target, { type: 'FROM_HOST', payload: msg.payload });
      }
      return;
    }

    if (msg.type === 'BROADCAST') {
      const room = rooms.get(roomCode);
      if (!room) return;
      for (const [gId, gWs] of room.guests.entries()) {
        if (gWs.readyState === 1) {
          const payload = typeof msg.payloadByPeer === 'object' ? msg.payloadByPeer[gId] : msg.payload;
          if (payload) sendJson(gWs, { type: 'FROM_HOST', payload });
        }
      }
    }
  });

  ws.on('close', () => {
    if (!roomCode) return;
    const room = rooms.get(roomCode);
    if (!room) return;
    if (role === 'host') {
      for (const gWs of room.guests.values()) {
        sendJson(gWs, { type: 'HOST_DISCONNECTED' });
      }
      rooms.delete(roomCode);
      console.log(`[relay] room closed: ${roomCode}`);
    } else if (role === 'guest') {
      room.guests.delete(peerId);
      if (room.host && room.host.readyState === 1) {
        sendJson(room.host, { type: 'GUEST_DISCONNECTED', peerId });
      }
    }
  });
});

server.listen(PORT, HOST, () => {
  console.log(`\nCity Tycoon 3D Relay Server running on ws://127.0.0.1:${PORT}`);
  const ips = getLocalAddresses();
  for (const ip of ips) {
    console.log(`  LAN: ws://${ip}:${PORT}`);
  }
  console.log('');
});
