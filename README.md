# UPSC Prep Studio — 3-Pillar Preparation App (React Native + Web)

Universal Expo (Android, iOS & Web) app structured around three interconnected pillars for UPSC CSE preparation, backed by live Hindustan Times RSS ingestion and optional Gemini AI enrichment.

## The Three Pillars

### Pillar 1: Understand (`src/screens/UnderstandScreen.tsx`, `src/components/ArticleModal.tsx`)
- **Daily current affairs**: Live Hindustan Times RSS across India/Polity, World/IR, Economy, Sci-Tech/Environment, Editorial/Analysis, and Education (with curated starter fallback).
- **UPSC syllabus mapping**: Automatic GS paper & micro-topic code classification (`GS1-S1`, `GS2-P1`, `GS2-G2`, `GS2-IR1`, `GS3-E1`, `GS3-ST1`, `GS3-EN1`, `GS4-ET1`) plus an interactive Syllabus Map view.
- **Static subject connections**: Links every report to standard NCERTs, M. Laxmikanth, Economic Survey, Shankar IAS, Constitutional Articles, Acts, and committees.
- **Prelims & Mains relevance**: Separate Prelims and Mains High/Medium/Low badges, numeric scores, high-yield Prelims facts, and structured Mains answer dimensions.
- **Reliable original source references**: Original Hindustan Times article link plus matched authoritative primary references (`PIB`, `PRS India`, `Supreme Court`, `RBI`, `MEA`, `MoEFCC`, `NTCA`, `ISRO`, `India Code`).

### Pillar 2: Practice (`src/screens/PracticeScreen.tsx`, `src/screens/MainsPracticePanel.tsx`)
- **Daily MCQs**: Generated from live/cached current affairs with GS paper filters, question count selector, optional exam pacing timer, and PYQ blend toggle.
- **PYQ-linked questions**: Curated UPSC Prelims trend bank (`src/data/pyqBank.ts`) linked transparently to recurring themes, current stories, and static sources.
- **Difficulty levels**: `Easy`, `Moderate`, and `Hard` (including the 2023+ *"How many of the statements given above are correct?"* pattern).
- **Explanations for every option**: Individual rationale for options A, B, C, and D in instant-check mode and post-quiz review.
- **Mains answer-writing practice**: Timed 10-mark (150w) and 15-mark (250w) prompts with live word counter, auto-saved drafts, model answer blueprint, 5-point self-evaluation rubric, and optional AI mentor feedback.

### Pillar 3: Improve (`src/screens/ImproveScreen.tsx`, `src/services/analytics.ts`)
- **Personal performance dashboard**: Accuracy, daily goal progress, study streak, Mains score summary, GS Paper breakdown chart, Difficulty breakdown chart, and activity log.
- **Weak-topic identification**: Classifies topics into `Needs Focus`, `Developing`, and `Strong` from per-question attempt records, with static revision advice and one-tap drill launch.
- **Revision reminders**: Spaced-repetition queue (1 → 3 → 7 → 14 → 30 days) auto-fed by wrong answers, bookmarks, and custom reminders.
- **Bookmarked questions**: Saved MCQs with personal revision notes, expandable all-option explanations, saved articles toggle, and direct practice launcher.
- **Automatically generated revision tests**: One-click `Smart Mix`, `Mistakes Retest`, `Weak Topics Drill`, and `Bookmarked Only` test generation.

## Running Locally

1. Start the local Hindustan Times RSS & optional Gemini proxy (for browser CORS on Web):
```bash
npm run api
```
Optional AI enrichment (Deep Briefs + Mains answer feedback):
```bash
GEMINI_API_KEY=your_key npm run api
```

2. In a second terminal, launch the app:
```bash
npm run web      # Website in browser (http://localhost:8081)
npm run android  # Android emulator / device
npm run ios      # iOS simulator / device
```

## Deploying Website to Vercel
Deploy this repository directly to Vercel — `vercel.json` builds with `npx expo export --platform web` and wires `/api/news`, `/api/digest`, and `/api/leaderboard` serverless functions automatically.

### Supabase Setup (Shared with POS Billing)
- Guest users can take the Daily Quiz and view their own score & option explanations **without logging in**.
- To view live **Global Rank** and the real peer leaderboard, users create an account with **`@gmail.com`** (or Google OAuth when enabled in Supabase) and choose a unique **public username** (email addresses are never exposed).
- Run `supabase/migrations/20261226003000_upsc_leaderboard_schema.sql` once in your Supabase SQL Editor (`upsc_profiles`, `upsc_daily_scores`, strict RLS, Realtime, and a guard so UPSC signups do not trigger POS shop creation).

### Environment Variables
- `EXPO_PUBLIC_SUPABASE_URL` & `EXPO_PUBLIC_SUPABASE_ANON_KEY` (configured locally in `.env`; add both in Vercel Environment Variables before deploying).
- `GEMINI_API_KEY` (optional): unlocks AI Deep Briefs & Mains answer feedback in `/api/digest`.
