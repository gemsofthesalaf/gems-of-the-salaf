-- Login throttling that an attacker cannot turn into an admin lockout.
-- Before: one global bucket (300 / 15 min, shared by everyone) and a per-email bucket (10 / 15 min) that
-- also counted successful logins, so anyone could keep the admin out by spamming the login form.
-- Now: attempts are limited per (IP + email), per IP, and loosely per email across all IPs; a successful
-- login clears that IP's counters. Keys are SHA-256 hashes computed by the app; no raw IPs or emails are stored.
-- Safe to run more than once.

CREATE OR REPLACE FUNCTION public.bump_login_bucket(p_key TEXT, p_limit INTEGER)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_count INTEGER;
BEGIN
  INSERT INTO public.login_attempts AS a VALUES (p_key, now(), 1)
  ON CONFLICT (key) DO UPDATE SET
    attempts = CASE WHEN a.window_started_at < now() - interval '15 minutes' THEN 1 ELSE least(a.attempts + 1, p_limit + 1) END,
    window_started_at = CASE WHEN a.window_started_at < now() - interval '15 minutes' THEN now() ELSE a.window_started_at END
  RETURNING attempts INTO v_count;
  RETURN v_count <= p_limit;
END;
$$;

CREATE OR REPLACE FUNCTION public.consume_login_attempt_v2(p_email_key TEXT, p_ip_key TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_pair BOOLEAN; v_ip BOOLEAN; v_email BOOLEAN;
BEGIN
  IF p_email_key IS NULL OR p_email_key !~ '^[a-f0-9]{64}$' OR p_ip_key IS NULL OR p_ip_key !~ '^[a-f0-9]{64}$' THEN RETURN false; END IF;
  DELETE FROM public.login_attempts WHERE window_started_at < now() - interval '1 day';
  v_pair  := public.bump_login_bucket('pair:' || md5(p_ip_key || p_email_key), 10);  -- one person guessing one account
  v_ip    := public.bump_login_bucket('ip:' || p_ip_key, 60);                        -- one address spraying many emails
  v_email := public.bump_login_bucket('email:' || p_email_key, 200);                 -- distributed guessing of one account
  RETURN v_pair AND v_ip AND v_email;
END;
$$;

CREATE OR REPLACE FUNCTION public.clear_login_attempts(p_email_key TEXT, p_ip_key TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  DELETE FROM public.login_attempts WHERE key IN ('pair:' || md5(p_ip_key || p_email_key), 'ip:' || p_ip_key);
END;
$$;

REVOKE ALL ON FUNCTION public.bump_login_bucket(TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.consume_login_attempt_v2(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.clear_login_attempts(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bump_login_bucket(TEXT, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_login_attempt_v2(TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.clear_login_attempts(TEXT, TEXT) TO service_role;
