import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing in server/.env');
}

// Verify the database certificate when a CA file is provided (Supabase: Project Settings > Database > SSL).
function sslConfig() {
  const caPath = process.env.DATABASE_CA_PATH;
  if (caPath) {
    return { ca: fs.readFileSync(path.resolve(__dirname, '..', caPath), 'utf8'), rejectUnauthorized: true };
  }
  console.warn('[db] DATABASE_CA_PATH not set: TLS is encrypted but the server certificate is not verified.');
  return { rejectUnauthorized: false };
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: sslConfig(),
  max: 10,
  idleTimeoutMillis: 30_000,
});

export async function query(text, params = []) {
  return pool.query(text, params);
}

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT '#F25F70',
      password_hash TEXT NOT NULL,
      friend_code TEXT NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS friendships (
      id SERIAL PRIMARY KEY,
      requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      addressee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted')),
      is_partner BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(requester_id, addressee_id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id SERIAL PRIMARY KEY,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      recipient_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      channel TEXT NOT NULL CHECK(channel IN ('global', 'dm')),
      content TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_messages_channel ON messages(channel, created_at);
    CREATE INDEX IF NOT EXISTS idx_messages_dm ON messages(sender_id, recipient_id, created_at);

    CREATE TABLE IF NOT EXISTS scores (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      opponent_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      game_id TEXT NOT NULL,
      wins INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0,
      draws INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, opponent_id, game_id)
    );

    CREATE TABLE IF NOT EXISTS matches (
      id SERIAL PRIMARY KEY,
      game_id TEXT NOT NULL,
      player_a INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      player_b INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      winner_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      is_draw BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_matches_a ON matches(player_a, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_matches_b ON matches(player_b, created_at DESC);

    CREATE TABLE IF NOT EXISTS custom_prompts (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      game_id TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'sweet:truth',
      prompt_text TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

export async function recordMatchResult(winnerId, loserId, gameId, isDraw = false) {
  if (!winnerId || !loserId || winnerId === loserId) return;
  const sql = `
    INSERT INTO scores (user_id, opponent_id, game_id, wins, losses, draws, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6, NOW())
    ON CONFLICT (user_id, opponent_id, game_id)
    DO UPDATE SET
      wins = scores.wins + EXCLUDED.wins,
      losses = scores.losses + EXCLUDED.losses,
      draws = scores.draws + EXCLUDED.draws,
      updated_at = NOW()
  `;
  await pool.query('INSERT INTO matches (game_id, player_a, player_b, winner_id, is_draw) VALUES ($1, $2, $3, $4, $5)', [
    gameId,
    winnerId,
    loserId,
    isDraw ? null : winnerId,
    isDraw,
  ]);
  if (isDraw) {
    await pool.query(sql, [winnerId, loserId, gameId, 0, 0, 1]);
    await pool.query(sql, [loserId, winnerId, gameId, 0, 0, 1]);
  } else {
    await pool.query(sql, [winnerId, loserId, gameId, 1, 0, 0]);
    await pool.query(sql, [loserId, winnerId, gameId, 0, 1, 0]);
  }
}

// Per-opponent couple stats computed from match history (most recent first).
export function summarizeMatches(userId, rows) {
  const byOpp = new Map();
  const year = new Date().getFullYear();
  for (const m of rows) {
    const oppId = m.player_a === userId ? m.player_b : m.player_a;
    if (!byOpp.has(oppId)) {
      byOpp.set(oppId, {
        opponentId: oppId,
        opponentName: m.opponent_name,
        played: 0, wins: 0, losses: 0, draws: 0, thisYear: 0,
        games: {}, results: [], lastPlayed: m.created_at,
      });
    }
    const s = byOpp.get(oppId);
    const result = m.is_draw ? 'draw' : m.winner_id === userId ? 'win' : 'loss';
    s.played += 1;
    s[result === 'win' ? 'wins' : result === 'loss' ? 'losses' : 'draws'] += 1;
    if (new Date(m.created_at).getFullYear() === year) s.thisYear += 1;
    s.games[m.game_id] = (s.games[m.game_id] || 0) + 1;
    s.results.push(result);
  }
  return [...byOpp.values()].map(({ games, results, ...s }) => {
    let current = 0;
    while (current < results.length && results[current] === results[0]) current += 1;
    let best = 0;
    let run = 0;
    for (const r of results) {
      run = r === 'win' ? run + 1 : 0;
      best = Math.max(best, run);
    }
    const favorite = Object.entries(games).sort((a, b) => b[1] - a[1])[0];
    return {
      ...s,
      favoriteGame: favorite ? { gameId: favorite[0], played: favorite[1] } : null,
      currentStreak: results.length ? { result: results[0], count: current } : null,
      bestWinStreak: best,
    };
  });
}
