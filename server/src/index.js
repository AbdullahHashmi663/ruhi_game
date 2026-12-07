import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { Server as SocketIOServer } from 'socket.io';

import { initDb, query, recordMatchResult, summarizeMatches } from './db.js';
import {
  authRateLimit,
  clearLoginFailures,
  clearSessionCookie,
  generateFriendCode,
  getPublicUser,
  hashPassword,
  isLoginLocked,
  parseUserFromCookieHeader,
  recordLoginFailure,
  requireAuth,
  setSessionCookie,
  verifyPassword,
} from './auth.js';
import { GAME_CATALOG } from './gameCatalog.js';
import { applyGameAction, createInitialGameState, getStateForUser, hasPublicMoves, isCompetitiveGame } from './gameEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4000);
const CLIENT_ORIGINS = (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((s) => s.trim());

const app = express();
const server = http.createServer(app);
// Behind a hosting proxy (e.g. Render) set TRUST_PROXY=1 so req.ip is the real client IP for rate limits.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);
const IS_PROD = process.env.NODE_ENV === 'production';
const LAN_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.|10\.)/;

// Allowed: no Origin (same-origin GET / curl), same host as the request, configured origins,
// and LAN addresses during development only.
function isAllowedOrigin(origin, host) {
  if (!origin) return true;
  if (CLIENT_ORIGINS.includes(origin)) return true;
  try {
    if (host && new URL(origin).host === host) return true;
  } catch {
    return false;
  }
  return !IS_PROD && LAN_ORIGIN.test(origin);
}

app.use(
  cors((req, cb) => {
    if (isAllowedOrigin(req.headers.origin, req.headers.host)) return cb(null, { origin: true, credentials: true });
    return cb(new Error('Not allowed by CORS'));
  })
);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

const AVATAR_COLORS = ['#F25F70', '#F5B749', '#4FD1A5', '#60A5FA', '#A78BFA', '#FB923C'];

// ---------------- AUTH ROUTES ----------------
app.post('/api/auth/register', authRateLimit, async (req, res, next) => {
  try {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const displayName = String(req.body?.displayName || username).trim().slice(0, 28);
    const password = String(req.body?.password || '');

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      return res.status(400).json({ error: 'Username must be 3-20 letters, numbers, or underscores.' });
    }
    if (password.length < 6 || password.length > 100) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await query('SELECT id FROM users WHERE LOWER(username) = $1', [username]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Username is already taken.' });
    }

    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    let friendCode = generateFriendCode();
    while ((await query('SELECT id FROM users WHERE friend_code = $1', [friendCode])).rows.length > 0) {
      friendCode = generateFriendCode();
    }

    const inserted = await query(
      `INSERT INTO users (username, display_name, avatar_color, password_hash, friend_code)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, username, display_name, avatar_color, friend_code, created_at`,
      [username, displayName || username, avatarColor, await hashPassword(password), friendCode]
    );

    const user = inserted.rows[0];
    setSessionCookie(res, user.id);
    return res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
});

app.post('/api/auth/login', authRateLimit, async (req, res, next) => {
  try {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '').slice(0, 100);
    if (isLoginLocked(username)) {
      return res.status(429).json({ error: 'Too many failed attempts. Try again in 15 minutes.' });
    }
    const { rows } = await query('SELECT * FROM users WHERE LOWER(username) = $1', [username]);
    const row = rows[0];
    if (!row || !(await verifyPassword(password, row.password_hash))) {
      recordLoginFailure(username);
      return res.status(401).json({ error: 'Invalid username or password.' });
    }
    clearLoginFailures(username);
    const user = await getPublicUser(row.id);
    setSessionCookie(res, user.id);
    return res.json({ user });
  } catch (err) {
    next(err);
  }
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  return res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

// ---------------- GAMES & PROMPTS & SCORES ----------------
app.get('/api/games', (_req, res) => {
  return res.json({ games: GAME_CATALOG });
});

app.get('/api/scores', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT s.game_id, s.wins, s.losses, s.draws, u.id AS opponent_id, u.display_name AS opponent_name, u.username AS opponent_username
       FROM scores s
       JOIN users u ON u.id = s.opponent_id
       WHERE s.user_id = $1
       ORDER BY s.updated_at DESC`,
      [req.user.id]
    );
    return res.json({ scores: rows });
  } catch (err) {
    next(err);
  }
});

app.post('/api/prompts', requireAuth, async (req, res, next) => {
  try {
    const gameId = String(req.body?.gameId || 'truth-or-dare');
    const category = String(req.body?.category || 'sweet:truth');
    if (gameId !== 'truth-or-dare' || !/^[a-z]{1,20}:(truth|dare)$/.test(category)) {
      return res.status(400).json({ error: 'Invalid prompt category.' });
    }
    const promptText = String(req.body?.promptText || '').trim().slice(0, 220);
    if (promptText.length < 4) {
      return res.status(400).json({ error: 'Prompt is too short.' });
    }
    await query(
      'INSERT INTO custom_prompts (user_id, game_id, category, prompt_text) VALUES ($1, $2, $3, $4)',
      [req.user.id, gameId, category, promptText]
    );
    return res.status(201).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.get('/api/stats', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT m.game_id, m.player_a, m.player_b, m.winner_id, m.is_draw, m.created_at, u.display_name AS opponent_name
       FROM matches m
       JOIN users u ON u.id = CASE WHEN m.player_a = $1 THEN m.player_b ELSE m.player_a END
       WHERE m.player_a = $1 OR m.player_b = $1
       ORDER BY m.created_at DESC
       LIMIT 2000`,
      [req.user.id]
    );
    return res.json({ stats: summarizeMatches(req.user.id, rows) });
  } catch (err) {
    next(err);
  }
});

