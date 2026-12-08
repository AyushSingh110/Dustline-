import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  sanitizeCallsign,
  sanitizeClanTag,
  sanitizeEmblemId,
  sanitizeKitId,
  sanitizeMapId,
  sanitizeNameColor,
  sanitizeRoomCode,
  sanitizeSkinId,
} from './src/game/rules';
import { BattleRoyaleRoom } from './src/game/serverSim';
import type { ClientMessage, MapId, ServerMessage } from './src/game/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
// `--production` lets `npm start` enable production mode on every OS
// (inline `NODE_ENV=production` env syntax does not work in Windows cmd).
const IS_PROD = process.env.NODE_ENV === 'production' || process.argv.includes('--production');
const MAX_ROOMS = 24;
const TICK_RATE_HZ = 20;

const rooms = new Map<string, BattleRoyaleRoom>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(4);
    for (let i = 0; i < 4; i++) {
      code += chars[bytes[i] % chars.length];
    }
    if (!rooms.has(code)) return code;
  }
  return `R${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

function getOrCreatePublicRoom(mapId: MapId): BattleRoyaleRoom | null {
  for (const room of rooms.values()) {
    if (room.isPublic && room.mapId === mapId && room.isJoinable()) {
      return room;
    }
  }
  if (rooms.size >= MAX_ROOMS) return null;
  const code = generateRoomCode();
  const room = new BattleRoyaleRoom(code, true, mapId);
  rooms.set(code, room);
  return room;
}

function createPrivateRoom(mapId: MapId): BattleRoyaleRoom | null {
  if (rooms.size >= MAX_ROOMS) return null;
  const code = generateRoomCode();
  const room = new BattleRoyaleRoom(code, false, mapId);
  rooms.set(code, room);
  return room;
}

function safeSend(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Lightweight lobby status endpoint for active public rooms
  app.get('/api/rooms', (_req, res) => {
    const active = Array.from(rooms.values())
      .filter((r) => r.isPublic && r.isJoinable())
      .map((r) => ({
        code: r.code,
        mapId: r.mapId,
        humans: r.getHumanCount(),
        alive: r.getAliveCount(),
      }));
    res.json({ rooms: active });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 16 * 1024,
  });

  wss.on('connection', (ws) => {
    const playerId = `p-${crypto.randomBytes(6).toString('hex')}`;
    let activeRoom: BattleRoyaleRoom | null = null;

    const detachFromRoom = () => {
      if (activeRoom) {
        activeRoom.removeHumanPlayer(playerId);
        activeRoom = null;
      }
    };

    ws.on('message', (rawData) => {
      let msg: ClientMessage;
      try {
        const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
        msg = JSON.parse(text) as ClientMessage;
      } catch {
        safeSend(ws, { type: 'error', message: 'Invalid message payload.' });
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'join') {
        detachFromRoom();
        const profile = {
          name: sanitizeCallsign(msg.name),
          clanTag: sanitizeClanTag(msg.clanTag),
          skin: sanitizeSkinId(msg.skin),
          kit: sanitizeKitId(msg.kit),
          nameColor: sanitizeNameColor(msg.nameColor),
          emblem: sanitizeEmblemId(msg.emblem),
        };
        const mapId = sanitizeMapId(msg.mapId);
        let room: BattleRoyaleRoom | null = null;

        if (msg.mode === 'create') {
          room = createPrivateRoom(mapId);
        } else if (msg.mode === 'join') {
          const code = sanitizeRoomCode(msg.roomCode);
          if (!code) {
            safeSend(ws, { type: 'error', message: 'Enter a valid room code.' });
            return;
          }
          const existing = rooms.get(code);
          if (existing && existing.isJoinable()) {
            room = existing;
          } else {
            safeSend(ws, { type: 'error', message: `Room ${code} is not active or already finished.` });
            return;
          }
        } else {
          room = getOrCreatePublicRoom(mapId);
        }

        if (!room) {
          safeSend(ws, { type: 'error', message: 'Server rooms are currently full. Try again shortly.' });
          return;
        }

        activeRoom = room;
        room.addHumanPlayer(playerId, profile, (serverMsg) => safeSend(ws, serverMsg));
        return;
      }

      if (!activeRoom) return;

      switch (msg.type) {
        case 'input':
          activeRoom.handleInput(playerId, msg);
          break;
        case 'switchSlot':
          if (typeof msg.slot === 'number') {
            activeRoom.handleSwitchSlot(playerId, msg.slot);
          }
          break;
        case 'reload':
          activeRoom.handleReload(playerId);
          break;
        case 'loot':
          activeRoom.handleLootRequest(playerId, typeof msg.lootId === 'string' ? msg.lootId : undefined);
          break;
        case 'useItem':
          if (msg.item === 'medkit' || msg.item === 'boost') {
            activeRoom.handleUseItem(playerId, msg.item);
          }
          break;
        case 'useKit':
          activeRoom.handleUseKit(playerId);
          break;
        case 'throwGrenade':
          activeRoom.handleThrowGrenade(playerId, msg.targetX, msg.targetY);
          break;
        case 'leave':
          detachFromRoom();
          break;
      }
    });

    ws.on('close', () => {
      detachFromRoom();
    });

    ws.on('error', () => {
      detachFromRoom();
    });
  });

  // Authoritative 20Hz simulation loop + idle room cleanup
  const stepSec = 1 / TICK_RATE_HZ;
  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      if (room.getHumanCount() > 0) {
        room.step(stepSec);
      } else if (now - room.lastActivityMs > 30_000) {
        rooms.delete(code);
      }
    }
  }, Math.round(1000 / TICK_RATE_HZ));

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`DUSTLINE multiplayer server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DUSTLINE server:', err);
  process.exit(1);
});
