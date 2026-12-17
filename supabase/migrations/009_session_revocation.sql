-- Signing out ends the session everywhere: sessions issued before this time are refused.
-- (Login sessions are signed cookies; without this, a copied cookie kept working after sign-out until it expired.)
-- Safe to run more than once.
ALTER TABLE public.admins ADD COLUMN IF NOT EXISTS sessions_valid_after TIMESTAMPTZ;
