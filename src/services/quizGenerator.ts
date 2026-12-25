import type { GsPaper, HtArticle, QuizQuestion } from '../types';

const ALL_PAPERS: GsPaper[] = ['GS-I', 'GS-II', 'GS-III', 'GS-IV', 'Prelims'];

const DISTRACTOR_THEMES: Record<GsPaper, string[]> = {
  'GS-I': [
    'Space propulsion & cryogenic launch vehicles (GS-III)',
    'Monetary policy committee repo rate adjustments (GS-III)',
    'Bilateral naval maritime corridor agreements (GS-II)',
  ],
  'GS-II': [
    'Solar photovoltaic manufacturing PLI subsidies (GS-III)',
    'Tiger reserve corridor wildlife translocation (GS-III)',
    'Harappan archaeological site excavation (GS-I)',
  ],
  'GS-III': [
    'Constitutional review of anti-defection tenth schedule (GS-II)',
    'Classical dance & intangible cultural heritage listing (GS-I)',
    'Bilateral ambassadorial visa summit protocol (GS-II)',
  ],
  'GS-IV': [
    'Gross Domestic Product quarterly deflator revision (GS-III)',
    'Border fencing & river treaty arbitration (GS-II)',
    'Indus Valley pottery motif analysis (GS-I)',
  ],
  Prelims: [
    'Antarctic treaty permafrost core drilling',
    'Constitutional assembly drafting committee minutes',
    'Monetary tightening & reverse repo auctions',
  ],
};

function rotateOptions(correct: string, distractors: string[], seed: number): {
  options: string[];
  correctIndex: number;
} {
  const unique = [correct, ...distractors.filter((d) => d !== correct)].slice(0, 4);
  while (unique.length < 4) {
    unique.push(`None of the above (${unique.length})`);
  }
  const shift = seed % unique.length;
  const options = unique.map((_, i) => unique[(i + shift) % unique.length]);
  const correctIndex = options.indexOf(correct);
  return { options, correctIndex };
}

function buildStatementQuestion(
  article: HtArticle,
  otherArticles: HtArticle[],
  idx: number
): QuizQuestion {
  const other = otherArticles[idx % Math.max(otherArticles.length, 1)];
  const stmt1 = article.prelimsFact;
  const flippedPaper = ALL_PAPERS.find((p) => p !== article.gsPaper) ?? 'GS-I';
  const makeBothCorrect = idx % 2 === 0;

  const stmt2 = makeBothCorrect
    ? `This development directly maps to ${article.gsPaper} under UPSC current affairs (${article.feedLabel}).`
    : other
      ? `This policy/event was officially classified under ${flippedPaper} alongside "${other.title.slice(0, 48)}...".`
      : `This initiative is exclusively classified under ${flippedPaper}.`;

  const options = [
    '1 only',
    '2 only',
    'Both 1 and 2',
    'Neither 1 nor 2',
  ];
  const correctIndex = makeBothCorrect ? 2 : 0;

  return {
    id: `q-stmt-${article.id}-${idx}`,
    articleId: article.id,
    articleTitle: article.title,
    articleLink: article.link,
    gsPaper: article.gsPaper,
    questionType: 'statement',
    prompt: 'Consider the following statements based on recent Hindustan Times current affairs:',
    statements: [stmt1, stmt2],
    options,
    correctIndex,
    explanation: `Statement 1 summarizes the Hindustan Times report ("${article.title}"). ${
      makeBothCorrect
        ? `Statement 2 is also accurate because the issue falls under ${article.gsPaper}.`
        : `Statement 2 is incorrect because this development primarily relates to ${article.gsPaper}, not ${flippedPaper}.`
    } Mains takeaway: ${article.mainsAngle}`,
    sourceDate: article.pubDate,
  };
}

function buildDirectHeadlineQuestion(
  article: HtArticle,
  otherArticles: HtArticle[],
  idx: number
): QuizQuestion {
  const distractors: string[] = [];
  for (const candidate of otherArticles) {
    if (candidate.id !== article.id && candidate.title !== article.title) {
      distractors.push(candidate.title);
    }
    if (distractors.length >= 3) break;
  }
  const fallbackDistractors = [
    'RBI announces unscheduled sovereign green bond buyback window',
    'ISRO reschedules Aditya-L1 halo orbit correction burn',
    'Supreme Court refers Seventh Schedule forest entry to 9-judge bench',
  ];
  while (distractors.length < 3) {
    distractors.push(fallbackDistractors[distractors.length]);
  }

  const { options, correctIndex } = rotateOptions(article.title, distractors, idx + 1);

  return {
    id: `q-dir-${article.id}-${idx}`,
    articleId: article.id,
    articleTitle: article.title,
    articleLink: article.link,
    gsPaper: article.gsPaper,
    questionType: 'direct',
    prompt: `Which recent development covered by Hindustan Times (${article.feedLabel}) corresponds to the following brief?\n\n"${article.prelimsFact}"`,
    options,
    correctIndex,
    explanation: `Correct news brief: "${article.title}". Syllabus link: ${article.gsPaper}. Keywords: ${article.keywords.join(', ')}.`,
    sourceDate: article.pubDate,
  };
}

function buildContextQuestion(article: HtArticle, idx: number): QuizQuestion {
  const correct = `${article.gsPaper} — ${article.keywords[0] ?? article.feedLabel}`;
  const distractors = DISTRACTOR_THEMES[article.gsPaper] ?? DISTRACTOR_THEMES.Prelims;
  const { options, correctIndex } = rotateOptions(correct, distractors, idx + 2);

  return {
    id: `q-ctx-${article.id}-${idx}`,
    articleId: article.id,
    articleTitle: article.title,
    articleLink: article.link,
    gsPaper: article.gsPaper,
    questionType: 'context',
    prompt: `From a UPSC CSE preparation standpoint, which syllabus domain best matches the news headline:\n"${article.title}"?`,
    options,
    correctIndex,
    explanation: `This article maps to ${article.gsPaper} (${article.keywords.join(', ')}). ${article.mainsAngle}`,
    sourceDate: article.pubDate,
  };
}

export function generateUpscQuiz(
  articles: HtArticle[],
  maxQuestions = 10,
  gsFilter: GsPaper | 'All' = 'All'
): QuizQuestion[] {
  const filtered = articles
    .filter((a) => (gsFilter === 'All' ? true : a.gsPaper === gsFilter))
    .sort((a, b) => b.upscScore - a.upscScore);

  const pool = filtered.slice(0, Math.min(maxQuestions, filtered.length));
  if (pool.length === 0) return [];

  return pool.map((article, idx) => {
    const others = pool.filter((a) => a.id !== article.id);
    if (idx % 3 === 0) return buildStatementQuestion(article, others, idx);
    if (idx % 3 === 1) return buildDirectHeadlineQuestion(article, others, idx);
    return buildContextQuestion(article, idx);
  });
}

