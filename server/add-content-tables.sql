-- Run once in the Supabase SQL Editor (Project → SQL Editor → New query).
-- Creates the content tables used by the admin (Cars / News / Blog).
--
-- Security model:
--   * RLS is enabled on both tables.
--   * No public policies are created.
--   * Only the server-side service_role key can read or write.
--   * The public site reads content at build time through the server/build
--     script, never from the browser with the anon key.
--
-- Safe to re-run: every table/index uses IF NOT EXISTS.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ===== CARS =====
-- Rows in this table override the static seed in src/data/fleet.ts. A row can
-- also add a new car or tombstone an existing one (deleted = true).
CREATE TABLE IF NOT EXISTS public.cars (
  id               TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  type             TEXT NOT NULL DEFAULT 'Economy',
  price_per_day    NUMERIC NOT NULL DEFAULT 0,
  image            TEXT,
  seats            INTEGER NOT NULL DEFAULT 5,
  doors            INTEGER NOT NULL DEFAULT 5,
  suitcases        INTEGER NOT NULL DEFAULT 3,
  transmission     TEXT NOT NULL DEFAULT 'Manual',
  ac               BOOLEAN NOT NULL DEFAULT TRUE,
  gps              BOOLEAN NOT NULL DEFAULT FALSE,
  touchscreen      BOOLEAN NOT NULL DEFAULT FALSE,
  insurance_band   TEXT NOT NULL DEFAULT 'low',
  km               TEXT NOT NULL DEFAULT 'Unlimited',
  model            TEXT NOT NULL DEFAULT '',
  description      TEXT NOT NULL DEFAULT '',
  extras           JSONB NOT NULL DEFAULT '[]'::jsonb,
  visible          BOOLEAN NOT NULL DEFAULT TRUE,
  show_on_home     BOOLEAN NOT NULL DEFAULT FALSE,
  deleted          BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order       INTEGER NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS cars_visible_idx
  ON public.cars (visible, deleted, sort_order);

ALTER TABLE public.cars ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cars TO service_role;

-- ===== NEWS + BLOG POSTS =====
-- One row per language variant. `source_id` is set only when the row edits a
-- post that already exists in the static Markdown content. New posts have
-- source_id = NULL. Delete is soft (deleted = true) so it can be restored.
CREATE TABLE IF NOT EXISTS public.content_posts (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id        TEXT UNIQUE,
  original_slug    TEXT,
  kind             TEXT NOT NULL CHECK (kind IN ('blog', 'news')),
  lang             TEXT NOT NULL CHECK (lang IN ('fr', 'en', 'de', 'es', 'pl', 'nl')),
  slug             TEXT NOT NULL,
  category         TEXT NOT NULL DEFAULT '',
  title            TEXT NOT NULL DEFAULT '',
  description      TEXT NOT NULL DEFAULT '',
  post_date        DATE NOT NULL DEFAULT CURRENT_DATE,
  updated_date     DATE,
  image            TEXT,
  image_alt        TEXT NOT NULL DEFAULT '',
  reading_time     INTEGER NOT NULL DEFAULT 5,
  featured         BOOLEAN NOT NULL DEFAULT FALSE,
  published        BOOLEAN NOT NULL DEFAULT TRUE,
  deleted          BOOLEAN NOT NULL DEFAULT FALSE,
  body             TEXT NOT NULL DEFAULT '',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS content_posts_kind_lang_idx
  ON public.content_posts (kind, lang, published, deleted);
CREATE INDEX IF NOT EXISTS content_posts_slug_idx
  ON public.content_posts (kind, lang, slug);
CREATE INDEX IF NOT EXISTS content_posts_updated_idx
  ON public.content_posts (updated_at DESC);

ALTER TABLE public.content_posts ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.content_posts TO service_role;
