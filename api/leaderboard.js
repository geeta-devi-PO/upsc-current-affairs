// In-memory daily leaderboard store (persists for warm serverless instance lifetime)
// Clients merge this with a deterministic daily benchmark cohort and local storage.
const STORE = globalThis.__upscDailyLeaderboardStore || new Map();
globalThis.__upscDailyLeaderboardStore = STORE;

function getDayList(dateKey) {
  if (!STORE.has(dateKey)) {
    STORE.set(dateKey, new Map());
  }
  return STORE.get(dateKey);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();

  if (req.method === 'GET') {
    const dateKey = String(req.query?.date || new Date().toISOString().slice(0, 10));
    const map = getDayList(dateKey);
    return res.status(200).json({
      date: dateKey,
      entries: Array.from(map.values()),
    });
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    const dateKey = String(body.date || new Date().toISOString().slice(0, 10));
    const playerId = String(body.playerId || '').trim();
    if (!playerId) {
      return res.status(400).json({ error: 'playerId is required' });
    }
    const total = Math.max(1, Number(body.total || 5));
    const score = Math.max(0, Math.min(total, Number(body.score || 0)));
    const entry = {
      playerId,
      name: String(body.name || 'UPSC Aspirant').slice(0, 40),
      state: String(body.state || 'India').slice(0, 32),
      score,
      total,
      accuracy: Math.round((score / total) * 100),
      durationSec: Math.max(1, Number(body.durationSec || 60)),
      streak: Math.max(1, Number(body.streak || 1)),
      submittedAt: new Date().toISOString(),
    };
    const map = getDayList(dateKey);
    map.set(playerId, entry);
    return res.status(200).json({
      date: dateKey,
      saved: entry,
      entries: Array.from(map.values()),
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

