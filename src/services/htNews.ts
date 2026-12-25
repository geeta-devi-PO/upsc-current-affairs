import { Platform } from 'react-native';
import type { HtArticle, HtFeedSlug } from '../types';
import { analyzeArticleForUpsc } from './upscAnalyzer';

export interface FeedConfig {
  slug: HtFeedSlug;
  label: string;
  url: string;
}

export const HT_FEEDS: FeedConfig[] = [
  {
    slug: 'india-news',
    label: 'India & Polity',
    url: 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml',
  },
  {
    slug: 'world-news',
    label: 'World & IR',
    url: 'https://www.hindustantimes.com/feeds/rss/world-news/rssfeed.xml',
  },
  {
    slug: 'business',
    label: 'Economy',
    url: 'https://www.hindustantimes.com/feeds/rss/business/rssfeed.xml',
  },
  {
    slug: 'science',
    label: 'Sci-Tech & Env',
    url: 'https://www.hindustantimes.com/feeds/rss/science/rssfeed.xml',
  },
  {
    slug: 'analysis',
    label: 'Editorial & Analysis',
    url: 'https://www.hindustantimes.com/feeds/rss/analysis/rssfeed.xml',
  },
  {
    slug: 'education',
    label: 'Social & Education',
    url: 'https://www.hindustantimes.com/feeds/rss/education/rssfeed.xml',
  },
];

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  return m ? decodeXmlEntities(m[1]) : '';
}

function extractMediaUrl(block: string): string | undefined {
  const m = block.match(/<media:content[^>]+url=["']([^"']+)["']/i);
  if (m) return m[1];
  const enc = block.match(/<enclosure[^>]+url=["']([^"']+)["']/i);
  return enc ? enc[1] : undefined;
}

export function parseHtRssXml(xml: string, feed: FeedConfig): HtArticle[] {
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
  const parsed: HtArticle[] = [];

  for (const itemXml of itemMatches) {
    const title = extractTag(itemXml, 'title');
    const description = extractTag(itemXml, 'description');
    const link = extractTag(itemXml, 'link');
    const pubDate = extractTag(itemXml, 'pubDate');
    if (!title || !link) continue;

    const analysis = analyzeArticleForUpsc(title, description, feed.slug, link);
    const ts = pubDate ? Date.parse(pubDate) : Date.now();

    parsed.push({
      id: `${feed.slug}-${link.replace(/[^a-zA-Z0-9]/g, '').slice(-24)}`,
      title,
      description: description || title,
      link,
      pubDate: pubDate || new Date().toUTCString(),
      publishedTs: Number.isFinite(ts) ? ts : Date.now(),
      feedSlug: feed.slug,
      feedLabel: feed.label,
      imageUrl: extractMediaUrl(itemXml),
      ...analysis,
    });
  }

  return parsed;
}

export function getDefaultProxyBaseUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const { hostname, origin } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:3001';
    }
    return origin;
  }
  return '';
}

export async function fetchHtFeed(
  feed: FeedConfig,
  proxyBaseUrl?: string
): Promise<HtArticle[]> {
  const base = (proxyBaseUrl ?? getDefaultProxyBaseUrl()).trim().replace(/\/$/, '');

  const targetUrl =
    Platform.OS === 'web' || base
      ? `${base}/api/news?feed=${encodeURIComponent(feed.slug)}`
      : feed.url;

  const response = await fetch(targetUrl, {
    headers: { Accept: 'application/rss+xml, application/xml, text/xml, */*' },
  });
  if (!response.ok) {
    throw new Error(`Feed ${feed.label} failed with HTTP ${response.status}`);
  }
  const xml = await response.text();
  return parseHtRssXml(xml, feed);
}

export async function fetchAllHtFeeds(
  slugs: HtFeedSlug[] = HT_FEEDS.map((f) => f.slug),
  proxyBaseUrl?: string
): Promise<{ articles: HtArticle[]; failedFeeds: string[] }> {
  const selectedFeeds = HT_FEEDS.filter((f) => slugs.includes(f.slug));
  const results = await Promise.allSettled(
    selectedFeeds.map((feed) => fetchHtFeed(feed, proxyBaseUrl))
  );

  const byId = new Map<string, HtArticle>();
  const failedFeeds: string[] = [];

  results.forEach((res, idx) => {
    if (res.status === 'fulfilled') {
      for (const art of res.value) {
        const existing = byId.get(art.id);
        if (!existing || art.upscScore > existing.upscScore) {
          byId.set(art.id, art);
        }
      }
    } else {
      failedFeeds.push(selectedFeeds[idx].label);
    }
  });

  const articles = Array.from(byId.values()).sort(
    (a, b) => b.publishedTs - a.publishedTs
  );

  return { articles, failedFeeds };
}

export async function enhanceArticleWithAi(
  article: HtArticle,
  proxyBaseUrl?: string
): Promise<Partial<HtArticle> | null> {
  const base = (proxyBaseUrl ?? getDefaultProxyBaseUrl()).trim().replace(/\/$/, '');
  const endpoint = `${base}/api/digest`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'article-digest',
      title: article.title,
      description: article.description,
      feedLabel: article.feedLabel,
      gsPaper: article.gsPaper,
    }),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as {
    enhanced?: boolean;
    bulletins?: string[];
    prelimsFact?: string;
    mainsAngle?: string;
    gsPaper?: HtArticle['gsPaper'];
    syllabusSubtopic?: string;
    prelimsFocus?: string;
    mainsDimensions?: string[];
  };
  if (!json.enhanced || !Array.isArray(json.bulletins)) return null;
  return {
    bulletins: json.bulletins,
    prelimsFact: json.prelimsFact ?? article.prelimsFact,
    mainsAngle: json.mainsAngle ?? article.mainsAngle,
    gsPaper: json.gsPaper ?? article.gsPaper,
    syllabusMapping: json.syllabusSubtopic
      ? { ...article.syllabusMapping, subtopic: json.syllabusSubtopic }
      : article.syllabusMapping,
    relevance: {
      ...article.relevance,
      prelimsFocus: json.prelimsFocus ?? article.relevance.prelimsFocus,
      mainsDimensions:
        Array.isArray(json.mainsDimensions) && json.mainsDimensions.length > 0
          ? json.mainsDimensions
          : article.relevance.mainsDimensions,
    },
    aiEnhanced: true,
  };
}

export async function evaluateMainsAnswerWithAi(params: {
  question: string;
  answerText: string;
  gsPaper: string;
  wordLimit: number;
  proxyBaseUrl?: string;
}): Promise<string | null> {
  const base = (params.proxyBaseUrl ?? getDefaultProxyBaseUrl())
    .trim()
    .replace(/\/$/, '');
  const res = await fetch(`${base}/api/digest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'mains-eval',
      question: params.question,
      answerText: params.answerText,
      gsPaper: params.gsPaper,
      wordLimit: params.wordLimit,
    }),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { enhanced?: boolean; feedback?: string };
  if (!json.enhanced || !json.feedback) return null;
  return json.feedback;
}
