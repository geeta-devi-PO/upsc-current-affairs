export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(200).json({ enhanced: false, reason: 'GEMINI_API_KEY not configured' });
  }

  const body = req.body || {};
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

  try {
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
    if (!text) return res.status(200).json({ enhanced: false });
    return res.status(200).json({ enhanced: true, ...JSON.parse(text) });
  } catch (err) {
    return res.status(500).json({
      enhanced: false,
      error: err instanceof Error ? err.message : 'Gemini digest failed',
    });
  }
}
