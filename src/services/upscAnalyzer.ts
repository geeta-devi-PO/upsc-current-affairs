import type {
  GsPaper,
  HtArticle,
  HtFeedSlug,
  RelevanceLevel,
  RelevanceProfile,
  SourceReference,
  StaticConnection,
  SyllabusMapping,
} from '../types';
import {
  DEFAULT_SYLLABUS_BY_PAPER,
  getSyllabusMappingFromBlueprint,
  getTopicBlueprint,
  TOPIC_BLUEPRINTS,
  type TopicBlueprint,
} from '../data/syllabusKnowledge';

export interface AnalyzedArticleFields {
  gsPaper: GsPaper;
  upscScore: number;
  isUpscRelevant: boolean;
  keywords: string[];
  bulletins: string[];
  prelimsFact: string;
  mainsAngle: string;
  syllabusMapping: SyllabusMapping;
  staticConnections: StaticConnection[];
  relevance: RelevanceProfile;
  sourceRefs: SourceReference[];
}

const LOW_RELEVANCE_NOISE =
  /\b(stabbing|stabbed|murder|murdered|boyfriend|girlfriend|viral video|traffic jam|revellers|bollywood|actor|actress|cricket|ipl|celebrity|wedding|divorce|horoscope|astrology|box office|trailer)\b/i;

const FEED_DEFAULT_PAPER: Record<HtFeedSlug, GsPaper> = {
  'india-news': 'GS-II',
  'world-news': 'GS-II',
  business: 'GS-III',
  science: 'GS-III',
  analysis: 'GS-II',
  education: 'GS-I',
};

function toRelevanceLevel(score: number): RelevanceLevel {
  if (score >= 70) return 'High';
  if (score >= 48) return 'Medium';
  return 'Low';
}

function splitIntoCleanSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
}

