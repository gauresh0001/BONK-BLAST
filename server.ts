/**
 * BONK BLAST! — Local Area Network & Realtime Multiplayer Server
 * Provides Express HTTP serving + WebSocket (/ws) room management for 2–8 real players.
 * Zero bots are ever fabricated on the server; connected players are real WebSocket clients.
 */
import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

interface PlayerLoadout {
  characterId: string;
  skinColor: string;
  hatId: string;
  faceId: string;
  costumeId: string;
  poseId: string;
  emoteId: string;
  gadgetId: string;
}

interface RoomPlayer {
  id: string;
  name: string;
  isHost: boolean;
  ready: boolean;
  team: number;
  loadout: PlayerLoadout;
  score: number;
  playlistPoints: number;
  roundWins: number;
  totalKos: number;
  totalRawScore: number;
  connected: boolean;
  ws: WebSocket;
  lastSeen: number;
}

interface RoomSettings {
  modeId: string;
  arenaId: string;
  durationSec: number;
  maxPlayers: number;
  isPlaylist: boolean;
  playlistRounds: number;
}

interface Room {
  code: string;
  hostId: string;
  phase: 'lobby' | 'playing' | 'results';
  round: number;
  settings: RoomSettings;
  playlistQueue: Array<{ modeId: string; arenaId: string }>;
  scoredRounds: Set<number>;
  players: Map<string, RoomPlayer>;
  createdAt: number;
}

const rooms = new Map<string, Room>();
const socketMeta = new WeakMap<WebSocket, { playerId: string; roomCode: string | null }>();

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ALL_MODES = [
  'bomb_survival',
  'last_man_standing',
  'bomb_tag',
  'bomb_hockey',
  'team_blast',
  'king_of_bomb',
  'treasure_chaos',
  'hot_potato',
];
const ALL_ARENAS = [
  'volcano',
  'sky_islands',
  'toy_factory',
  'pirate_ship',
  'ice_kingdom',
  'candy_land',
  'space_station',
  'desert_temple',
];

function buildServerQueue(rounds: number, firstMode: string, firstArena: string) {
  const modePool = [...ALL_MODES].sort(() => Math.random() - 0.5);
  const arenaPool = [...ALL_ARENAS].sort(() => Math.random() - 0.5);
  const queue: Array<{ modeId: string; arenaId: string }> = [{ modeId: firstMode, arenaId: firstArena }];
  let mIdx = 0;
  let aIdx = 0;
  while (queue.length < rounds) {
    const modeId = modePool[mIdx % modePool.length];
    const arenaId = arenaPool[aIdx % arenaPool.length];
    mIdx++;
    aIdx++;
    if (queue[queue.length - 1]?.modeId === modeId) continue;
    queue.push({ modeId, arenaId });
  }
  return queue;
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 7).toUpperCase();
}

function generatePlayerId(): string {
  return 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Player';
  const cleaned = raw.replace(/[^\w\s\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8);
  return cleaned.length >= 3 ? cleaned : 'Player';
}

function sanitizeLoadout(raw: unknown): PlayerLoadout {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown, fallback: string) =>
    typeof v === 'string' && v.length > 0 && v.length <= 32 ? v : fallback;
  return {
    characterId: str(src.characterId, 'rookie'),
    skinColor: typeof src.skinColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(src.skinColor) ? src.skinColor : '#ff6b4a',
    hatId: str(src.hatId, 'none'),
    faceId: str(src.faceId, 'none'),
    costumeId: str(src.costumeId, 'default'),
    poseId: str(src.poseId, 'wave'),
    emoteId: str(src.emoteId, 'cheer'),
    gadgetId: str(src.gadgetId, 'shield'),
  };
}

function serializeRoom(room: Room) {
  return {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    round: room.round,
    settings: room.settings,
    playlistQueue: room.playlistQueue,
    players: Array.from(room.players.values()).map((p, idx) => ({
      id: p.id,
      name: p.name,
      isHost: p.isHost,
      ready: p.ready,
      team: idx % 2,
      loadout: p.loadout,
      score: p.score,
      playlistPoints: p.playlistPoints,
      roundWins: p.roundWins,
      totalKos: p.totalKos,
      totalRawScore: p.totalRawScore,
      connected: p.connected,
      isBot: false,
    })),
  };
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore closed socket send errors
    }
  }
}

