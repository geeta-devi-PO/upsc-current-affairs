import type { HtArticle } from '../types';
import { analyzeArticleForUpsc } from '../services/upscAnalyzer';

const SAMPLE_ITEMS = [
  {
    id: 'seed-1',
    title: 'Govt proposes interoperability, portability in messaging apps, verification of online accounts',
    description:
      'Telecom regulators and policy proposals examine binding interoperability and digital account verification frameworks across messaging platforms.',
    link: 'https://www.hindustantimes.com/india-news',
    pubDate: 'Fri, 25 Dec 2026 22:39:13 +0530',
    feedSlug: 'india-news' as const,
    feedLabel: 'India & Polity',
  },
  {
    id: 'seed-2',
    title: 'BSF on high alert ahead of proposed cross-border movement at Benapole land port',
    description:
      'Border Security Force steps up surveillance along the India-Bangladesh border focusing on integrated border management and regional diplomacy.',
    link: 'https://www.hindustantimes.com/india-news',
    pubDate: 'Fri, 25 Dec 2026 23:11:35 +0530',
    feedSlug: 'world-news' as const,
    feedLabel: 'World & IR',
  },
  {
    id: 'seed-3',
    title: 'High Court reviews constitutional scope of state welfare cash schemes ahead of polls',
    description:
      'Judicial scrutiny highlights fiscal discipline, Model Code of Conduct norms, and Article 282 discretionary grant frameworks.',
    link: 'https://www.hindustantimes.com/india-news',
    pubDate: 'Thu, 24 Dec 2026 18:17:11 +0530',
    feedSlug: 'india-news' as const,
    feedLabel: 'India & Polity',
  },
  {
    id: 'seed-4',
    title: 'RBI liquidity operations and inflation outlook guide sovereign bond yields in Q3',
    description:
      'Monetary Policy Committee watchers assess core CPI trends, rupee stability, and banking system credit growth for FY27.',
    link: 'https://www.hindustantimes.com/business',
    pubDate: 'Thu, 24 Dec 2026 16:00:00 +0530',
    feedSlug: 'business' as const,
    feedLabel: 'Economy',
  },
  {
    id: 'seed-5',
    title: 'Tiger reserve habitat expansion strengthens northern wildlife corridor conservation',
    description:
      'Forest conservation authorities coordinate wildlife translocation and ecological corridor protection under Project Tiger guidelines.',
    link: 'https://www.hindustantimes.com/science',
    pubDate: 'Thu, 24 Dec 2026 14:30:00 +0530',
    feedSlug: 'science' as const,
    feedLabel: 'Sci-Tech & Env',
  },
];

export function getSeedArticles(): HtArticle[] {
  return SAMPLE_ITEMS.map((item) => {
    const analyzed = analyzeArticleForUpsc(
      item.title,
      item.description,
      item.feedSlug,
      item.link
    );
    return {
      ...item,
      publishedTs: Date.parse(item.pubDate) || Date.now(),
      ...analyzed,
    };
  });
}