// ---------------- FRIENDS ROUTES ----------------
const onlineUsers = new Map(); // userId -> Set<socketId>

function isUserOnline(userId) {
  return (onlineUsers.get(userId)?.size || 0) > 0;
}

app.get('/api/friends', requireAuth, async (req, res, next) => {
  try {
    const uid = req.user.id;
    const { rows } = await query(
      `SELECT f.id AS friendship_id, f.status, f.is_partner, f.requester_id, f.addressee_id,
              u.id, u.username, u.display_name, u.avatar_color, u.friend_code
       FROM friendships f
       JOIN users u ON u.id = CASE WHEN f.requester_id = $1 THEN f.addressee_id ELSE f.requester_id END
       WHERE f.requester_id = $1 OR f.addressee_id = $1
       ORDER BY f.is_partner DESC, f.status ASC, u.display_name ASC`,
      [uid]
    );

    const friends = [];
    const incoming = [];
    const outgoing = [];
    for (const r of rows) {
      const item = {
        friendshipId: r.friendship_id,
        id: r.id,
        username: r.username,
        display_name: r.display_name,
        avatar_color: r.avatar_color,
        friend_code: r.friend_code,
        is_partner: Boolean(r.is_partner),
        online: isUserOnline(r.id),
      };
      if (r.status === 'accepted') friends.push(item);
      else if (r.addressee_id === uid) incoming.push(item);
      else outgoing.push(item);
    }
    return res.json({ friends, incoming, outgoing });
  } catch (err) {
    next(err);
  }
});

app.post('/api/friends/request', requireAuth, async (req, res, next) => {
  try {
    const q = String(req.body?.query || '').trim();
    if (!q) return res.status(400).json({ error: 'Enter a username or 6-letter friend code.' });

    const { rows: targets } = await query(
      'SELECT id, username, display_name, avatar_color, friend_code FROM users WHERE LOWER(username) = $1 OR friend_code = $2',
      [q.toLowerCase(), q.toUpperCase()]
    );
    const target = targets[0];
    if (!target) return res.status(404).json({ error: 'No player found with that username or code.' });
    if (target.id === req.user.id) return res.status(400).json({ error: 'You cannot add yourself.' });

    const { rows: existingRows } = await query(
      'SELECT * FROM friendships WHERE (requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1)',
      [req.user.id, target.id]
    );
    const existing = existingRows[0];

    if (existing) {
      if (existing.status === 'accepted') return res.status(409).json({ error: 'Already friends!' });
      if (existing.addressee_id === req.user.id) {
        await query("UPDATE friendships SET status = 'accepted' WHERE id = $1", [existing.id]);
        emitToUser(target.id, 'friends:updated', {});
        return res.json({ ok: true, status: 'accepted' });
      }
      return res.status(409).json({ error: 'Friend request already sent.' });
    }

    await query("INSERT INTO friendships (requester_id, addressee_id, status) VALUES ($1, $2, 'pending')", [
      req.user.id,
      target.id,
    ]);
    emitToUser(target.id, 'friends:updated', {});
    return res.status(201).json({ ok: true, status: 'pending' });
  } catch (err) {
    next(err);
  }
});

