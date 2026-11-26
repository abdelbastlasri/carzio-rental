-- Run once in the Supabase SQL Editor (Project → SQL Editor → New query).
-- Adds the Google Ads / UTM attribution columns used by the booking form.
-- Safe to re-run: every column uses IF NOT EXISTS and no row is modified.

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS gclid                  TEXT,
  ADD COLUMN IF NOT EXISTS utm_source             TEXT,
  ADD COLUMN IF NOT EXISTS utm_medium             TEXT,
  ADD COLUMN IF NOT EXISTS utm_campaign           TEXT,
  ADD COLUMN IF NOT EXISTS utm_content            TEXT,
  ADD COLUMN IF NOT EXISTS utm_term               TEXT,
  ADD COLUMN IF NOT EXISTS landing_page           TEXT,
  ADD COLUMN IF NOT EXISTS attribution_captured_at TIMESTAMPTZ;

-- Optional supporting columns the API can send. The API already tolerates a
-- partial migration, but defining them makes the schema reproducible.
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS transport_fee         NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_method        TEXT,
  ADD COLUMN IF NOT EXISTS confirmation_method   TEXT,
  ADD COLUMN IF NOT EXISTS no_deposit_agreed     BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS customer_age          INTEGER;

-- Helpful for reporting by campaign / click id.
CREATE INDEX IF NOT EXISTS bookings_gclid_idx ON public.bookings (gclid);
CREATE INDEX IF NOT EXISTS bookings_submitted_at_idx ON public.bookings (submitted_at);
