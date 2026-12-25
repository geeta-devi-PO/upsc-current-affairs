// Real Global Leaderboard API (Vercel Serverless Function)
// Supports durable, atomic multi-user ranking via Upstash Redis / Vercel KV REST API:
//   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
//   (or Vercel KV aliases: KV_REST_API_URL + KV_REST_API_TOKEN)
// Never injects fake or simulated peer users.

const MEMORY_STORE = globalThis.__upscRealLeaderboardStore || new Map();
globalThis.__upscRealLeaderboardStore = MEMORY_STORE;

function getRedisConfig() {
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ''), token };
}

async function redisCommand(cfg, args) {
  const resp = await fetch(`${cfg.url}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  if (!resp.ok) {
    throw new Error(`Redis REST HTTP ${resp.status}`);
  }
  const data = await resp.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

function parseHashEntries(raw) {
  if (!raw || !Array.isArray(raw)) return [];
  const entries = [];
  for (let i = 0; i < raw.length; i += 2) {
    try {
      const parsed = JSON.parse(raw[i + 1]);
      if (parsed && parsed.playerId) entries.push(parsed);
    } catch {
      // Skip malformed entry
    }
  }
  return entries;
}

function sortEntries(entries) {
  return [...entries].sort(
    (a, b) =>
      b.accuracy - a.accuracy ||
      b.score - a.score ||
      a.durationSec - b.durationSec ||
      (a.submittedAt || '').localeCompare(b.submittedAt || '')
  );
}

function sanitizeEntry(body, dateKey) {
  const playerId = String(body.playerId || '').trim().slice(0, 80);
  if (!playerId) return null;
  const total = Math.max(1, Math.min(50, Math.round(Number(body.total || 5))));
  const score = Math.max(0, Math.min(total, Math.round(Number(body.score || 0))));
  const durationSec = Math.max(1, Math.min(7200, Math.round(Number(body.durationSec || 60))));
  const streak = Math.max(1, Math.min(3650, Math.round(Number(body.streak || 1))));
  const name = String(body.name || 'UPSC Aspirant').trim().slice(0, 40) || 'UPSC Aspirant';
  const state = String(body.state || 'India').trim().slice(0, 32) || 'India';
  return {
    playerId,
    name,
    state,
    score,
    total,
    accuracy: Math.round((score / total) * 100),
    durationSec,
    streak,
    dateKey,
    submittedAt: new Date().toISOString(),
  };
}

function getMemoryDayMap(dateKey) {
  if (!MEMORY_STORE.has(dateKey)) MEMORY_STORE.set(dateKey, new Map());
  return MEMORY_STORE.get(dateKey);
}

function aggregateAllTime(allEntries) {
  const byPlayer = new Map();
  for (const e of allEntries) {
    const existing = byPlayer.get(e.playerId);
    if (!existing) {
      byPlayer.set(e.playerId, {
        playerId: e.playerId,
        name: e.name,
        state: e.state,
        score: e.score,
        total: e.total,
        accuracy: Math.round((e.score / Math.max(1, e.total)) * 100),
        durationSec: e.durationSec,
        streak: e.streak,
        daysPlayed: 1,
        submittedAt: e.submittedAt,
      });
    } else {
      existing.name = e.name;
      existing.state = e.state;
      existing.score += e.score;
      existing.total += e.total;
      existing.accuracy = Math.round((existing.score / Math.max(1, existing.total)) * 100);
      existing.durationSec += e.durationSec;
      existing.streak = Math.max(existing.streak, e.streak);
      existing.daysPlayed += 1;
      if ((e.submittedAt || '') > (existing.submittedAt || '')) {
        existing.submittedAt = e.submittedAt;
      }
    }
  }
  return sortEntries(Array.from(byPlayer.values()));
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(204).end();

  const redis = getRedisConfig();
  const storage = redis ? 'upstash-redis' : 'memory-ephemeral';

  try {
    if (req.method === 'GET') {
      const dateKey = String(req.query?.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const scope = String(req.query?.scope || 'today');

      if (scope === 'all') {
        let allEntries = [];
        if (redis) {
          const indexRaw = await redisCommand(redis, ['SMEMBERS', 'upsc:lb:dates']);
          const dates = Array.isArray(indexRaw) ? indexRaw.slice(-30) : [];
          for (const d of dates) {
            const rawHash = await redisCommand(redis, ['HGETALL', `upsc:lb:${d}`]);
            allEntries.push(...parseHashEntries(rawHash));
          }
        } else {
          for (const dayMap of MEMORY_STORE.values()) {
            allEntries.push(...Array.from(dayMap.values()));
          }
        }
        return res.status(200).json({
          date: dateKey,
          scope: 'all',
          storage,
          syncedAt: new Date().toISOString(),
          entries: aggregateAllTime(allEntries),
        });
      }

      let entries = [];
      if (redis) {
        const rawHash = await redisCommand(redis, ['HGETALL', `upsc:lb:${dateKey}`]);
        entries = sortEntries(parseHashEntries(rawHash));
      } else {
        entries = sortEntries(Array.from(getMemoryDayMap(dateKey).values()));
      }

      return res.status(200).json({
        date: dateKey,
        scope: 'today',
        storage,
        syncedAt: new Date().toISOString(),
        entries,
      });
    }

    if (req.method === 'POST') {
      const body = req.body || {};
      const dateKey = String(body.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const entry = sanitizeEntry(body, dateKey);
      if (!entry) {
        return res.status(400).json({ error: 'Valid playerId is required' });
      }

      let entries = [];
      if (redis) {
        await redisCommand(redis, [
          'HSET',
          `upsc:lb:${dateKey}`,
          entry.playerId,
          JSON.stringify(entry),
        ]);
        await redisCommand(redis, ['SADD', 'upsc:lb:dates', dateKey]);
        const rawHash = await redisCommand(redis, ['HGETALL', `upsc:lb:${dateKey}`]);
        entries = sortEntries(parseHashEntries(rawHash));
      } else {
        const map = getMemoryDayMap(dateKey);
        map.set(entry.playerId, entry);
        entries = sortEntries(Array.from(map.values()));
      }

      return res.status(200).json({
        date: dateKey,
        storage,
        syncedAt: new Date().toISOString(),
        saved: entry,
        entries,
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Leaderboard service error',
      storage,
    });
  }
}
