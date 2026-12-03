import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { Chess } from 'chess.js';
import dotenv from 'dotenv';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);

interface ConnectedPlayer {
  ws: WebSocket;
  uid: string;
  displayName: string;
  elo: number;
  avatarUrl: string;
  status: 'idle' | 'queue' | 'playing';
  roomId: string | null;
}

interface QueueEntry {
  uid: string;
  timeControl: string;
  initialMs: number;
  incrementMs: number;
  joinedAt: number;
}

interface PendingChallenge {
  challengeId: string;
  fromUid: string;
  fromName: string;
  fromElo: number;
  toUid: string;
  timeControl: string;
  initialMs: number;
  incrementMs: number;
  preferredColor: 'white' | 'black' | 'random';
  createdAt: number;
}

interface ChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  timestamp: number;
}

interface GameRoom {
  roomId: string;
  mode: 'online' | 'friend';
  timeControl: string;
  initialMs: number;
  incrementMs: number;
  chess: Chess;
  white: { uid: string; displayName: string; elo: number; avatarUrl: string };
  black: { uid: string; displayName: string; elo: number; avatarUrl: string };
  whiteTimeMs: number;
  blackTimeMs: number;
  lastTurnAt: number;
  movesSan: string[];
  lastMove: { from: string; to: string } | null;
  drawOfferBy: 'white' | 'black' | null;
  chatMessages: ChatMessage[];
  status: 'active' | 'ended';
  winner: 'white' | 'black' | 'draw' | null;
  reason: string | null;
}

const players = new Map<string, ConnectedPlayer>();
const socketToUid = new Map<WebSocket, string>();
const matchmakingQueue: QueueEntry[] = [];
const pendingChallenges = new Map<string, PendingChallenge>();
const rooms = new Map<string, GameRoom>();

function parseTimeControl(tc: string): { initialMs: number; incrementMs: number } {
  const map: Record<string, [number, number]> = {
    '1+0': [60_000, 0],
    '3+0': [180_000, 0],
    '3+2': [180_000, 2_000],
    '5+0': [300_000, 0],
    '5+3': [300_000, 3_000],
    '10+0': [600_000, 0],
    '15+10': [900_000, 10_000],
  };
  const found = map[tc] || [300_000, 0];
  return { initialMs: found[0], incrementMs: found[1] };
}

function computeEloDelta(ratingA: number, ratingB: number, scoreA: number): number {
  const k = 32;
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  return Math.round(k * (scoreA - expectedA));
}

function safeSend(ws: WebSocket | undefined, payload: unknown): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastPresence(): void {
  const onlineList = Array.from(players.values()).map((p) => ({
    uid: p.uid,
    displayName: p.displayName,
    elo: p.elo,
    avatarUrl: p.avatarUrl,
    status: p.status,
  }));
  const msg = JSON.stringify({ type: 'presence:list', players: onlineList });
  for (const p of players.values()) {
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(msg);
    }
  }
}

function serializeRoom(room: GameRoom) {
  const now = Date.now();
  let whiteTimeMs = room.whiteTimeMs;
  let blackTimeMs = room.blackTimeMs;
  if (room.status === 'active' && room.movesSan.length > 0) {
    const elapsed = Math.max(0, now - room.lastTurnAt);
    if (room.chess.turn() === 'w') {
      whiteTimeMs = Math.max(0, whiteTimeMs - elapsed);
    } else {
      blackTimeMs = Math.max(0, blackTimeMs - elapsed);
    }
  }
  return {
    roomId: room.roomId,
    mode: room.mode,
    timeControl: room.timeControl,
    fen: room.chess.fen(),
    pgn: room.chess.pgn(),
    turn: room.chess.turn(),
    inCheck: room.chess.inCheck(),
    white: room.white,
    black: room.black,
    whiteTimeMs,
    blackTimeMs,
    movesSan: room.movesSan,
    lastMove: room.lastMove,
    drawOfferBy: room.drawOfferBy,
    chatMessages: room.chatMessages,
    status: room.status,
    winner: room.winner,
    reason: room.reason,
  };
}