function extractKeyEntities(text: string): string[] {
  const candidates = text.match(
    /\b(?:[A-Z]{2,}|[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\b/g
  );
  if (!candidates) return [];
  const stopWords = new Set([
    'The',
    'This',
    'That',
    'These',
    'With',
    'From',
    'India',
    'New',
    'Over',
    'After',
    'Ahead',
    'Amid',
    'Says',
    'Said',
    'Government',
    'Govt',
    'Police',
    'Court',
  ]);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of candidates) {
    const clean = c.trim();
    if (clean.length < 3 || stopWords.has(clean) || seen.has(clean.toLowerCase())) continue;
    seen.add(clean.toLowerCase());
    out.push(clean);
    if (out.length >= 6) break;
  }
  return out;
}

export function buildSourceReferences(
  articleLink: string,
  blueprint: TopicBlueprint
): SourceReference[] {
  const refs: SourceReference[] = [
    {
      label: 'Hindustan Times (Original Report)',
      type: 'news',
      url: articleLink,
    },
    ...blueprint.primarySources,
  ];
  const seen = new Set<string>();
  return refs.filter((r) => {
    const key = r.url.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function analyzeArticleForUpsc(
  title: string,
  description: string,
  feedSlug: HtFeedSlug,
  link = 'https://www.hindustantimes.com/'
): AnalyzedArticleFields {
  const fullText = `${title}. ${description}`.trim();

  let bestBlueprint: TopicBlueprint =
    DEFAULT_SYLLABUS_BY_PAPER[FEED_DEFAULT_PAPER[feedSlug]];
  let bestBoost = 0;
  let score = feedSlug === 'analysis' ? 60 : 44;

  const matchedThemes: string[] = [];

  for (const bp of TOPIC_BLUEPRINTS) {
    const matches = fullText.match(new RegExp(bp.pattern.source, 'gi'));
    if (matches && matches.length > 0) {
      const boost = Math.min(bp.weight + matches.length * 4, 44);
      score += boost;
      if (boost > bestBoost) {
        bestBoost = boost;
        bestBlueprint = bp;
      }
      matchedThemes.push(bp.section);
    }
  }

  if (LOW_RELEVANCE_NOISE.test(fullText)) {
    score -= 40;
  }

  const upscScore = Math.max(8, Math.min(98, score));
  const isUpscRelevant = upscScore >= 48;

  const hasFactKeywords =
    /\b(\d+|act|article|port|reserve|rbi|isro|summit|scheme|index|report|court|treaty|border|mission|bill)\b/i.test(
      fullText
    );
  const hasMainsKeywords =
    /\b(policy|reform|framework|review|constitutional|analysis|editorial|challenge|governance|strategy|security|climate|growth|ethics|rights|federalism|interoperability|corridor)\b/i.test(
      fullText
    );

  const prelimsScore = Math.max(
    10,
    Math.min(98, upscScore + (hasFactKeywords ? 6 : -6))
  );
  const mainsScore = Math.max(
    10,
    Math.min(
      98,
      upscScore + (feedSlug === 'analysis' ? 12 : 0) + (hasMainsKeywords ? 5 : -8)
    )
  );

  const sentences = splitIntoCleanSentences(description);
  const entities = extractKeyEntities(fullText);
  const keywordTags = Array.from(new Set([...matchedThemes, ...entities])).slice(0, 5);

  const bulletins: string[] = [
    `Headline Brief: ${title.trim()}`,
    sentences.length > 0
      ? `Key Context: ${sentences[0]}`
      : `Core Development: ${bestBlueprint.subtopic}.`,
  ];
  if (sentences.length > 1) {
    bulletins.push(`Additional Detail: ${sentences[1]}`);
  }
  bulletins.push(
    `Syllabus Map: ${bestBlueprint.paper} (${bestBlueprint.syllabusCode}) — ${bestBlueprint.subtopic}.`
  );
  bulletins.push(
    `Static Link: ${bestBlueprint.staticConnections[0].sourceBook} (${bestBlueprint.staticConnections[0].chapterOrProvision}).`
  );
  bulletins.push(`Mains Takeaway: ${bestBlueprint.mainsHint}`);

  const prelimsFact =
    sentences[0] ||
    `${title.trim()} (${bestBlueprint.paper} — ${bestBlueprint.section}).`;

  const syllabusMapping = getSyllabusMappingFromBlueprint(bestBlueprint);

  return {
    gsPaper: bestBlueprint.paper,
    upscScore,
    isUpscRelevant,
    keywords: keywordTags.length > 0 ? keywordTags : [bestBlueprint.section],
    bulletins,
    prelimsFact,
    mainsAngle: bestBlueprint.mainsHint,
    syllabusMapping,
    staticConnections: bestBlueprint.staticConnections,
    relevance: {
      prelimsLevel: toRelevanceLevel(prelimsScore),
      prelimsScore,
      prelimsFocus: bestBlueprint.prelimsFocus,
      mainsLevel: toRelevanceLevel(mainsScore),
      mainsScore,
      mainsDimensions: bestBlueprint.mainsDimensions,
    },
    sourceRefs: buildSourceReferences(link, bestBlueprint),
  };
}

/**
 * Ensures older cached articles loaded from AsyncStorage always contain
 * Pillar 1 syllabusMapping, staticConnections, relevance, and sourceRefs.
 */
export function hydrateArticle(raw: Partial<HtArticle> & Pick<HtArticle, 'id' | 'title' | 'link'>): HtArticle {
  const feedSlug: HtFeedSlug = raw.feedSlug ?? 'india-news';
  const description = raw.description ?? raw.title;
  const analyzed = analyzeArticleForUpsc(raw.title, description, feedSlug, raw.link);

  const gsPaper = raw.gsPaper ?? analyzed.gsPaper;
  const bp = getTopicBlueprint(raw.syllabusMapping?.topicKey ?? analyzed.syllabusMapping.topicKey, gsPaper);

  return {
    id: raw.id,
    title: raw.title,
    description,
    link: raw.link,
    pubDate: raw.pubDate ?? new Date().toUTCString(),
    publishedTs: raw.publishedTs ?? Date.now(),
    feedSlug,
    feedLabel: raw.feedLabel ?? 'India & Polity',
    imageUrl: raw.imageUrl,
    gsPaper,
    upscScore: raw.upscScore ?? analyzed.upscScore,
    isUpscRelevant: raw.isUpscRelevant ?? analyzed.isUpscRelevant,
    keywords: raw.keywords && raw.keywords.length > 0 ? raw.keywords : analyzed.keywords,
    bulletins: raw.bulletins && raw.bulletins.length > 0 ? raw.bulletins : analyzed.bulletins,
    prelimsFact: raw.prelimsFact ?? analyzed.prelimsFact,
    mainsAngle: raw.mainsAngle ?? analyzed.mainsAngle,
    syllabusMapping: raw.syllabusMapping ?? analyzed.syllabusMapping,
    staticConnections:
      raw.staticConnections && raw.staticConnections.length > 0
        ? raw.staticConnections
        : bp.staticConnections,
    relevance: raw.relevance ?? analyzed.relevance,
    sourceRefs:
      raw.sourceRefs && raw.sourceRefs.length > 0
        ? raw.sourceRefs
        : buildSourceReferences(raw.link, bp),
    aiEnhanced: raw.aiEnhanced,
  };
}
