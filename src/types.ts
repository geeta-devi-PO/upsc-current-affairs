export type HtFeedSlug =
  | 'india-news'
  | 'world-news'
  | 'business'
  | 'science'
  | 'analysis'
  | 'education';

export type GsPaper = 'GS-I' | 'GS-II' | 'GS-III' | 'GS-IV' | 'Prelims';

export interface HtArticle {
  id: string;
  title: string;
  description: string;
  link: string;
  pubDate: string;
  publishedTs: number;
  feedSlug: HtFeedSlug;
  feedLabel: string;
  imageUrl?: string;
  gsPaper: GsPaper;
  upscScore: number; // 0-100 relevance score for UPSC CSE
  isUpscRelevant: boolean;
  keywords: string[];
  bulletins: string[];
  prelimsFact: string;
  mainsAngle: string;
  aiEnhanced?: boolean;
}

export interface QuizQuestion {
  id: string;
  articleId: string;
  articleTitle: string;
  articleLink: string;
  gsPaper: GsPaper;
  questionType: 'statement' | 'direct' | 'context';
  prompt: string;
  statements?: string[];
  options: string[];
  correctIndex: number;
  explanation: string;
  sourceDate: string;
}

export interface QuizAttempt {
  id: string;
  completedAt: string;
  total: number;
  correct: number;
  gsFilter: GsPaper | 'All';
}

