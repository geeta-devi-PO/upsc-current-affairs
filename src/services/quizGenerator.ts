import type {
  BookmarkedQuestion,
  DifficultyLevel,
  GsPaper,
  HtArticle,
  QuestionAttemptRecord,
  QuizQuestion,
  RevisionReminder,
  RevisionTestPreset,
} from '../types';
import { PYQ_LINKED_BANK } from '../data/pyqBank';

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
    'Constitutional review of anti-defection Tenth Schedule (GS-II)',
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

function rotateOptions(
  correct: string,
  distractors: string[],
  seed: number,
  explainCorrect: string,
  explainWrong: (opt: string) => string
): {
  options: string[];
  correctIndex: number;
  optionExplanations: string[];
} {
  const unique = [correct, ...distractors.filter((d) => d !== correct)].slice(0, 4);
  while (unique.length < 4) {
    unique.push(`None of the above (${unique.length})`);
  }
  const shift = Math.abs(seed) % unique.length;
  const options = unique.map((_, i) => unique[(i + shift) % unique.length]);
  const correctIndex = options.indexOf(correct);
  const optionExplanations = options.map((opt, idx) =>
    idx === correctIndex ? explainCorrect : explainWrong(opt)
  );
  return { options, correctIndex, optionExplanations };
}

function buildStatementQuestion(
  article: HtArticle,
  otherArticles: HtArticle[],
  idx: number,
  difficulty: DifficultyLevel = 'Moderate'
): QuizQuestion {
  const other = otherArticles[idx % Math.max(otherArticles.length, 1)];
  const stmt1 = article.prelimsFact;
  const flippedPaper = ALL_PAPERS.find((p) => p !== article.gsPaper) ?? 'GS-I';
  const makeBothCorrect = idx % 2 === 0;

  const stmt2 = makeBothCorrect
    ? `This development directly maps to ${article.gsPaper} (${article.syllabusMapping.section}) in the UPSC syllabus.`
    : other
      ? `This policy/event primarily falls under ${flippedPaper}, similar to "${other.title.slice(0, 44)}...".`
      : `This initiative is exclusively classified under ${flippedPaper}.`;

  const options = ['1 only', '2 only', 'Both 1 and 2', 'Neither 1 nor 2'];
  const correctIndex = makeBothCorrect ? 2 : 0;

  const optionExplanations = makeBothCorrect
    ? [
        `Incorrect. Statement 1 is correct, but this option ignores Statement 2, which also accurately maps the issue to ${article.gsPaper} (${article.syllabusMapping.syllabusCode}).`,
        `Incorrect. Statement 2 is correct, but Statement 1 is also verified from the current affairs brief ("${article.title}").`,
        `Correct. Statement 1 faithfully reflects the HT report, and Statement 2 rightly maps it to ${article.gsPaper} — ${article.syllabusMapping.subtopic}.`,
        `Incorrect. Both statements are factually aligned with the current affairs brief and its UPSC syllabus classification.`,
      ]
    : [
        `Correct. Statement 1 accurately captures the HT report ("${article.title}"). Statement 2 is wrong because this issue belongs to ${article.gsPaper} (${article.syllabusMapping.section}), not ${flippedPaper}.`,
        `Incorrect. Statement 2 misclassifies the topic under ${flippedPaper}; it actually maps to ${article.gsPaper}. Also, Statement 1 is correct.`,
        `Incorrect. Statement 2 is false because ${flippedPaper} is not the primary GS paper for this development.`,
        `Incorrect. Statement 1 is directly derived from the reported development and is accurate.`,
      ];

  return {
    id: `q-stmt-${article.id}-${difficulty}`,
    articleId: article.id,
    articleTitle: article.title,
    articleLink: article.link,
    gsPaper: article.gsPaper,
    topicKey: article.syllabusMapping.topicKey,
    topicLabel: article.syllabusMapping.section,
    difficulty,
    questionType: 'statement',
    prompt: 'Consider the following statements based on recent current affairs:',
    statements: [stmt1, stmt2],
    options,
    correctIndex,
    explanation: `${optionExplanations[correctIndex]} Static link: ${article.staticConnections[0]?.sourceBook ?? 'NCERT / Standard Reference'}.`,
    optionExplanations,
    staticRefs: article.staticConnections.map(
      (s) => `${s.sourceBook} — ${s.chapterOrProvision}`
    ),
    sourceRefs: article.sourceRefs,
    sourceDate: article.pubDate,
  };
}

