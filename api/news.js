const HT_FEED_URLS = {
  'india-news': 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml',
  'world-news': 'https://www.hindustantimes.com/feeds/rss/world-news/rssfeed.xml',
  business: 'https://www.hindustantimes.com/feeds/rss/business/rssfeed.xml',
  science: 'https://www.hindustantimes.com/feeds/rss/science/rssfeed.xml',
  analysis: 'https://www.hindustantimes.com/feeds/rss/analysis/rssfeed.xml',
  education: 'https://www.hindustantimes.com/feeds/rss/education/rssfeed.xml',
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const slug = String(req.query?.feed || 'india-news');
  const target = HT_FEED_URLS[slug];
  if (!target) {
    return res.status(400).json({ error: `Unsupported feed slug: ${slug}` });
  }

  try {
    const upstream = await fetch(target, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; UpscCurrentAffairsBot/1.0)',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
    });
    const xml = await upstream.text();
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(upstream.status).send(xml);
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to fetch Hindustan Times RSS',
    });
  }
}

