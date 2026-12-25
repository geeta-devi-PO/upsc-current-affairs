import type { GsPaper, HtFeedSlug } from '../types';

export interface AnalyzedArticleFields {
  gsPaper: GsPaper;
  upscScore: number;
  isUpscRelevant: boolean;
  keywords: string[];
  bulletins: string[];
  prelimsFact: string;
  mainsAngle: string;
}

const UPSC_TOPIC_RULES: {
  paper: GsPaper;
  weight: number;
  keywords: RegExp;
  label: string;
  mainsHint: string;
}[] = [
  {
    paper: 'GS-II',
    weight: 28,
    keywords:
      /\b(supreme court|high court|parliament|lok sabha|rajya sabha|constitution|bill|act|amendment|governor|election commission|cabinet|ministry|policy|scheme|yojana|niti aayog|cbi|vigilance|panchayat|lokpal|judiciary|tribunal|rights)\b/i,
    label: 'Polity & Governance',
    mainsHint: 'Evaluate constitutional provisions, institutional accountability, and cooperative federalism.',
  },
  {
    paper: 'GS-II',
    weight: 26,
    keywords:
      /\b(un|united nations|treaty|bilateral|summit|g20|brics|quad|asean|border|bsf|diplomacy|foreign|ambassador|bangladesh|china|usa|russia|pakistan|nepal|sri lanka|indo-pacific|wto|imf|world bank|trade pact)\b/i,
    label: 'International Relations',
    mainsHint: 'Analyze India’s strategic, diplomatic, and neighborhood security interests.',
  },
  {
    paper: 'GS-III',
    weight: 26,
    keywords:
      /\b(rbi|repo rate|inflation|gdp|fiscal|budget|sebi|upi|exports|imports|rupee|banking|msme|tax|gst|startup|manufacturing|pli|employment|disinvestment|fdi|bond|tariff|telecom|portability)\b/i,
    label: 'Indian Economy',
    mainsHint: 'Link macroeconomic stability, regulatory reform, and inclusive growth outcomes.',
  },
  {
    paper: 'GS-III',
    weight: 28,
    keywords:
      /\b(isro|space|satellite|ai|artificial intelligence|quantum|semiconductor|biotech|vaccine|nuclear|cyber|5g|6g|drdo|missile|defence|interoperability|genome|digital public infrastructure)\b/i,
    label: 'Science, Tech & Security',
    mainsHint: 'Assess indigenous innovation, digital governance, and national security preparedness.',
  },
  {
    paper: 'GS-III',
    weight: 28,
    keywords:
      /\b(climate|tiger reserve|biodiversity|wildlife|forest|emission|carbon|solar|renewable|pollution|aqi|monsoon|glacier|wetland|ramsar|conservation|cyclone|disaster|ndrf|flood)\b/i,
    label: 'Environment & Ecology',
    mainsHint: 'Connect ecological conservation targets with climate resilience and sustainable development.',
  },
  {
    paper: 'GS-I',
    weight: 22,
    keywords:
      /\b(heritage|unesco|archaeology|culture|history|tribe|tribal|census|urbanisation|women|literacy|social|education|nep|university|demographic|migration)\b/i,
    label: 'Society, History & Geography',
    mainsHint: 'Examine socio-cultural impacts, demographic equity, and heritage preservation.',
  },
];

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

export function analyzeArticleForUpsc(
  title: string,
  description: string,
  feedSlug: HtFeedSlug
): AnalyzedArticleFields {
  const fullText = `${title}. ${description}`.trim();

  let bestPaper: GsPaper = FEED_DEFAULT_PAPER[feedSlug];
  let bestLabel = 'Current Affairs';
  let bestMainsHint =
    'Note key constitutional, policy, and institutional stakeholders for GS Mains answer writing.';
  let score = feedSlug === 'analysis' ? 58 : 44;

  const matchedThemes: string[] = [];

  for (const rule of UPSC_TOPIC_RULES) {
    const matches = fullText.match(new RegExp(rule.keywords.source, 'gi'));
    if (matches && matches.length > 0) {
      const boost = Math.min(rule.weight + matches.length * 4, 42);
      score += boost;
      if (matchedThemes.length === 0 || boost >= 26) {
        bestPaper = rule.paper;
        bestLabel = rule.label;
        bestMainsHint = rule.mainsHint;
      }
      matchedThemes.push(rule.label);
    }
  }

  if (LOW_RELEVANCE_NOISE.test(fullText)) {
    score -= 38;
  }

  const upscScore = Math.max(5, Math.min(98, score));
  const isUpscRelevant = upscScore >= 48;

  const sentences = splitIntoCleanSentences(description);
  const entities = extractKeyEntities(fullText);
  const keywordTags = Array.from(new Set([...matchedThemes, ...entities])).slice(0, 5);

  const bulletins: string[] = [];
  bulletins.push(`Headline Brief: ${title.trim()}`);
  if (sentences.length > 0) {
    bulletins.push(`Key Context: ${sentences[0]}`);
  }
  if (sentences.length > 1) {
    bulletins.push(`Additional Detail: ${sentences[1]}`);
  }
  bulletins.push(
    `UPSC Syllabus Map: ${bestPaper} — ${bestLabel}${entities.length ? ` (${entities.slice(0, 3).join(', ')})` : ''}.`
  );
  bulletins.push(`Mains Takeaway: ${bestMainsHint}`);

  const prelimsFact =
    sentences[0] ||
    `${title.trim()} (${bestPaper} — ${bestLabel}).`;

  return {
    gsPaper: bestPaper,
    upscScore,
    isUpscRelevant,
    keywords: keywordTags.length > 0 ? keywordTags : [bestLabel],
    bulletins,
    prelimsFact,
    mainsAngle: bestMainsHint,
  };
}