function buildHowManyQuestion(
  article: HtArticle,
  idx: number
): QuizQuestion {
  const staticItem = article.staticConnections[0];
  const wrongPaper = ALL_PAPERS.find((p) => p !== article.gsPaper) ?? 'GS-I';
  const twoCorrect = idx % 2 === 0;

  const statements = [
    article.prelimsFact,
    staticItem
      ? `For static linkage, this topic connects closely with ${staticItem.sourceBook} (${staticItem.chapterOrProvision}).`
      : `This topic is mapped to ${article.syllabusMapping.subtopic} (${article.syllabusMapping.syllabusCode}).`,
    twoCorrect
      ? `This issue is primarily excluded from Mains GS preparation and holds zero relevance for ${article.gsPaper}.`
      : `This issue belongs exclusively to ${wrongPaper} and has no bearing on ${article.syllabusMapping.section}.`,
  ];

  const options = [
    'Only one statement is correct',
    'Only two statements are correct',
    'All three statements are correct',
    'None of the statements is correct',
  ];
  const correctIndex = 1;

  const optionExplanations = [
    `Incorrect. Both Statement 1 (current fact) and Statement 2 (static textbook link) are correct — making two correct statements, not one.`,
    `Correct. Statements 1 and 2 are accurate, while Statement 3 is intentionally false because this topic holds ${article.relevance.mainsLevel} Mains relevance under ${article.gsPaper}.`,
    `Incorrect. Statement 3 is false (${article.gsPaper} is directly relevant, and ${wrongPaper} / zero-Mains claim contradicts its ${article.relevance.mainsLevel} Mains rating).`,
    `Incorrect. Statement 1 directly reflects the HT report and Statement 2 accurately notes its core static connection.`,
  ];

  return {
    id: `q-how-${article.id}-Hard`,
    articleId: article.id,
    articleTitle: article.title,
    articleLink: article.link,
    gsPaper: article.gsPaper,
    topicKey: article.syllabusMapping.topicKey,
    topicLabel: article.syllabusMapping.section,
    difficulty: 'Hard',
    questionType: 'how-many',
    prompt: `In the context of "${article.title}" (UPSC Prelims 2023+ pattern), consider the following statements:`,
    statements,
    options,
    correctIndex,
    explanation: `Statements 1 and 2 are correct; Statement 3 is incorrect. Mains angle: ${article.mainsAngle}`,
    optionExplanations,
    staticRefs: article.staticConnections.map(
      (s) => `${s.sourceBook} — ${s.chapterOrProvision}`
    ),
    sourceRefs: article.sourceRefs,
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

  const { options, correctIndex, optionExplanations } = rotateOptions(
    article.title,
    distractors,
    idx + 1,
    `Correct. This brief directly summarizes "${article.title}" under ${article.gsPaper} (${article.syllabusMapping.section}).`,
    (opt) =>
      `Incorrect. "${opt.slice(0, 60)}${opt.length > 60 ? '...' : ''}" refers to a separate news item and does not match the facts in the quoted brief.`
  );

  return {
    id: `q-dir-${article.id}-Easy`,
    articleId: article.id,
    articleTitle: article.title,
    articleLink: article.link,
    gsPaper: article.gsPaper,
    topicKey: article.syllabusMapping.topicKey,
    topicLabel: article.syllabusMapping.section,
    difficulty: 'Easy',
    questionType: 'direct',
    prompt: `Which recent development covered by Hindustan Times (${article.feedLabel}) corresponds to the following brief?\n\n"${article.prelimsFact}"`,
    options,
    correctIndex,
    explanation: `Correct news brief: "${article.title}". Syllabus link: ${article.gsPaper} — ${article.syllabusMapping.subtopic}.`,
    optionExplanations,
    staticRefs: article.staticConnections.map(
      (s) => `${s.sourceBook} — ${s.chapterOrProvision}`
    ),
    sourceRefs: article.sourceRefs,
    sourceDate: article.pubDate,
  };
}

function buildContextQuestion(article: HtArticle, idx: number): QuizQuestion {
  const correct = `${article.gsPaper} — ${article.syllabusMapping.section}`;
  const distractors = DISTRACTOR_THEMES[article.gsPaper] ?? DISTRACTOR_THEMES.Prelims;

  const { options, correctIndex, optionExplanations } = rotateOptions(
    correct,
    distractors,
    idx + 2,
    `Correct. "${article.title}" directly connects to ${article.gsPaper} (${article.syllabusMapping.syllabusCode}: ${article.syllabusMapping.subtopic}).`,
    (opt) =>
      `Incorrect. "${opt}" covers a different GS syllabus domain that does not capture the primary constitutional/policy core of this news item.`
  );

  return {
    id: `q-ctx-${article.id}-Easy`,
    articleId: article.id,
    articleTitle: article.title,
    articleLink: article.link,
    gsPaper: article.gsPaper,
    topicKey: article.syllabusMapping.topicKey,
    topicLabel: article.syllabusMapping.section,
    difficulty: 'Easy',
    questionType: 'context',
    prompt: `From a UPSC CSE syllabus mapping standpoint, which domain best matches this news item:\n"${article.title}"?`,
    options,
    correctIndex,
    explanation: `Mapped to ${article.gsPaper} (${article.syllabusMapping.syllabusCode}) — ${article.syllabusMapping.subtopic}. ${article.mainsAngle}`,
    optionExplanations,
    staticRefs: article.staticConnections.map(
      (s) => `${s.sourceBook} — ${s.chapterOrProvision}`
    ),
    sourceRefs: article.sourceRefs,
    sourceDate: article.pubDate,
  };
}

export function buildArticleQuestionBank(articles: HtArticle[]): QuizQuestion[] {
  const sorted = [...articles]
    .filter((a) => a.isUpscRelevant)
    .sort((a, b) => b.upscScore - a.upscScore);
  const pool = sorted.length > 0 ? sorted : articles;

  const questions: QuizQuestion[] = [];
  pool.forEach((article, idx) => {
    const others = pool.filter((a) => a.id !== article.id);
    questions.push(buildDirectHeadlineQuestion(article, others, idx));
    questions.push(buildStatementQuestion(article, others, idx, 'Moderate'));
    questions.push(buildHowManyQuestion(article, idx));
    questions.push(buildContextQuestion(article, idx));
  });
  return questions;
}

export function generateUpscQuiz(
  articles: HtArticle[],
  maxQuestions = 10,
  gsFilter: GsPaper | 'All' = 'All',
  difficultyFilter: DifficultyLevel | 'Mixed' = 'Mixed',
  includePyq = true
): QuizQuestion[] {
  const filteredArticles = articles
    .filter((a) => (gsFilter === 'All' ? true : a.gsPaper === gsFilter))
    .sort((a, b) => b.upscScore - a.upscScore);

  const generated: QuizQuestion[] = [];
  filteredArticles.forEach((article, idx) => {
    const others = filteredArticles.filter((a) => a.id !== article.id);
    if (difficultyFilter === 'Easy') {
      generated.push(
        idx % 2 === 0
          ? buildDirectHeadlineQuestion(article, others, idx)
          : buildContextQuestion(article, idx)
      );
    } else if (difficultyFilter === 'Moderate') {
      generated.push(buildStatementQuestion(article, others, idx, 'Moderate'));
    } else if (difficultyFilter === 'Hard') {
      generated.push(buildHowManyQuestion(article, idx));
    } else {
      if (idx % 3 === 0) generated.push(buildStatementQuestion(article, others, idx, 'Moderate'));
      else if (idx % 3 === 1) generated.push(buildHowManyQuestion(article, idx));
      else generated.push(buildDirectHeadlineQuestion(article, others, idx));
    }
  });

  const pyqMatches = includePyq
    ? PYQ_LINKED_BANK.filter(
        (q) =>
          (gsFilter === 'All' ? true : q.gsPaper === gsFilter) &&
          (difficultyFilter === 'Mixed' ? true : q.difficulty === difficultyFilter)
      )
    : [];

  // Interleave PYQ-linked questions with daily current affairs MCQs
  const combined: QuizQuestion[] = [];
  let i = 0;
  let j = 0;
  while (combined.length < maxQuestions && (i < generated.length || j < pyqMatches.length)) {
    if (i < generated.length) combined.push(generated[i++]);
    if (combined.length < maxQuestions && j < pyqMatches.length && i % 2 === 1) {
      combined.push(pyqMatches[j++]);
    }
  }
  while (combined.length < maxQuestions && j < pyqMatches.length) {
    combined.push(pyqMatches[j++]);
  }

  return combined.slice(0, maxQuestions);
}

export function generatePyqQuiz(
  gsFilter: GsPaper | 'All' = 'All',
  difficultyFilter: DifficultyLevel | 'Mixed' = 'Mixed'
): QuizQuestion[] {
  return PYQ_LINKED_BANK.filter(
    (q) =>
      (gsFilter === 'All' ? true : q.gsPaper === gsFilter) &&
      (difficultyFilter === 'Mixed' ? true : q.difficulty === difficultyFilter)
  );
}

export function generateTopicQuiz(
  articles: HtArticle[],
  topicKey: string,
  maxQuestions = 8
): QuizQuestion[] {
  const pyq = PYQ_LINKED_BANK.filter((q) => q.topicKey === topicKey);
  const matchingArticles = articles.filter(
    (a) => a.syllabusMapping.topicKey === topicKey
  );
  const articleQs: QuizQuestion[] = [];
  matchingArticles.forEach((article, idx) => {
    const others = articles.filter((a) => a.id !== article.id);
    articleQs.push(buildStatementQuestion(article, others, idx, 'Moderate'));
    articleQs.push(buildHowManyQuestion(article, idx));
    articleQs.push(buildDirectHeadlineQuestion(article, others, idx));
  });
  return [...pyq, ...articleQs].slice(0, maxQuestions);
}

export interface RevisionTestSummary {
  questions: QuizQuestion[];
  counts: {
    mistakes: number;
    weakTopics: number;
    reminders: number;
    bookmarks: number;
  };
}

export function generateRevisionTest(params: {
  preset: RevisionTestPreset;
  maxQuestions?: number;
  articles: HtArticle[];
  questionRecords: QuestionAttemptRecord[];
  weakTopicKeys: string[];
  reminders: RevisionReminder[];
  bookmarkedQuestions: BookmarkedQuestion[];
}): RevisionTestSummary {
  const {
    preset,
    maxQuestions = 10,
    articles,
    questionRecords,
    weakTopicKeys,
    reminders,
    bookmarkedQuestions,
  } = params;

  const picked = new Map<string, QuizQuestion>();
  const counts = { mistakes: 0, weakTopics: 0, reminders: 0, bookmarks: 0 };

  const addQuestion = (
    q: QuizQuestion,
    origin: NonNullable<QuizQuestion['revisionOrigin']>
  ): boolean => {
    if (picked.size >= maxQuestions || picked.has(q.id)) return false;
    picked.set(q.id, { ...q, revisionOrigin: origin });
    if (origin === 'mistake') counts.mistakes += 1;
    if (origin === 'weak-topic') counts.weakTopics += 1;
    if (origin === 'reminder') counts.reminders += 1;
    if (origin === 'bookmark') counts.bookmarks += 1;
    return true;
  };

  // Deduplicate latest state per questionId to identify currently unresolved mistakes
  const latestByQ = new Map<string, QuestionAttemptRecord>();
  for (const rec of questionRecords) {
    if (!latestByQ.has(rec.questionId)) {
      latestByQ.set(rec.questionId, rec);
    }
  }
  const mistakeQs = Array.from(latestByQ.values())
    .filter((r) => !r.isCorrect)
    .map((r) => r.question);

  const dueReminders = reminders.filter(
    (r) => !r.completed && Date.parse(r.dueAt) <= Date.now() + 24 * 60 * 60 * 1000
  );

  const weakPool: QuizQuestion[] = [];
  for (const key of weakTopicKeys) {
    weakPool.push(...generateTopicQuiz(articles, key, 4));
  }

  const bookmarkPool = bookmarkedQuestions.map((b) => b.question);

  if (preset === 'mistakes') {
    mistakeQs.forEach((q) => addQuestion(q, 'mistake'));
  } else if (preset === 'weak') {
    weakPool.forEach((q) => addQuestion(q, 'weak-topic'));
  } else if (preset === 'bookmarked') {
    bookmarkPool.forEach((q) => addQuestion(q, 'bookmark'));
  } else {
    // Smart Mix: prioritize unresolved mistakes, due reminders, weak topics, bookmarks
    mistakeQs.slice(0, 4).forEach((q) => addQuestion(q, 'mistake'));
    dueReminders.forEach((rem) => {
      if (rem.targetType === 'question') {
        const bm = bookmarkPool.find((b) => b.id === rem.targetId);
        if (bm) addQuestion(bm, 'reminder');
      } else {
        const tQs = generateTopicQuiz(articles, rem.topicKey, 2);
        tQs.forEach((q) => addQuestion(q, 'reminder'));
      }
    });
    weakPool.slice(0, 4).forEach((q) => addQuestion(q, 'weak-topic'));
    bookmarkPool.slice(0, 3).forEach((q) => addQuestion(q, 'bookmark'));

    // Fill remaining slots with fresh high-yield PYQ + current affairs so test is always usable
    if (picked.size < maxQuestions) {
      const filler = generateUpscQuiz(articles, maxQuestions, 'All', 'Mixed', true);
      for (const q of filler) {
        if (picked.size >= maxQuestions) break;
        if (!picked.has(q.id)) {
          picked.set(q.id, { ...q, revisionOrigin: 'weak-topic' });
        }
      }
    }
  }

  return {
    questions: Array.from(picked.values()),
    counts,
  };
}