app.post('/api/friends/respond', requireAuth, async (req, res, next) => {
  try {
    const friendshipId = Number(req.body?.friendshipId);
    const accept = Boolean(req.body?.accept);
    const { rows } = await query('SELECT * FROM friendships WHERE id = $1 AND addressee_id = $2', [
      friendshipId,
      req.user.id,
    ]);
    const row = rows[0];
    if (!row) return res.status(404).json({ error: 'Request not found.' });

    if (accept) {
      await query("UPDATE friendships SET status = 'accepted' WHERE id = $1", [friendshipId]);
    } else {
      await query('DELETE FROM friendships WHERE id = $1', [friendshipId]);
    }
    emitToUser(row.requester_id, 'friends:updated', {});
    return res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.post('/api/friends/partner', requireAuth, async (req, res, next) => {
  try {
    const friendshipId = Number(req.body?.friendshipId);
    const { rows } = await query(
      "SELECT * FROM friendships WHERE id = $1 AND status = 'accepted' AND (requester_id = $2 OR addressee_id = $2)",
      [friendshipId, req.user.id]
    );
    const row = rows[0];
    if (!row) return res.status(404).json({ error: 'Friendship not found.' });

    const nextVal = !row.is_partner;
    await query('UPDATE friendships SET is_partner = $1 WHERE id = $2', [nextVal, friendshipId]);
    const otherId = row.requester_id === req.user.id ? row.addressee_id : row.requester_id;
    emitToUser(otherId, 'friends:updated', {});
    return res.json({ ok: true, is_partner: nextVal });
  } catch (err) {
    next(err);
  }
});

// ---------------- PERSISTENT TOTAL & DM MESSAGES ----------------
app.get('/api/messages/global', requireAuth, async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT m.id, m.sender_id, m.content, m.created_at, u.display_name, u.username, u.avatar_color
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.channel = 'global'
       ORDER BY m.id DESC
       LIMIT 80`
    );
    return res.json({ messages: rows.reverse() });
  } catch (err) {
    next(err);
  }
});

app.get('/api/messages/dm/:friendId', requireAuth, async (req, res, next) => {
  try {
    const friendId = Number(req.params.friendId);
    if (!Number.isInteger(friendId)) return res.status(400).json({ error: 'Invalid friend id' });
    const { rows } = await query(
      `SELECT m.id, m.sender_id, m.recipient_id, m.content, m.created_at, u.display_name, u.username, u.avatar_color
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.channel = 'dm'
         AND ((m.sender_id = $1 AND m.recipient_id = $2) OR (m.sender_id = $2 AND m.recipient_id = $1))
       ORDER BY m.id DESC
       LIMIT 100`,
      [req.user.id, friendId]
    );
    return res.json({ messages: rows.reverse() });
  } catch (err) {
    next(err);
  }
});

// ---------------- WEBRTC ICE SERVERS ----------------
// STUN alone fails on symmetric NATs / many mobile carriers. A free self-hosted coturn fixes that:
// set TURN_URLS plus TURN_SECRET (coturn "use-auth-secret") or TURN_USERNAME/TURN_CREDENTIAL.
const TURN_TTL_SEC = 12 * 60 * 60;
app.get('/api/ice-servers', requireAuth, (req, res) => {
  const iceServers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  const turnUrls = (process.env.TURN_URLS || '').split(',').map((u) => u.trim()).filter(Boolean);
  if (turnUrls.length > 0) {
    if (process.env.TURN_SECRET) {
      const username = `${Math.floor(Date.now() / 1000) + TURN_TTL_SEC}:${req.user.id}`;
      const credential = crypto.createHmac('sha1', process.env.TURN_SECRET).update(username).digest('base64');
      iceServers.push({ urls: turnUrls, username, credential });
    } else if (process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
      iceServers.push({ urls: turnUrls, username: process.env.TURN_USERNAME, credential: process.env.TURN_CREDENTIAL });
    }
  }
  return res.json({ iceServers });
});

async function areFriends(userA, userB) {
  const { rows } = await query(
    `SELECT 1 FROM friendships
     WHERE status = 'accepted'
       AND ((requester_id = $1 AND addressee_id = $2) OR (requester_id = $2 AND addressee_id = $1))`,
    [userA, userB]
  );
  return rows.length > 0;
}

// Generic safe error handler
app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

// ---------------- SOCKET.IO REAL-TIME ENGINE ----------------
const io = new SocketIOServer(server, {
  maxHttpBufferSize: 256 * 1024,
  cors: {
    origin: (origin, cb) => cb(null, isAllowedOrigin(origin)),
    credentials: true,
  },
  // WebSocket upgrades bypass CORS, so check Origin for every transport.
  allowRequest: (req, cb) => cb(null, isAllowedOrigin(req.headers.origin, req.headers.host)),
});

function emitToUser(userId, event, payload) {
  const sockets = onlineUsers.get(userId);
  if (!sockets) return;
  for (const sid of sockets) {
    io.to(sid).emit(event, payload);
  }
}

// Token bucket per socket + event: bursts are fine, floods are dropped.
const RATE_LIMITS = {
  chat: { capacity: 8, perSec: 1 },
  reaction: { capacity: 10, perSec: 3 },
  game: { capacity: 30, perSec: 10 },
  signal: { capacity: 300, perSec: 60 },
  room: { capacity: 6, perSec: 0.5 },
};
function allow(socket, kind) {
  const { capacity, perSec } = RATE_LIMITS[kind];
  const buckets = (socket.data.buckets ||= {});
  const now = Date.now();
  const b = (buckets[kind] ||= { tokens: capacity, at: now });
  b.tokens = Math.min(capacity, b.tokens + ((now - b.at) / 1000) * perSec);
  b.at = now;
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  return true;
}

const RECONNECT_GRACE_MS = 45_000;
const rooms = new Map();
const socketRoomMap = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) code += chars[bytes[i] % chars.length];
  return code;
}

function serializeRoom(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    activeGameId: room.activeGameId,
    matchInProgress: room.matchInProgress,
    series: room.series,
    turnTimerSec: room.turnTimerSec,
    turnRemainingMs: room.turnDeadline ? Math.max(0, room.turnDeadline - Date.now()) : null,
    canUndo: room.undo ? room.undo.actor : null,
    undoRequestFrom: room.undoRequest?.from ?? null,
    members: room.members.map((m) => ({
      id: m.id,
      username: m.username,
      display_name: m.display_name,
      avatar_color: m.avatar_color,
      micOn: Boolean(m.micOn),
      camOn: Boolean(m.camOn),
      connected: m.connected,
    })),
    chat: room.chat.slice(-60),
  };
}

function broadcastRoomState(room) {
  const base = serializeRoom(room);
  for (const m of room.members) {
    if (!m.socketId) continue;
    io.to(m.socketId).emit('room:state', {
      room: base,
      gameState: getStateForUser(room.gameState, m.id),
    });
  }
}

// Every state-changing room operation runs through this queue so async actions never interleave.
function runInRoom(room, task) {
  room.queue = room.queue.then(task).catch((err) => console.error('room task error', err.message));
  return room.queue;
}

// playerOrder lets a rematch swap who moves first. The series tally survives rematches of the same game.
function startGame(room, gameId, playerOrder) {
  if (room.series?.gameId !== gameId) room.series = { gameId, wins: {}, draws: 0 };
  room.activeGameId = gameId;
  room.gameState = createInitialGameState(gameId, room, playerOrder);
  room.matchInProgress = false;
  room.undo = null;
  room.undoRequest = null;
  armTurnTimer(room);
}

// Rematch order: previous players still here with the first two swapped, then anyone new.
function rematchOrder(room) {
  const present = new Set(room.members.map((m) => m.id));
  const prev = (room.gameState?.players || []).filter((id) => present.has(id));
  if (prev.length >= 2) [prev[0], prev[1]] = [prev[1], prev[0]];
  return [...prev, ...room.members.map((m) => m.id).filter((id) => !prev.includes(id))];
}

async function recordResult(room, winnerId, loserId, isDraw) {
  if (isDraw) room.series.draws += 1;
  else room.series.wins[winnerId] = (room.series.wins[winnerId] || 0) + 1;
  await recordMatchResult(winnerId, loserId, room.activeGameId, isDraw);
}

// ---- Optional turn timer: runs once a competitive turn-based match is under way. ----
const TURN_TIMER_OPTIONS = [0, 30, 60, 120];

function armTurnTimer(room) {
  clearTimeout(room.turnTimer);
  room.turnTimer = null;
  room.turnDeadline = null;
  const state = room.gameState;
  if (!room.turnTimerSec || !room.matchInProgress || typeof state?.turnIndex !== 'number' || state.players.length < 2) return;
  const turnUser = state.players[state.turnIndex];
  room.turnDeadline = Date.now() + room.turnTimerSec * 1000;
  room.turnTimer = setTimeout(() => {
    runInRoom(room, async () => {
      if (room.gameState !== state || !room.matchInProgress || state.players[state.turnIndex] !== turnUser) return;
      const [p0, p1] = state.players;
      const winnerId = turnUser === p0 ? p1 : p0;
      state.winner = winnerId;
      state.timedOut = turnUser;
      room.matchInProgress = false;
      room.turnDeadline = null;
      room.undo = null;
      room.undoRequest = null;
      await recordResult(room, winnerId, turnUser, false);
      io.to(`room:${room.code}`).emit('room:timeout', { userId: turnUser });
      broadcastRoomState(room);
    });
  }, room.turnTimerSec * 1000);
}

// Abandoning a live competitive match (reset, switch, spin, leave) counts as a loss,
// so nobody can wipe a game they're about to lose.
async function forfeitIfInMatch(room, userId) {
  if (!room.matchInProgress) return;
  room.matchInProgress = false;
  const [p0, p1] = room.gameState?.players || [];
  if (!p0 || !p1 || (userId !== p0 && userId !== p1)) return;
  const winnerId = userId === p0 ? p1 : p0;
  await recordResult(room, winnerId, userId, false);
  io.to(`room:${room.code}`).emit('room:forfeit', { userId });
}

function finalizeMemberRemoval(room, userId) {
  if (rooms.get(room.code) !== room) return;
  const leaving = room.members.find((m) => m.id === userId);
  if (!leaving) return;
  clearTimeout(leaving.graceTimer);
  room.members = room.members.filter((m) => m.id !== userId);
  if (room.members.length === 0) {
    clearTimeout(room.turnTimer);
    rooms.delete(room.code);
    return;
  }
  if (room.hostId === userId) {
    room.hostId = (room.members.find((m) => m.connected) || room.members[0]).id;
  }
  io.to(`room:${room.code}`).emit('webrtc:peer-left', { userId });
  broadcastRoomState(room);
}

// immediate=true for an explicit leave; otherwise the seat is held for RECONNECT_GRACE_MS
// so a refresh or network blip doesn't kick the player out.
function detachSocket(socket, { immediate }) {
  const code = socketRoomMap.get(socket.id);
  if (!code) return null;
  socketRoomMap.delete(socket.id);
  socket.leave(`room:${code}`);
  const room = rooms.get(code);
  const member = room?.members.find((m) => m.socketId === socket.id);
  if (!member) return null;
  if (immediate) {
    finalizeMemberRemoval(room, member.id);
    return room;
  }
  member.socketId = null;
  member.connected = false;
  member.micOn = false;
  member.camOn = false;
  member.graceTimer = setTimeout(() => finalizeMemberRemoval(room, member.id), RECONNECT_GRACE_MS);
  broadcastRoomState(room);
  return room;
}

function attachSocket(socket, room, user) {
  const existing = room.members.find((m) => m.id === user.id);
  if (existing) {
    clearTimeout(existing.graceTimer);
    // Same account opened in another tab: the newest tab takes the seat.
    if (existing.socketId && existing.socketId !== socket.id) {
      socketRoomMap.delete(existing.socketId);
      const old = io.sockets.sockets.get(existing.socketId);
      old?.leave(`room:${room.code}`);
      old?.emit('room:closed', { reason: 'This room was opened in another tab.' });
    }
    Object.assign(existing, { socketId: socket.id, connected: true, graceTimer: null, micOn: false, camOn: false });
  } else {
    room.members.push({ ...user, socketId: socket.id, micOn: false, camOn: false, connected: true, graceTimer: null });
  }
  socketRoomMap.set(socket.id, room.code);
  socket.join(`room:${room.code}`);
}

// A user holds one seat at a time: joining a room releases seats held in others.
function releaseOtherSeats(userId, keepCode) {
  for (const room of [...rooms.values()]) {
    if (room.code === keepCode) continue;
    const m = room.members.find((x) => x.id === userId);
    if (!m) continue;
    if (m.socketId) socketRoomMap.delete(m.socketId);
    io.sockets.sockets.get(m.socketId)?.leave(`room:${room.code}`);
    finalizeMemberRemoval(room, userId);
  }
}

function currentRoom(socket) {
  const room = rooms.get(socketRoomMap.get(socket.id));
  return room || null;
}

io.use(async (socket, next) => {
  try {
    const user = await parseUserFromCookieHeader(socket.handshake.headers.cookie);
    if (!user) return next(new Error('Unauthorized'));
    socket.data.user = user;
    next();
  } catch {
    next(new Error('Unauthorized'));
  }
});

io.on('connection', (socket) => {
  const user = socket.data.user;
  if (!onlineUsers.has(user.id)) onlineUsers.set(user.id, new Set());
  onlineUsers.get(user.id).add(socket.id);
  io.emit('presence:update', { userId: user.id, online: true });

  // --- TOTAL / GLOBAL CHAT ---
  socket.on('chat:global', async (payload) => {
    if (!allow(socket, 'chat')) return;
    const text = String(payload?.content || '').trim().slice(0, 500);
    if (!text) return;
    try {
      const { rows } = await query(
        "INSERT INTO messages (sender_id, recipient_id, channel, content) VALUES ($1, NULL, 'global', $2) RETURNING id, created_at",
        [user.id, text]
      );
      io.emit('chat:global', {
        id: rows[0].id,
        sender_id: user.id,
        display_name: user.display_name,
        username: user.username,
        avatar_color: user.avatar_color,
        content: text,
        created_at: rows[0].created_at,
      });
    } catch (err) {
      console.error('chat:global error', err.message);
    }
  });

  // --- DIRECT MESSAGE (PERSISTENT, FRIENDS ONLY) ---
  socket.on('chat:dm', async (payload) => {
    if (!allow(socket, 'chat')) return;
    const rid = Number(payload?.recipientId);
    const text = String(payload?.content || '').trim().slice(0, 500);
    if (!Number.isInteger(rid) || rid === user.id || !text) return;
    try {
      if (!(await areFriends(user.id, rid))) return;
      const { rows } = await query(
        "INSERT INTO messages (sender_id, recipient_id, channel, content) VALUES ($1, $2, 'dm', $3) RETURNING id, created_at",
        [user.id, rid, text]
      );
      const msg = {
        id: rows[0].id,
        sender_id: user.id,
        recipient_id: rid,
        display_name: user.display_name,
        username: user.username,
        avatar_color: user.avatar_color,
        content: text,
        created_at: rows[0].created_at,
      };
      emitToUser(user.id, 'chat:dm', msg);
      emitToUser(rid, 'chat:dm', msg);
    } catch (err) {
      console.error('chat:dm error', err.message);
    }
  });

  // --- PRIVATE ROOMS ---
  socket.on('room:create', (payload, cb) => {
    if (!allow(socket, 'room')) return cb?.({ ok: false, error: 'Slow down a little.' });
    const prev = detachSocket(socket, { immediate: true });
    if (prev) forfeitIfInMatch(prev, user.id).catch(() => {});
    let code = generateRoomCode();
    while (rooms.has(code)) code = generateRoomCode();
    releaseOtherSeats(user.id, code);

    const gameId = payload?.gameId;
    const validGame = GAME_CATALOG.some((g) => g.id === gameId) ? gameId : 'tic-tac-toe';
    const room = { code, hostId: user.id, members: [], chat: [], queue: Promise.resolve(), turnTimerSec: 0, series: null };
    rooms.set(code, room);
    attachSocket(socket, room, user);
    startGame(room, validGame);
    broadcastRoomState(room);
    cb?.({ ok: true, code });
  });

  // Used both for first joins and for automatic rejoin after a reconnect.
  socket.on('room:join', (payload, cb) => {
    if (!allow(socket, 'room')) return cb?.({ ok: false, error: 'Slow down a little.' });
    const cleanCode = String(payload?.code || '').trim().toUpperCase();
    const room = rooms.get(cleanCode);
    if (!room) return cb?.({ ok: false, error: 'Room not found. Check the 6-letter code.' });
    const alreadyMember = room.members.some((m) => m.id === user.id);
    if (room.members.length >= 6 && !alreadyMember) {
      return cb?.({ ok: false, error: 'Room is full.' });
    }

    if (socketRoomMap.get(socket.id) !== cleanCode) {
      const prev = detachSocket(socket, { immediate: true });
      if (prev) forfeitIfInMatch(prev, user.id).catch(() => {});
    }
    releaseOtherSeats(user.id, cleanCode);
    attachSocket(socket, room, user);

    if (room.gameState && room.gameState.players.length < 2 && room.members.length >= 2) {
      startGame(room, room.activeGameId);
    }

    broadcastRoomState(room);
    // Peers drop any stale connection to this user and renegotiate from scratch.
    socket.to(`room:${cleanCode}`).emit('webrtc:peer-joined', { userId: user.id, displayName: user.display_name });
    cb?.({ ok: true, code: cleanCode });
  });

  socket.on('room:leave', () => {
    const room = currentRoom(socket);
    if (!room) return;
    runInRoom(room, async () => {
      await forfeitIfInMatch(room, user.id);
      detachSocket(socket, { immediate: true });
    });
  });

  socket.on('room:invite', async (payload) => {
    if (!allow(socket, 'room')) return;
    const fid = Number(payload?.friendId);
    const room = currentRoom(socket);
    if (!room || !Number.isInteger(fid)) return;
    try {
      if (!(await areFriends(user.id, fid))) return;
    } catch {
      return;
    }
    const game = GAME_CATALOG.find((g) => g.id === room.activeGameId);
    emitToUser(fid, 'room:invited', {
      from: { id: user.id, display_name: user.display_name, username: user.username, avatar_color: user.avatar_color },
      roomCode: room.code,
      gameName: game?.name || 'Private Room',
      gameEmoji: game?.emoji || '🎮',
    });
  });

  socket.on('room:chat', (payload) => {
    if (!allow(socket, 'chat')) return;
    const room = currentRoom(socket);
    if (!room) return;
    const text = String(payload?.content || '').trim().slice(0, 400);
    if (!text) return;
    const msg = {
      id: `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      sender_id: user.id,
      display_name: user.display_name,
      avatar_color: user.avatar_color,
      content: text,
      created_at: new Date().toISOString(),
    };
    room.chat.push(msg);
    if (room.chat.length > 100) room.chat.shift();
    io.to(`room:${room.code}`).emit('room:chat', msg);
  });

  socket.on('room:reaction', (payload) => {
    if (!allow(socket, 'reaction')) return;
    const room = currentRoom(socket);
    if (!room) return;
    const allowed = ['❤️', '🥰', '😘', '💖', '🫶', '🥺', '😂', '🔥', '😮', '👏', '🎉', '✨', '🏸', '⚽', '🏏'];
    if (!allowed.includes(payload?.emoji)) return;
    io.to(`room:${room.code}`).emit('room:reaction', {
      id: `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      emoji: payload.emoji,
      from: user.display_name,
    });
  });

  socket.on('room:switch-game', (payload) => {
    if (!allow(socket, 'game')) return;
    const room = currentRoom(socket);
    const gameId = payload?.gameId;
    if (!room || !GAME_CATALOG.some((g) => g.id === gameId)) return;
    runInRoom(room, async () => {
      await forfeitIfInMatch(room, user.id);
      startGame(room, gameId);
      broadcastRoomState(room);
    });
  });

  socket.on('room:spin-wheel', () => {
    if (!allow(socket, 'game')) return;
    const room = currentRoom(socket);
    if (!room) return;
    runInRoom(room, async () => {
      await forfeitIfInMatch(room, user.id);
      const picked = GAME_CATALOG[crypto.randomInt(GAME_CATALOG.length)];
      startGame(room, picked.id);
      io.to(`room:${room.code}`).emit('room:wheel-picked', { game: picked });
      broadcastRoomState(room);
    });
  });

  // --- GAMEPLAY ACTIONS ---
  socket.on('game:action', (action, cb) => {
    if (!allow(socket, 'game')) return cb?.({ ok: false, error: 'Too fast!' });
    const room = currentRoom(socket);
    if (!room || !room.gameState) return cb?.({ ok: false, error: 'Not in a game room' });

    runInRoom(room, async () => {
      try {
        const undoable = hasPublicMoves(room.activeGameId) && isCompetitiveGame(room.activeGameId);
        const snapshot = undoable ? { state: structuredClone(room.gameState), matchInProgress: room.matchInProgress } : null;
        const res = await applyGameAction(room.gameState, user.id, action, room);
        if (res.error) return cb?.({ ok: false, error: res.error });

        room.undoRequest = null;
        room.undo = snapshot && !res.matchEnded ? { ...snapshot, actor: user.id } : null;
        if (res.matchEnded) {
          room.matchInProgress = false;
          if (room.gameState.players.length >= 2) {
            const [p0, p1] = room.gameState.players;
            if (res.isDraw) {
              await recordResult(room, p0, p1, true);
            } else if (res.winnerId) {
              const loserId = res.winnerId === p0 ? p1 : p0;
              await recordResult(room, res.winnerId, loserId, false);
            }
          }
        } else if (isCompetitiveGame(room.activeGameId) && room.gameState.players.length >= 2) {
          room.matchInProgress = true;
        }

        armTurnTimer(room);
        broadcastRoomState(room);
        cb?.({ ok: true, wrongGuess: res.wrongGuess });
      } catch (err) {
        console.error('game:action error', err.message);
        cb?.({ ok: false, error: 'Action failed' });
      }
    });
  });

  socket.on('game:reset', () => {
    if (!allow(socket, 'game')) return;
    const room = currentRoom(socket);
    if (!room) return;
    runInRoom(room, async () => {
      await forfeitIfInMatch(room, user.id);
      startGame(room, room.activeGameId, rematchOrder(room));
      broadcastRoomState(room);
    });
  });

  socket.on('room:set-timer', (payload) => {
    if (!allow(socket, 'game')) return;
    const room = currentRoom(socket);
    const seconds = Number(payload?.seconds);
    if (!room || room.matchInProgress || !TURN_TIMER_OPTIONS.includes(seconds)) return;
    room.turnTimerSec = seconds;
    broadcastRoomState(room);
  });

  // Undo needs the other player's consent; only the player who made the last move can ask.
  socket.on('room:undo-request', () => {
    if (!allow(socket, 'game')) return;
    const room = currentRoom(socket);
    if (!room?.undo || room.undo.actor !== user.id || room.undoRequest) return;
    room.undoRequest = { from: user.id };
    broadcastRoomState(room);
  });

  socket.on('room:undo-respond', (payload) => {
    if (!allow(socket, 'game')) return;
    const room = currentRoom(socket);
    if (!room?.undoRequest || room.undoRequest.from === user.id || !room.gameState?.players.includes(user.id)) return;
    runInRoom(room, async () => {
      if (!room.undoRequest || !room.undo) return;
      if (payload?.accept) {
        room.gameState = room.undo.state;
        room.matchInProgress = room.undo.matchInProgress;
        room.undo = null;
      }
      room.undoRequest = null;
      armTurnTimer(room);
      broadcastRoomState(room);
    });
  });

  // --- WEBRTC SIGNALING (perfect negotiation: one description event for offers and answers) ---
  function getPeerInSameRoom(targetUserId) {
    const room = currentRoom(socket);
    if (!room) return null;
    const peer = room.members.find((m) => m.id === Number(targetUserId));
    return peer?.socketId && peer.id !== user.id ? peer : null;
  }

  socket.on('webrtc:description', (payload) => {
    if (!allow(socket, 'signal')) return;
    const d = payload?.description;
    if (!d || !['offer', 'answer'].includes(d.type) || typeof d.sdp !== 'string' || d.sdp.length > 30_000) return;
    const peer = getPeerInSameRoom(payload.targetUserId);
    if (!peer) return;
    io.to(peer.socketId).emit('webrtc:description', { fromUserId: user.id, description: { type: d.type, sdp: d.sdp } });
  });

  socket.on('webrtc:ice-candidate', (payload) => {
    if (!allow(socket, 'signal')) return;
    const c = payload?.candidate;
    if (!c || typeof c.candidate !== 'string' || c.candidate.length > 1000) return;
    const peer = getPeerInSameRoom(payload.targetUserId);
    if (!peer) return;
    io.to(peer.socketId).emit('webrtc:ice-candidate', {
      fromUserId: user.id,
      candidate: {
        candidate: c.candidate,
        sdpMid: typeof c.sdpMid === 'string' ? c.sdpMid.slice(0, 64) : null,
        sdpMLineIndex: Number.isInteger(c.sdpMLineIndex) ? c.sdpMLineIndex : null,
        usernameFragment: typeof c.usernameFragment === 'string' ? c.usernameFragment.slice(0, 256) : null,
      },
    });
  });

  socket.on('webrtc:media-state', (payload) => {
    if (!allow(socket, 'reaction')) return;
    const room = currentRoom(socket);
    const member = room?.members.find((m) => m.socketId === socket.id);
    if (!member) return;
    member.micOn = Boolean(payload?.micOn);
    member.camOn = Boolean(payload?.camOn);
    broadcastRoomState(room);
  });

  socket.on('disconnect', () => {
    detachSocket(socket, { immediate: false });
    const set = onlineUsers.get(user.id);
    if (set) {
      set.delete(socket.id);
      if (set.size === 0) {
        onlineUsers.delete(user.id);
        io.emit('presence:update', { userId: user.id, online: false });
      }
    }
  });
});

// Serve built client in production
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

initDb()
  .then(() => {
    console.log('Connected to Supabase PostgreSQL & verified schema.');
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`DuoPlay server listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize Supabase PostgreSQL:', err.message);
    process.exit(1);
  });
