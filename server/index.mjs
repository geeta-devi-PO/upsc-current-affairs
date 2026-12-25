import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { URL } from 'node:url';

const PORT = Number(process.env.PORT || 3001);
const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const DATA_FILE = path.join(DATA_DIR, 'leaderboard.json');

const HT_FEED_URLS = {
  'india-news': 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml',
  'world-news': 'https://www.hindustantimes.com/feeds/rss/world-news/rssfeed.xml',
  business: 'https://www.hindustantimes.com/feeds/rss/business/rssfeed.xml',
  science: 'https://www.hindustantimes.com/feeds/rss/science/rssfeed.xml',
  analysis: 'https://www.hindustantimes.com/feeds/rss/analysis/rssfeed.xml',
  education: 'https://www.hindustantimes.com/feeds/rss/education/rssfeed.xml',
};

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
  if (!resp.ok) throw new Error(`Redis REST HTTP ${resp.status}`);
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
      // Ignore malformed entry
    }
  }
  return entries;
}

function loadDiskStore() {
  try {
    if (!fs.existsSync(DATA_FILE)) return {};
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveDiskStore(store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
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

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 100_000) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

async function callGeminiUpscDigest(body) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { enhanced: false, reason: 'GEMINI_API_KEY not configured' };
  }

  const mode = body.mode || 'article-digest';
  let prompt = '';
  if (mode === 'mains-eval') {
    const { question = '', answerText = '', gsPaper = 'GS-II', wordLimit = 150 } = body;
    prompt = `You are a senior UPSC CSE Mains evaluator. Evaluate this student answer for ${gsPaper} (${wordLimit} word target).
Question: ${question}
Answer: ${answerText}

Return strict JSON with key:
- "feedback": a crisp, constructive 5-7 line evaluation covering Strengths, Missing Dimensions/Articles/Data, Structure & Word-Limit Adherence, and Estimated Band (out of 10 or 15).`;
  } else {
    const { title = '', description = '', feedLabel = '', gsPaper = 'GS-II' } = body;
    prompt = `You are a UPSC Civil Services mentor. Summarize this Hindustan Times news item for UPSC CSE Prelims + Mains.
Title: ${title}
Section: ${feedLabel}
Default GS Paper: ${gsPaper}
Summary: ${description}

Return strict JSON with keys:
- "gsPaper": one of "GS-I", "GS-II", "GS-III", "GS-IV", "Prelims"
- "syllabusSubtopic": concise UPSC syllabus subtopic label
- "bulletins": array of 4 concise bullet points (Context, Constitutional/Institutional/Economic Angle, Key Facts, Way Forward)
- "prelimsFact": 1 crisp Prelims-ready factual takeaway sentence
- "prelimsFocus": 1 sentence highlighting what Prelims facts/bodies/maps to revise
- "mainsAngle": 1 crisp Mains answer-writing perspective sentence
- "mainsDimensions": array of 3-4 analytical dimensions for Mains GS answers`;
  }

  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.3 },
      }),
    }
  );
  if (!resp.ok) throw new Error(`Gemini HTTP ${resp.status}`);
  const data = await resp.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return { enhanced: false };
  return { enhanced: true, ...JSON.parse(text) };
}

const server = http.createServer(async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://localhost:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/api/news') {
    const slug = url.searchParams.get('feed') || 'india-news';
    const target = HT_FEED_URLS[slug];
    if (!target) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `Unsupported feed slug: ${slug}` }));
      return;
    }

    try {
      const upstream = await fetch(target, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; UpscCurrentAffairsBot/1.0)',
          Accept: 'application/rss+xml, application/xml, text/xml',
        },
      });
      const xml = await upstream.text();
      res.writeHead(upstream.status, {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      });
      res.end(xml);
    } catch (err) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Upstream fetch failed' }));
    }
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/digest') {
    try {
      const body = await readJsonBody(req);
      const result = await callGeminiUpscDigest(body);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ enhanced: false, error: err instanceof Error ? err.message : 'Digest failed' }));
    }
    return;
  }

  if (url.pathname === '/api/leaderboard') {
    const redis = getRedisConfig();
    const storage = redis ? 'upstash-redis' : 'local-disk';

    try {
      if (req.method === 'GET') {
        const dateKey = String(url.searchParams.get('date') || new Date().toISOString().slice(0, 10)).slice(0, 10);
        const scope = String(url.searchParams.get('scope') || 'today');

        if (scope === 'all') {
          let allEntries = [];
          if (redis) {
            const dates = await redisCommand(redis, ['SMEMBERS', 'upsc:lb:dates']);
            for (const d of Array.isArray(dates) ? dates.slice(-30) : []) {
              const rawHash = await redisCommand(redis, ['HGETALL', `upsc:lb:${d}`]);
              allEntries.push(...parseHashEntries(rawHash));
            }
          } else {
            const disk = loadDiskStore();
            for (const dayObj of Object.values(disk)) {
              if (dayObj && typeof dayObj === 'object') {
                allEntries.push(...Object.values(dayObj));
              }
            }
          }
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({
            date: dateKey,
            scope: 'all',
            storage,
            syncedAt: new Date().toISOString(),
            entries: aggregateAllTime(allEntries),
          }));
          return;
        }

        let entries = [];
        if (redis) {
          const rawHash = await redisCommand(redis, ['HGETALL', `upsc:lb:${dateKey}`]);
          entries = sortEntries(parseHashEntries(rawHash));
        } else {
          const disk = loadDiskStore();
          entries = sortEntries(Object.values(disk[dateKey] || {}));
        }

        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({
          date: dateKey,
          scope: 'today',
          storage,
          syncedAt: new Date().toISOString(),
          entries,
        }));
        return;
      }

      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const dateKey = String(body.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
        const entry = sanitizeEntry(body, dateKey);
        if (!entry) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Valid playerId is required' }));
          return;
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
          const disk = loadDiskStore();
          if (!disk[dateKey]) disk[dateKey] = {};
          disk[dateKey][entry.playerId] = entry;
          saveDiskStore(disk);
          entries = sortEntries(Object.values(disk[dateKey]));
        }

        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({
          date: dateKey,
          storage,
          syncedAt: new Date().toISOString(),
          saved: entry,
          entries,
        }));
        return;
      }
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        error: err instanceof Error ? err.message : 'Leaderboard failed',
        storage,
      }));
      return;
    }
  }

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(
    JSON.stringify({
      ok: true,
      service: 'UPSC Prep Studio — HT Collector, Digest & Real Leaderboard API',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      leaderboardStorage: getRedisConfig() ? 'upstash-redis' : 'local-disk',
      feeds: Object.keys(HT_FEED_URLS),
      modes: ['article-digest', 'mains-eval'],
    })
  );
});

server.listen(PORT, () => {
  const mode = getRedisConfig() ? 'Upstash Redis / Vercel KV' : `Local disk (${DATA_FILE})`;
  console.log(`UPSC News Proxy listening on http://localhost:${PORT} · Leaderboard: ${mode}`);
});