function finishRoom(
  room: GameRoom,
  winner: 'white' | 'black' | 'draw',
  reason: string
): void {
  if (room.status === 'ended') return;
  room.status = 'ended';
  room.winner = winner;
  room.reason = reason;
  room.drawOfferBy = null;

  const scoreWhite = winner === 'white' ? 1 : winner === 'draw' ? 0.5 : 0;
  const eloDeltaWhite = computeEloDelta(room.white.elo, room.black.elo, scoreWhite);
  const eloDeltaBlack = -eloDeltaWhite;

  const whitePlayer = players.get(room.white.uid);
  const blackPlayer = players.get(room.black.uid);
  if (whitePlayer) {
    whitePlayer.status = 'idle';
    whitePlayer.roomId = null;
    whitePlayer.elo = Math.max(100, whitePlayer.elo + eloDeltaWhite);
  }
  if (blackPlayer) {
    blackPlayer.status = 'idle';
    blackPlayer.roomId = null;
    blackPlayer.elo = Math.max(100, blackPlayer.elo + eloDeltaBlack);
  }

  const endPayload = {
    type: 'game:ended',
    room: serializeRoom(room),
    eloDeltaWhite,
    eloDeltaBlack,
  };
  safeSend(whitePlayer?.ws, endPayload);
  safeSend(blackPlayer?.ws, endPayload);
  broadcastPresence();
}

function createRoom(
  p1: ConnectedPlayer,
  p2: ConnectedPlayer,
  timeControl: string,
  mode: 'online' | 'friend',
  p1ColorPref: 'white' | 'black' | 'random' = 'random'
): GameRoom {
  const { initialMs, incrementMs } = parseTimeControl(timeControl);
  let p1IsWhite = Math.random() >= 0.5;
  if (p1ColorPref === 'white') p1IsWhite = true;
  if (p1ColorPref === 'black') p1IsWhite = false;

  const whiteP = p1IsWhite ? p1 : p2;
  const blackP = p1IsWhite ? p2 : p1;
  const roomId = `room_${crypto.randomBytes(6).toString('hex')}`;

  const room: GameRoom = {
    roomId,
    mode,
    timeControl,
    initialMs,
    incrementMs,
    chess: new Chess(),
    white: {
      uid: whiteP.uid,
      displayName: whiteP.displayName,
      elo: whiteP.elo,
      avatarUrl: whiteP.avatarUrl,
    },
    black: {
      uid: blackP.uid,
      displayName: blackP.displayName,
      elo: blackP.elo,
      avatarUrl: blackP.avatarUrl,
    },
    whiteTimeMs: initialMs,
    blackTimeMs: initialMs,
    lastTurnAt: Date.now(),
    movesSan: [],
    lastMove: null,
    drawOfferBy: null,
    chatMessages: [],
    status: 'active',
    winner: null,
    reason: null,
  };

  rooms.set(roomId, room);
  whiteP.status = 'playing';
  whiteP.roomId = roomId;
  blackP.status = 'playing';
  blackP.roomId = roomId;

  const payload = {
    type: 'game:started',
    room: serializeRoom(room),
  };
  safeSend(whiteP.ws, payload);
  safeSend(blackP.ws, payload);
  broadcastPresence();
  return room;
}

