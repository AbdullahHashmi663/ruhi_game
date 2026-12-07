import crypto from 'node:crypto';
import fs from 'node:fs';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const secretFile = path.resolve(__dirname, '../data/.session_secret');

function loadSessionSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32) {
    return process.env.SESSION_SECRET;
  }
  if (fs.existsSync(secretFile)) {
    return fs.readFileSync(secretFile, 'utf8').trim();
  }
  const generated = crypto.randomBytes(48).toString('hex');
  fs.mkdirSync(path.dirname(secretFile), { recursive: true });
  fs.writeFileSync(secretFile, generated, { mode: 0o600 });
  return generated;
}

const SESSION_SECRET = loadSessionSecret();
export const SESSION_COOKIE = 'duoplay_session';
const SESSION_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

const scrypt = promisify(crypto.scrypt);

// Async scrypt keeps the event loop (and every live game) responsive during logins.
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, 64);
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  const parts = String(storedHash).split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = await scrypt(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function generateFriendCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

export function signSessionToken(userId) {
  const exp = Date.now() + SESSION_MAX_AGE_MS;
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.uid || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed.uid;
  } catch {
    return null;
  }
}

export async function getPublicUser(userId) {
  const { rows } = await query(
    'SELECT id, username, display_name, avatar_color, friend_code, created_at FROM users WHERE id = $1',
    [userId]
  );
  return rows[0] || null;
}

export function setSessionCookie(res, userId) {
  const token = signSessionToken(userId);
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_MAX_AGE_MS,
    path: '/',
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
}

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[SESSION_COOKIE];
    const uid = verifySessionToken(token);
    if (!uid) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const user = await getPublicUser(uid);
    if (!user) {
      clearSessionCookie(res);
      return res.status(401).json({ error: 'Session expired' });
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export async function parseUserFromCookieHeader(cookieHeader) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const pairs = cookieHeader.split(';');
  for (const part of pairs) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key === SESSION_COOKIE) {
      const uid = verifySessionToken(val);
      return uid ? await getPublicUser(uid) : null;
    }
  }
  return null;
}

const rateBuckets = new Map();
export function authRateLimit(req, res, next) {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const windowMs = 60_000;
  const maxReqs = 30;
  const entry = rateBuckets.get(ip) || { count: 0, resetAt: now + windowMs };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + windowMs;
  }
  entry.count += 1;
  rateBuckets.set(ip, entry);
  if (entry.count > maxReqs) {
    return res.status(429).json({ error: 'Too many requests. Please wait a minute.' });
  }
  next();
}

// Per-account lockout: stops password guessing spread across many IPs.
const LOGIN_FAIL_LIMIT = 10;
const LOGIN_LOCK_MS = 15 * 60_000;
const loginFailures = new Map(); // username -> { count, resetAt }

export function isLoginLocked(username) {
  const entry = loginFailures.get(username);
  return Boolean(entry && entry.count >= LOGIN_FAIL_LIMIT && entry.resetAt > Date.now());
}

export function recordLoginFailure(username) {
  const now = Date.now();
  const entry = loginFailures.get(username);
  if (!entry || entry.resetAt <= now) {
    loginFailures.set(username, { count: 1, resetAt: now + LOGIN_LOCK_MS });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(username) {
  loginFailures.delete(username);
}

// Drop expired entries so the maps don't grow forever.
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateBuckets) if (entry.resetAt <= now) rateBuckets.delete(key);
  for (const [key, entry] of loginFailures) if (entry.resetAt <= now) loginFailures.delete(key);
}, 5 * 60_000).unref();
