# UPSC Current Affairs Studio (React Native + Web)

Universal Expo (Android, iOS & Web) app that collects live Hindustan Times news across UPSC-relevant sections, generates GS-mapped summary bulletin points, and builds Prelims-style practice quizzes.

## Key Features
- **Hindustan Times Collector (`src/services/htNews.ts`)**: Aggregates India, World/IR, Economy, Sci-Tech/Environment, Editorial/Analysis, and Education RSS feeds, scores stories by UPSC syllabus relevance, and maps them to `GS-I`, `GS-II`, `GS-III`, `GS-IV`, or `Prelims`.
- **UPSC Bulletin Generator (`src/services/upscAnalyzer.ts`)**: Builds 4–5 structured summary bullets, Prelims facts, and Mains answer perspectives out-of-the-box, with optional Gemini AI deep briefs via `/api/digest` when `GEMINI_API_KEY` is configured.
- **UPSC Prelims Quiz (`src/screens/QuizScreen.tsx`, `src/services/quizGenerator.ts`)**: Generates statement-based (`Consider the following statements...`), direct factual, and syllabus-context MCQs with instant explanations and persisted quiz attempt tracking.
- **Bookmarks & Export (`src/screens/BulletinScreen.tsx`, `src/screens/SavedScreen.tsx`)**: Save notes offline with AsyncStorage and copy/share daily Markdown revision bulletins.

## Running Locally

1. Start the local Hindustan Times RSS & optional Gemini proxy (handles browser CORS on Web):
```bash
npm run api
```
Optional AI enrichment:
```bash
GEMINI_API_KEY=your_key npm run api
```

2. In a second terminal, launch the Web or Mobile app:
```bash
npm run web      # Website in browser (http://localhost:8081)
npm run android  # Android emulator / device
npm run ios      # iOS simulator / device
```

## Deploying Website to Vercel
Deploy this repository directly to Vercel — `vercel.json` builds with `npx expo export --platform web` and wires `/api/news` and `/api/digest` serverless functions automatically (set `GEMINI_API_KEY` in Vercel Environment Variables if desired).