function broadcastRoom(room: Room, payload: unknown, excludeId?: string) {
  const data = JSON.stringify(payload);
  for (const player of room.players.values()) {
    if (excludeId && player.id === excludeId) continue;
    if (player.ws.readyState === WebSocket.OPEN) {
      try {
        player.ws.send(data);
      } catch {
        // Ignore
      }
    }
  }
}

function removePlayerFromRoom(playerId: string, roomCode: string) {
  const room = rooms.get(roomCode);
  if (!room) return;
  const departing = room.players.get(playerId);
  if (!departing) return;

  room.players.delete(playerId);

  if (room.players.size === 0) {
    rooms.delete(roomCode);
    return;
  }

  // Migrate host to the next connected player if the host left
  if (room.hostId === playerId) {
    const nextHost = room.players.values().next().value;
    if (nextHost) {
      nextHost.isHost = true;
      nextHost.ready = true;
      room.hostId = nextHost.id;
      broadcastRoom(room, {
        type: 'room:host_changed',
        hostId: nextHost.id,
        hostName: nextHost.name,
      });
    }
  }

  broadcastRoom(room, {
    type: 'room:state',
    room: serializeRoom(room),
    notice: `${departing.name} left the room`,
  });
}

function getLocalLanAddresses(): string[] {
  const interfaces = os.networkInterfaces();
  const addresses: string[] = [];
  for (const name of Object.keys(interfaces)) {
    const nets = interfaces[name];
    if (!nets) continue;
    for (const net of nets) {
      if (net.family === 'IPv4' && !net.internal) {
        addresses.push(net.address);
      }
    }
  }
  return addresses;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/lan-info', (_req, res) => {
    res.json({
      addresses: getLocalLanAddresses(),
      port: PORT,
      activeRooms: rooms.size,
      transport: 'WebSocket (LAN / Host Wi-Fi)',
    });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    res.json({
      code: room.code,
      phase: room.phase,
      playerCount: room.players.size,
      maxPlayers: room.settings.maxPlayers,
      modeId: room.settings.modeId,
      arenaId: room.settings.arenaId,
    });
  });

  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    const playerId = generatePlayerId();
    socketMeta.set(ws, { playerId, roomCode: null });

    sendJson(ws, { type: 'welcome', playerId });

    ws.on('message', (raw) => {
      const meta = socketMeta.get(ws);
      if (!meta) return;

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        sendJson(ws, { type: 'error', message: 'Invalid message payload.' });
        return;
      }

      const type = String(msg.type || '');

      if (type === 'ping') {
        const room = meta.roomCode ? rooms.get(meta.roomCode) : undefined;
        const p = room?.players.get(meta.playerId);
        if (p) p.lastSeen = Date.now();
        sendJson(ws, { type: 'pong', ts: Date.now() });
        return;
      }

      if (type === 'room:create') {
        if (meta.roomCode) {
          removePlayerFromRoom(meta.playerId, meta.roomCode);
          meta.roomCode = null;
        }
        const code = generateRoomCode();
        const rawSettings = (msg.settings && typeof msg.settings === 'object' ? msg.settings : {}) as Record<string, unknown>;
        const maxPlayers = Math.max(2, Math.min(8, Number(rawSettings.maxPlayers) || 8));
        const durationSec = Math.max(30, Math.min(300, Number(rawSettings.durationSec) || 90));
        const rawRounds = Number(rawSettings.playlistRounds);
        const playlistRounds = rawRounds === 8 ? 8 : rawRounds === 10 ? 10 : 5;
        const modeId = typeof rawSettings.modeId === 'string' ? rawSettings.modeId : 'bomb_survival';
        const arenaId = typeof rawSettings.arenaId === 'string' ? rawSettings.arenaId : 'volcano';
        const settings: RoomSettings = {
          modeId,
          arenaId,
          durationSec,
          maxPlayers,
          isPlaylist: true,
          playlistRounds,
        };

        const player: RoomPlayer = {
          id: meta.playerId,
          name: sanitizeName(msg.name),
          isHost: true,
          ready: true,
          team: 0,
          loadout: sanitizeLoadout(msg.loadout),
          score: 0,
          playlistPoints: 0,
          roundWins: 0,
          totalKos: 0,
          totalRawScore: 0,
          connected: true,
          ws,
          lastSeen: Date.now(),
        };

        const room: Room = {
          code,
          hostId: player.id,
          phase: 'lobby',
          round: 1,
          settings,
          playlistQueue: buildServerQueue(playlistRounds, modeId, arenaId),
          scoredRounds: new Set<number>(),
          players: new Map([[player.id, player]]),
          createdAt: Date.now(),
        };
        rooms.set(code, room);
        meta.roomCode = code;

        sendJson(ws, { type: 'room:joined', playerId: player.id, room: serializeRoom(room) });
        return;
      }

      if (type === 'room:join') {
        const code = String(msg.code || '').toUpperCase().trim();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'error', message: `Room "${code}" not found. Check the code and ensure both devices are connected to the same host.` });
          return;
        }
        if (room.phase === 'playing') {
          sendJson(ws, { type: 'error', message: 'Match already in progress in that room.' });
          return;
        }
        if (room.players.size >= room.settings.maxPlayers) {
          sendJson(ws, { type: 'error', message: 'Room is full.' });
          return;
        }

        if (meta.roomCode) {
          removePlayerFromRoom(meta.playerId, meta.roomCode);
          meta.roomCode = null;
        }

        const player: RoomPlayer = {
          id: meta.playerId,
          name: sanitizeName(msg.name),
          isHost: false,
          ready: false,
          team: room.players.size % 2,
          loadout: sanitizeLoadout(msg.loadout),
          score: 0,
          playlistPoints: 0,
          roundWins: 0,
          totalKos: 0,
          totalRawScore: 0,
          connected: true,
          ws,
          lastSeen: Date.now(),
        };
        room.players.set(player.id, player);
        meta.roomCode = code;

        sendJson(ws, { type: 'room:joined', playerId: player.id, room: serializeRoom(room) });
        broadcastRoom(room, {
          type: 'room:state',
          room: serializeRoom(room),
          notice: `${player.name} joined the room`,
        }, player.id);
        return;
      }

      const room = meta.roomCode ? rooms.get(meta.roomCode) : undefined;
      if (!room) {
        if (type === 'room:leave') {
          meta.roomCode = null;
          return;
        }
        sendJson(ws, { type: 'error', message: 'You are not currently in a room.' });
        return;
      }

      const sender = room.players.get(meta.playerId);
      if (!sender) return;
      sender.lastSeen = Date.now();

      if (type === 'room:leave') {
        removePlayerFromRoom(meta.playerId, room.code);
        meta.roomCode = null;
        sendJson(ws, { type: 'room:left' });
        return;
      }

      if (type === 'room:ready') {
        sender.ready = Boolean(msg.ready);
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'room:character') {
        sender.loadout = sanitizeLoadout(msg.loadout);
        if (typeof msg.name === 'string') sender.name = sanitizeName(msg.name);
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'room:update' && sender.isHost) {
        const patch = (msg.settings && typeof msg.settings === 'object' ? msg.settings : {}) as Record<string, unknown>;
        if (typeof patch.modeId === 'string') room.settings.modeId = patch.modeId;
        if (typeof patch.arenaId === 'string') room.settings.arenaId = patch.arenaId;
        if (patch.durationSec !== undefined) room.settings.durationSec = Math.max(30, Math.min(300, Number(patch.durationSec) || 90));
        if (patch.maxPlayers !== undefined) room.settings.maxPlayers = Math.max(2, Math.min(8, Number(patch.maxPlayers) || 8));
        room.settings.isPlaylist = true;
        if (patch.playlistRounds !== undefined) {
          const r = Number(patch.playlistRounds);
          room.settings.playlistRounds = r === 8 ? 8 : r === 10 ? 10 : 5;
        }
        room.playlistQueue = buildServerQueue(room.settings.playlistRounds, room.settings.modeId, room.settings.arenaId);
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      if (type === 'room:start' && sender.isHost) {
        if (room.players.size < 2) {
          sendJson(ws, { type: 'error', message: 'Need at least 2 real players to start a competitive LAN match. Use Practice Mode for solo play with bots.' });
          return;
        }
        const nextRound = Math.max(1, Math.min(room.settings.playlistRounds, Number(msg.round) || 1));
        if (nextRound === 1) {
          // Reset tournament scores cleanly on fresh match start
          room.scoredRounds.clear();
          room.playlistQueue = buildServerQueue(room.settings.playlistRounds, room.settings.modeId, room.settings.arenaId);
          for (const p of room.players.values()) {
            p.score = 0;
            p.playlistPoints = 0;
            p.roundWins = 0;
            p.totalKos = 0;
            p.totalRawScore = 0;
          }
        }
        room.phase = 'playing';
        room.round = nextRound;
        const qEntry = room.playlistQueue[nextRound - 1];
        if (typeof msg.modeId === 'string') room.settings.modeId = msg.modeId;
        else if (qEntry) room.settings.modeId = qEntry.modeId;
        if (typeof msg.arenaId === 'string') room.settings.arenaId = msg.arenaId;
        else if (qEntry) room.settings.arenaId = qEntry.arenaId;

        broadcastRoom(room, {
          type: 'room:started',
          room: serializeRoom(room),
          seed: Number(msg.seed) || Math.floor(Math.random() * 100000),
        });
        return;
      }

      if (type === 'room:return_lobby' && sender.isHost) {
        room.phase = 'lobby';
        room.round = 1;
        room.scoredRounds.clear();
        for (const p of room.players.values()) {
          p.ready = p.isHost;
          p.score = 0;
          p.playlistPoints = 0;
          p.roundWins = 0;
          p.totalKos = 0;
          p.totalRawScore = 0;
        }
        broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
        return;
      }

      // Host-authoritative match relay:
      // Clients forward input to host; host broadcasts authoritative world snapshots & discrete events.
      if (type === 'game:input') {
        const host = room.players.get(room.hostId);
        if (host && host.id !== sender.id) {
          sendJson(host.ws, {
            type: 'game:input',
            playerId: sender.id,
            input: msg.input,
            seq: msg.seq,
          });
        }
        return;
      }

      if (type === 'game:state' && sender.isHost) {
        broadcastRoom(room, {
          type: 'game:state',
          snapshot: msg.snapshot,
          ts: Date.now(),
        }, sender.id);
        return;
      }

      if (type === 'game:event' && sender.isHost) {
        if (msg.eventName === 'match_end') {
          room.phase = 'results';
          // Strict duplicate-award guard per round number
          const payloadObj = (msg.payload && typeof msg.payload === 'object' ? msg.payload : {}) as Record<string, unknown>;
          const roundNum = Number(payloadObj.roundNumber) || room.round;
          if (!room.scoredRounds.has(roundNum)) {
            room.scoredRounds.add(roundNum);
            if (Array.isArray(msg.standings)) {
              for (const row of msg.standings as Array<{ id: string; score: number; playlistDelta?: number; wonRound?: boolean; kos?: number }>) {
                const rp = room.players.get(row.id);
                if (rp) {
                  rp.score = Number(row.score) || 0;
                  rp.playlistPoints += Math.max(0, Math.min(200, Number(row.playlistDelta) || 0));
                  rp.totalKos += Math.max(0, Number(row.kos) || 0);
                  rp.totalRawScore += Math.max(0, Number(row.score) || 0);
                  if (row.wonRound) rp.roundWins += 1;
                }
              }
            }
          }
        }
        broadcastRoom(room, {
          type: 'game:event',
          eventName: msg.eventName,
          payload: msg.payload,
          eventId: msg.eventId,
        }, sender.id);
        return;
      }

      if (type === 'game:emote') {
        broadcastRoom(room, {
          type: 'game:emote',
          playerId: sender.id,
          emoteId: typeof msg.emoteId === 'string' ? msg.emoteId : 'cheer',
        });
        return;
      }
    });

    ws.on('close', () => {
      const meta = socketMeta.get(ws);
      if (meta?.roomCode) {
        removePlayerFromRoom(meta.playerId, meta.roomCode);
        meta.roomCode = null;
      }
    });

    ws.on('error', () => {
      const meta = socketMeta.get(ws);
      if (meta?.roomCode) {
        removePlayerFromRoom(meta.playerId, meta.roomCode);
        meta.roomCode = null;
      }
    });
  });

  // Periodic stale-connection cleanup
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      for (const [pid, player] of room.players.entries()) {
        if (player.ws.readyState !== WebSocket.OPEN || now - player.lastSeen > 60000) {
          removePlayerFromRoom(pid, code);
        }
      }
    }
  }, 15000);
  cleanupTimer.unref();

  server.listen(PORT, '0.0.0.0', () => {
    const ips = getLocalLanAddresses();
    console.log(`BONK BLAST! server listening on http://localhost:${PORT}`);
    if (ips.length > 0) {
      console.log(`LAN WebSocket endpoints: ${ips.map((ip) => `http://${ip}:${PORT}`).join(', ')}`);
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start BONK BLAST! server:', err);
  process.exit(1);
});
