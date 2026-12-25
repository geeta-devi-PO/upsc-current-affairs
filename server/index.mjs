import http from 'node:http';
import { URL } from 'node:url';

const PORT = Number(process.env.PORT || 3001);
const LEADERBOARD_STORE = new Map();

function getLeaderboardDay(dateKey) {
  if (!LEADERBOARD_STORE.has(dateKey)) {
    LEADERBOARD_STORE.set(dateKey, new Map());
  }
  return LEADERBOARD_STORE.get(dateKey);
}

const HT_FEED_URLS = {
  'india-news': 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml',
  'world-news': 'https://www.hindustantimes.com/feeds/rss/world-news/rssfeed.xml',
  business: 'https://www.hindustantimes.com/feeds/rss/business/rssfeed.xml',
  science: 'https://www.hindustantimes.com/feeds/rss/science/rssfeed.xml',
  analysis: 'https://www.hindustantimes.com/feeds/rss/analysis/rssfeed.xml',
  education: 'https://www.hindustantimes.com/feeds/rss/education/rssfeed.xml',
};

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
  if (!resp.ok) {
    throw new Error(`Gemini HTTP ${resp.status}`);
  }
  const data = await resp.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return { enhanced: false };
  const parsed = JSON.parse(text);
  return { enhanced: true, ...parsed };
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
    if (req.method === 'GET') {
      const dateKey = url.searchParams.get('date') || new Date().toISOString().slice(0, 10);
      const dayMap = getLeaderboardDay(dateKey);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ date: dateKey, entries: Array.from(dayMap.values()) }));
      return;
    }
    if (req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const dateKey = String(body.date || new Date().toISOString().slice(0, 10));
        const playerId = String(body.playerId || '').trim();
        if (!playerId) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'playerId is required' }));
          return;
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
        const dayMap = getLeaderboardDay(dateKey);
        dayMap.set(playerId, entry);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            date: dateKey,
            saved: entry,
            entries: Array.from(dayMap.values()),
          })
        );
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Leaderboard failed' }));
      }
      return;
    }
  }

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(
    JSON.stringify({
      ok: true,
      service: 'UPSC Prep Studio — HT Collector & Gemini Digest Proxy',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      feeds: Object.keys(HT_FEED_URLS),
      modes: ['article-digest', 'mains-eval'],
    })
  );
});

server.listen(PORT, () => {
  console.log(`UPSC News Proxy listening on http://localhost:${PORT}`);
});