function tryMatchmaking(): void {
  if (matchmakingQueue.length < 2) return;
  for (let i = 0; i < matchmakingQueue.length; i++) {
    for (let j = i + 1; j < matchmakingQueue.length; j++) {
      const a = matchmakingQueue[i];
      const b = matchmakingQueue[j];
      if (a.timeControl !== b.timeControl || a.uid === b.uid) continue;
      const pA = players.get(a.uid);
      const pB = players.get(b.uid);
      if (!pA || !pB) continue;
      // Match immediately if close ELO or waited > 4s
      const waitedMs = Date.now() - Math.min(a.joinedAt, b.joinedAt);
      const eloDiff = Math.abs(pA.elo - pB.elo);
      if (eloDiff <= 350 || waitedMs > 4000) {
        matchmakingQueue.splice(j, 1);
        matchmakingQueue.splice(i, 1);
        createRoom(pA, pB, a.timeControl, 'online');
        return;
      }
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, onlinePlayers: players.size, activeRooms: rooms.size });
  });

  app.get('/api/online-players', (_req, res) => {
    const list = Array.from(players.values()).map((p) => ({
      uid: p.uid,
      displayName: p.displayName,
      elo: p.elo,
      avatarUrl: p.avatarUrl,
      status: p.status,
    }));
    res.json({ players: list });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (!data || typeof data.type !== 'string') return;

      if (data.type === 'auth') {
        const uid = typeof data.uid === 'string' ? data.uid.trim().slice(0, 128) : '';
        const displayName = typeof data.displayName === 'string' ? data.displayName.trim().slice(0, 40) : 'Pemain';
        const elo = typeof data.elo === 'number' && Number.isFinite(data.elo) ? Math.min(4000, Math.max(100, Math.round(data.elo))) : 1200;
        const avatarUrl = typeof data.avatarUrl === 'string' ? data.avatarUrl.slice(0, 500) : '';
        if (!uid || !/^[a-zA-Z0-9_-]+$/.test(uid)) return;

        const existing = players.get(uid);
        const restoredRoomId = existing?.roomId && rooms.get(existing.roomId)?.status === 'active'
          ? existing.roomId
          : null;

        const playerObj: ConnectedPlayer = {
          ws,
          uid,
          displayName,
          elo,
          avatarUrl,
          status: restoredRoomId ? 'playing' : 'idle',
          roomId: restoredRoomId,
        };
        players.set(uid, playerObj);
        socketToUid.set(ws, uid);
        safeSend(ws, { type: 'auth:ok', uid });

        if (restoredRoomId) {
          const room = rooms.get(restoredRoomId);
          if (room) {
            safeSend(ws, { type: 'game:started', room: serializeRoom(room) });
          }
        }
        broadcastPresence();
        return;
      }

      const uid = socketToUid.get(ws);
      if (!uid) return;
      const player = players.get(uid);
      if (!player) return;

      if (data.type === 'queue:join') {
        if (player.status === 'playing') return;
        const tc = typeof data.timeControl === 'string' ? data.timeControl : '5+0';
        const { initialMs, incrementMs } = parseTimeControl(tc);
        const existingIdx = matchmakingQueue.findIndex((q) => q.uid === uid);
        if (existingIdx !== -1) matchmakingQueue.splice(existingIdx, 1);

        player.status = 'queue';
        matchmakingQueue.push({
          uid,
          timeControl: tc,
          initialMs,
          incrementMs,
          joinedAt: Date.now(),
        });
        safeSend(ws, { type: 'queue:joined', timeControl: tc });
        broadcastPresence();
        tryMatchmaking();
        return;
      }

      if (data.type === 'queue:leave') {
        const idx = matchmakingQueue.findIndex((q) => q.uid === uid);
        if (idx !== -1) matchmakingQueue.splice(idx, 1);
        if (player.status === 'queue') player.status = 'idle';
        safeSend(ws, { type: 'queue:left' });
        broadcastPresence();
        return;
      }

      if (data.type === 'challenge:send') {
        const targetUid = typeof data.targetUid === 'string' ? data.targetUid : '';
        const tc = typeof data.timeControl === 'string' ? data.timeControl : '5+0';
        const preferredColor =
          data.preferredColor === 'white' || data.preferredColor === 'black'
            ? data.preferredColor
            : 'random';
        const target = players.get(targetUid);
        if (!target || targetUid === uid || target.status === 'playing') {
          safeSend(ws, {
            type: 'challenge:error',
            message: 'Teman sedang tidak daring atau sedang bertanding.',
          });
          return;
        }
        const { initialMs, incrementMs } = parseTimeControl(tc);
        const challengeId = `chal_${crypto.randomBytes(5).toString('hex')}`;
        const challenge: PendingChallenge = {
          challengeId,
          fromUid: player.uid,
          fromName: player.displayName,
          fromElo: player.elo,
          toUid: target.uid,
          timeControl: tc,
          initialMs,
          incrementMs,
          preferredColor,
          createdAt: Date.now(),
        };
        pendingChallenges.set(challengeId, challenge);
        safeSend(target.ws, { type: 'challenge:received', challenge });
        safeSend(ws, { type: 'challenge:sent', challengeId, toName: target.displayName });
        return;
      }

      if (data.type === 'challenge:accept') {
        const challengeId = typeof data.challengeId === 'string' ? data.challengeId : '';
        const ch = pendingChallenges.get(challengeId);
        if (!ch || ch.toUid !== uid) return;
        pendingChallenges.delete(challengeId);
        const challenger = players.get(ch.fromUid);
        if (!challenger || challenger.status === 'playing' || player.status === 'playing') {
          safeSend(ws, {
            type: 'challenge:error',
            message: 'Penantang sudah keluar atau sedang berada di pertandingan lain.',
          });
          return;
        }
        const qIdxA = matchmakingQueue.findIndex((q) => q.uid === ch.fromUid);
        if (qIdxA !== -1) matchmakingQueue.splice(qIdxA, 1);
        const qIdxB = matchmakingQueue.findIndex((q) => q.uid === uid);
        if (qIdxB !== -1) matchmakingQueue.splice(qIdxB, 1);
        createRoom(challenger, player, ch.timeControl, 'friend', ch.preferredColor);
        return;
      }

      if (data.type === 'challenge:decline') {
        const challengeId = typeof data.challengeId === 'string' ? data.challengeId : '';
        const ch = pendingChallenges.get(challengeId);
        if (!ch || ch.toUid !== uid) return;
        pendingChallenges.delete(challengeId);
        const challenger = players.get(ch.fromUid);
        safeSend(challenger?.ws, {
          type: 'challenge:declined',
          byName: player.displayName,
        });
        return;
      }

      if (data.type === 'dm:notify') {
        const targetUid = typeof data.targetUid === 'string' ? data.targetUid : '';
        const text = typeof data.text === 'string' ? data.text.trim().slice(0, 500) : '';
        if (!targetUid || !text) return;
        const target = players.get(targetUid);
        safeSend(target?.ws, {
          type: 'dm:received',
          fromUid: player.uid,
          fromName: player.displayName,
          text,
          timestamp: Date.now(),
        });
        return;
      }

      // In-room game actions
      const roomId = typeof data.roomId === 'string' ? data.roomId : player.roomId;
      if (!roomId) return;
      const room = rooms.get(roomId);
      if (!room) return;
      const isWhite = room.white.uid === uid;
      const isBlack = room.black.uid === uid;
      if (!isWhite && !isBlack) return;
      const playerColor = isWhite ? 'w' : 'b';
      const playerRole = isWhite ? 'white' : 'black';

      if (data.type === 'game:move' && room.status === 'active') {
        if (room.chess.turn() !== playerColor) {
          safeSend(ws, { type: 'game:error', message: 'Belum giliran Anda.' });
          return;
        }
        const from = typeof data.from === 'string' ? data.from : '';
        const to = typeof data.to === 'string' ? data.to : '';
        const promotion = typeof data.promotion === 'string' ? data.promotion : 'q';

        const now = Date.now();
        if (room.movesSan.length > 0) {
          const elapsed = Math.max(0, now - room.lastTurnAt);
          if (playerColor === 'w') {
            room.whiteTimeMs = Math.max(0, room.whiteTimeMs - elapsed);
            if (room.whiteTimeMs <= 0) {
              finishRoom(room, 'black', 'Waktu habis');
              return;
            }
          } else {
            room.blackTimeMs = Math.max(0, room.blackTimeMs - elapsed);
            if (room.blackTimeMs <= 0) {
              finishRoom(room, 'white', 'Waktu habis');
              return;
            }
          }
        }

        let moveResult;
        try {
          moveResult = room.chess.move({ from, to, promotion });
        } catch {
          moveResult = null;
        }
        if (!moveResult) {
          safeSend(ws, { type: 'game:error', message: 'Langkah tidak sah.' });
          return;
        }

        if (room.movesSan.length > 0) {
          if (playerColor === 'w') room.whiteTimeMs += room.incrementMs;
          else room.blackTimeMs += room.incrementMs;
        }
        room.lastTurnAt = now;
        room.movesSan.push(moveResult.san);
        room.lastMove = { from: moveResult.from, to: moveResult.to };
        room.drawOfferBy = null;

        if (room.chess.isCheckmate()) {
          finishRoom(room, playerRole, 'Skakmat');
          return;
        }
        if (room.chess.isStalemate()) {
          finishRoom(room, 'draw', 'Pat (Stalemate)');
          return;
        }
        if (room.chess.isThreefoldRepetition()) {
          finishRoom(room, 'draw', 'Pengulangan posisi 3 kali');
          return;
        }
        if (room.chess.isInsufficientMaterial()) {
          finishRoom(room, 'draw', 'Materi tidak mencukupi');
          return;
        }
        if (room.chess.isDraw()) {
          finishRoom(room, 'draw', 'Seri (Aturan 50 langkah)');
          return;
        }

        const updatePayload = {
          type: 'game:updated',
          room: serializeRoom(room),
        };
        safeSend(players.get(room.white.uid)?.ws, updatePayload);
        safeSend(players.get(room.black.uid)?.ws, updatePayload);
        return;
      }

      if (data.type === 'game:resign' && room.status === 'active') {
        const winner = isWhite ? 'black' : 'white';
        finishRoom(room, winner, `${player.displayName} menyerah`);
        return;
      }

      if (data.type === 'game:draw_offer' && room.status === 'active') {
        room.drawOfferBy = playerRole;
        const payload = { type: 'game:updated', room: serializeRoom(room) };
        safeSend(players.get(room.white.uid)?.ws, payload);
        safeSend(players.get(room.black.uid)?.ws, payload);
        return;
      }

      if (data.type === 'game:draw_accept' && room.status === 'active') {
        if (room.drawOfferBy && room.drawOfferBy !== playerRole) {
          finishRoom(room, 'draw', 'Sepakat seri');
        }
        return;
      }

      if (data.type === 'game:draw_decline' && room.status === 'active') {
        if (room.drawOfferBy && room.drawOfferBy !== playerRole) {
          room.drawOfferBy = null;
          const payload = { type: 'game:updated', room: serializeRoom(room) };
          safeSend(players.get(room.white.uid)?.ws, payload);
          safeSend(players.get(room.black.uid)?.ws, payload);
        }
        return;
      }

      if (data.type === 'chat:send') {
        const rawText = typeof data.text === 'string' ? data.text.trim() : '';
        if (!rawText) return;
        const msg: ChatMessage = {
          id: `msg_${crypto.randomBytes(4).toString('hex')}`,
          senderUid: player.uid,
          senderName: player.displayName,
          text: rawText.slice(0, 300),
          timestamp: Date.now(),
        };
        room.chatMessages.push(msg);
        if (room.chatMessages.length > 100) room.chatMessages.shift();
        const chatPayload = { type: 'chat:message', roomId: room.roomId, message: msg };
        safeSend(players.get(room.white.uid)?.ws, chatPayload);
        safeSend(players.get(room.black.uid)?.ws, chatPayload);
      }
    });

    ws.on('close', () => {
      const uid = socketToUid.get(ws);
      socketToUid.delete(ws);
      if (!uid) return;
      const p = players.get(uid);
      if (p && p.ws === ws) {
        const qIdx = matchmakingQueue.findIndex((q) => q.uid === uid);
        if (qIdx !== -1) matchmakingQueue.splice(qIdx, 1);
        players.delete(uid);
        broadcastPresence();
      }
    });
  });

  // Authoritative clock timeout monitor & matchmaking sweep
  setInterval(() => {
    tryMatchmaking();
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.status !== 'active' || room.movesSan.length === 0) continue;
      const elapsed = now - room.lastTurnAt;
      if (room.chess.turn() === 'w' && room.whiteTimeMs - elapsed <= 0) {
        room.whiteTimeMs = 0;
        finishRoom(room, 'black', 'Waktu habis');
      } else if (room.chess.turn() === 'b' && room.blackTimeMs - elapsed <= 0) {
        room.blackTimeMs = 0;
        finishRoom(room, 'white', 'Waktu habis');
      }
    }
  }, 500);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Chezz server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
