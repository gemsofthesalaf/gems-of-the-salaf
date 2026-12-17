-- Old web addresses keep working after an editor renames a saying's slug.
-- Every slug a quote has had is remembered; the public site looks an unknown slug up here and redirects
-- to the current one (only for published quotes). Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.quote_slug_history (
  old_slug TEXT PRIMARY KEY,
  quote_id UUID NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.quote_slug_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.quote_slug_history FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.quote_slug_history TO service_role;

CREATE OR REPLACE FUNCTION public.remember_old_quote_slug()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.slug IS DISTINCT FROM OLD.slug THEN
    INSERT INTO public.quote_slug_history (old_slug, quote_id) VALUES (OLD.slug, NEW.id)
    ON CONFLICT (old_slug) DO UPDATE SET quote_id = EXCLUDED.quote_id, changed_at = now();
    -- A slug that is live again must not also redirect elsewhere.
    DELETE FROM public.quote_slug_history WHERE old_slug = NEW.slug;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.remember_old_quote_slug() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS quotes_remember_old_slug ON public.quotes;
CREATE TRIGGER quotes_remember_old_slug AFTER UPDATE OF slug ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.remember_old_quote_slug();

-- Public lookup: the current slug of a published quote that used to have p_slug, or NULL.
CREATE OR REPLACE FUNCTION public.resolve_old_quote_slug(p_slug TEXT)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT q.slug FROM public.quote_slug_history h JOIN public.quotes q ON q.id = h.quote_id
  WHERE h.old_slug = p_slug AND q.status = 'published' LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.resolve_old_quote_slug(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_old_quote_slug(TEXT) TO anon, authenticated, service_role;
