-- Permanent citation numbers for quotes (shown as GS-0001, GS-0002, ...).
-- Existing quotes are numbered in the order they were created; every new quote
-- gets the next number automatically. A number never changes and is never reused,
-- even if the quote is archived or deleted. Safe to run more than once.

CREATE SEQUENCE IF NOT EXISTS public.quote_ref_seq;

ALTER TABLE public.quotes ADD COLUMN IF NOT EXISTS ref_no INTEGER;

-- Number any quotes that do not have one yet, oldest first, after the highest existing number.
WITH base AS (
  SELECT coalesce(max(ref_no), 0) AS start FROM public.quotes
), ordered AS (
  SELECT q.id, row_number() OVER (ORDER BY q.created_at, q.id) AS n
  FROM public.quotes q
  WHERE q.ref_no IS NULL
)
UPDATE public.quotes q
SET ref_no = base.start + ordered.n
FROM ordered, base
WHERE q.id = ordered.id;

-- Continue the sequence after the highest number in use.
SELECT setval(
  'public.quote_ref_seq',
  greatest(coalesce((SELECT max(ref_no) FROM public.quotes), 0), 1),
  (SELECT max(ref_no) IS NOT NULL FROM public.quotes)
);

ALTER TABLE public.quotes ALTER COLUMN ref_no SET DEFAULT nextval('public.quote_ref_seq');
ALTER SEQUENCE public.quote_ref_seq OWNED BY public.quotes.ref_no;
ALTER TABLE public.quotes ALTER COLUMN ref_no SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'quotes_ref_no_unique') THEN
    ALTER TABLE public.quotes ADD CONSTRAINT quotes_ref_no_unique UNIQUE (ref_no);
  END IF;
END $$;

-- Numbers are permanent: any attempt to change one keeps the original.
CREATE OR REPLACE FUNCTION public.keep_quote_ref_no()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.ref_no := OLD.ref_no;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS quotes_keep_ref_no ON public.quotes;
CREATE TRIGGER quotes_keep_ref_no
  BEFORE UPDATE OF ref_no ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.keep_quote_ref_no();

-- Public readers may see the number (published-row rules still apply); editors can insert.
GRANT SELECT (ref_no) ON public.quotes TO anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.quote_ref_seq TO authenticated, service_role;
