-- =====================================================================
-- UPSC Prep Studio — Real Global Leaderboard & Aspirant Profiles Schema
-- Safe to run on the shared POS Billing Supabase project:
--   * Uses dedicated `upsc_` table & function prefixes (zero conflict)
--   * Never exposes user Gmail addresses to other users
--   * Enforces strict Row Level Security (RLS)
--   * Adds a guard so UPSC signups do NOT auto-create POS shops
-- =====================================================================

-- 1. Aspirant profiles (username shown on leaderboard; email stays private in auth.users)
CREATE TABLE IF NOT EXISTS public.upsc_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL,
  state text NOT NULL DEFAULT 'India',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT upsc_profiles_username_format CHECK (username ~ '^[A-Za-z0-9_]{3,20}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS upsc_profiles_username_lower_uidx
  ON public.upsc_profiles (lower(username));

ALTER TABLE public.upsc_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "upsc_profiles_select_own" ON public.upsc_profiles;
CREATE POLICY "upsc_profiles_select_own"
  ON public.upsc_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "upsc_profiles_insert_own" ON public.upsc_profiles;
CREATE POLICY "upsc_profiles_insert_own"
  ON public.upsc_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "upsc_profiles_update_own" ON public.upsc_profiles;
CREATE POLICY "upsc_profiles_update_own"
  ON public.upsc_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 2. Real daily quiz scores (one ranked submission per user per day)
CREATE TABLE IF NOT EXISTS public.upsc_daily_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL,
  state text NOT NULL DEFAULT 'India',
  quiz_date date NOT NULL,
  score integer NOT NULL CHECK (score >= 0),
  total integer NOT NULL CHECK (total >= 1 AND total <= 50),
  accuracy integer NOT NULL CHECK (accuracy >= 0 AND accuracy <= 100),
  duration_sec integer NOT NULL CHECK (duration_sec >= 1 AND duration_sec <= 7200),
  streak integer NOT NULL DEFAULT 1 CHECK (streak >= 1),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT upsc_daily_scores_score_le_total CHECK (score <= total),
  CONSTRAINT upsc_daily_scores_unique_user_date UNIQUE (user_id, quiz_date)
);

CREATE INDEX IF NOT EXISTS upsc_daily_scores_date_idx
  ON public.upsc_daily_scores (quiz_date, accuracy DESC, score DESC, duration_sec ASC);

ALTER TABLE public.upsc_daily_scores ENABLE ROW LEVEL SECURITY;

-- Only signed-in users can read the global leaderboard (never anonymous)
DROP POLICY IF EXISTS "upsc_daily_scores_select_authenticated" ON public.upsc_daily_scores;
CREATE POLICY "upsc_daily_scores_select_authenticated"
  ON public.upsc_daily_scores
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "upsc_daily_scores_insert_own" ON public.upsc_daily_scores;
CREATE POLICY "upsc_daily_scores_insert_own"
  ON public.upsc_daily_scores
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "upsc_daily_scores_update_own" ON public.upsc_daily_scores;
CREATE POLICY "upsc_daily_scores_update_own"
  ON public.upsc_daily_scores
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 3. Enable Supabase Realtime for live leaderboard updates (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'upsc_daily_scores'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.upsc_daily_scores;
  END IF;
END $$;

-- 4. Guard existing POS billing signup trigger so UPSC signups do NOT create POS shops
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'create_shop_for_new_user'
  ) THEN
    CREATE OR REPLACE FUNCTION public.create_shop_for_new_user()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $fn$
    DECLARE
      shop_name text;
      shop_phone text;
      shop_address text;
    BEGIN
      -- Skip auto-creating POS shops for UPSC Prep Studio accounts
      IF COALESCE(NEW.raw_user_meta_data->>'app', '') = 'upsc_prep_studio' THEN
        RETURN NEW;
      END IF;

      IF NOT EXISTS (SELECT 1 FROM public.shops WHERE owner_id = NEW.id) THEN
        shop_name := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'shop_name'), ''), 'My Shop');
        shop_phone := NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), '');
        shop_address := NULLIF(TRIM(NEW.raw_user_meta_data->>'address'), '');

        INSERT INTO public.shops (owner_id, name, phone, address, currency_code, currency_symbol, tax_rate)
        VALUES (NEW.id, shop_name, shop_phone, shop_address, 'INR', '₹', 5);
      END IF;
      RETURN NEW;
    EXCEPTION
      WHEN OTHERS THEN
        RAISE WARNING 'create_shop_for_new_user failed for user %: %', NEW.id, SQLERRM;
        RETURN NEW;
    END;
    $fn$;
  END IF;
END $$;

