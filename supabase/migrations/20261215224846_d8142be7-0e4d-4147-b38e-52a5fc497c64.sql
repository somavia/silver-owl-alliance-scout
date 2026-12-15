CREATE TYPE public.invitation_status AS ENUM ('pending', 'accepted', 'expired', 'cancelled', 'failed');

-- Invitations ---------------------------------------------------------------
CREATE TABLE public.scout_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  display_name text NOT NULL,
  status public.invitation_status NOT NULL DEFAULT 'pending',
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  invited_by uuid DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
  accepted_profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  accepted_at timestamptz,
  cancelled_at timestamptz,
  last_sent_at timestamptz,
  send_count integer NOT NULL DEFAULT 0 CHECK (send_count >= 0),
  last_send_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT scout_invitations_email_format CHECK (
    email = lower(btrim(email))
    AND char_length(email) <= 254
    AND email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  CONSTRAINT scout_invitations_display_name_length CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 120),
  CONSTRAINT scout_invitations_accepted_stamp CHECK ((status = 'accepted') = (accepted_at IS NOT NULL))
);

-- One open invitation per email; cancelled, expired and accepted ones never block a new one.
CREATE UNIQUE INDEX scout_invitations_open_email_key
  ON public.scout_invitations (lower(email))
  WHERE status IN ('pending', 'failed');
CREATE INDEX scout_invitations_status_idx ON public.scout_invitations (status);
CREATE INDEX scout_invitations_invited_by_idx ON public.scout_invitations (invited_by);
CREATE INDEX scout_invitations_accepted_profile_idx ON public.scout_invitations (accepted_profile_id);

REVOKE ALL ON public.scout_invitations FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON public.scout_invitations TO authenticated;
GRANT ALL ON public.scout_invitations TO service_role;

ALTER TABLE public.scout_invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY scout_invitations_coach_manage ON public.scout_invitations
  FOR ALL TO authenticated
  USING ((SELECT private.has_role((SELECT auth.uid()), 'coach'::public.app_role)))
  WITH CHECK ((SELECT private.has_role((SELECT auth.uid()), 'coach'::public.app_role)));

-- Teams an invitation grants -------------------------------------------------
CREATE TABLE public.scout_invitation_teams (
  invitation_id uuid NOT NULL REFERENCES public.scout_invitations(id) ON DELETE CASCADE,
  silver_owl_team_id uuid NOT NULL REFERENCES public.silver_owl_teams(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (invitation_id, silver_owl_team_id)
);
CREATE INDEX scout_invitation_teams_team_idx ON public.scout_invitation_teams (silver_owl_team_id);

REVOKE ALL ON public.scout_invitation_teams FROM PUBLIC, anon;
GRANT SELECT, INSERT, DELETE ON public.scout_invitation_teams TO authenticated;
GRANT ALL ON public.scout_invitation_teams TO service_role;

ALTER TABLE public.scout_invitation_teams ENABLE ROW LEVEL SECURITY;

CREATE POLICY scout_invitation_teams_coach_manage ON public.scout_invitation_teams
  FOR ALL TO authenticated
  USING ((SELECT private.has_role((SELECT auth.uid()), 'coach'::public.app_role)))
  WITH CHECK ((SELECT private.has_role((SELECT auth.uid()), 'coach'::public.app_role)));

-- Keeps every invitation row honest, whoever writes it ------------------------
CREATE FUNCTION public.scout_invitations_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $$
DECLARE
  _claiming boolean := coalesce(current_setting('owls_nest.claiming_invitation', true), '') = 'on';
BEGIN
  NEW.email := lower(btrim(NEW.email));
  NEW.display_name := btrim(NEW.display_name);

  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'pending' THEN
      RAISE EXCEPTION 'A new invitation starts as pending.' USING ERRCODE = '23514';
    END IF;
    NEW.accepted_at := NULL;
    NEW.accepted_profile_id := NULL;
    NEW.cancelled_at := NULL;
    NEW.expires_at := now() + interval '30 days';
    RETURN NEW;
  END IF;

  IF NEW.email IS DISTINCT FROM OLD.email THEN
    RAISE EXCEPTION 'The email on an invitation cannot be changed. Cancel it and add the student again.'
      USING ERRCODE = '23514';
  END IF;

  IF OLD.status = 'accepted' THEN
    IF NEW.status <> 'accepted'
       OR NEW.accepted_at IS DISTINCT FROM OLD.accepted_at
       OR (NEW.accepted_profile_id IS NOT NULL
           AND NEW.accepted_profile_id IS DISTINCT FROM OLD.accepted_profile_id) THEN
      RAISE EXCEPTION 'An accepted invitation cannot be changed.' USING ERRCODE = '23514';
    END IF;
  ELSIF NEW.status = 'accepted' THEN
    IF NOT _claiming THEN
      RAISE EXCEPTION 'Only a verified sign-up can accept an invitation.' USING ERRCODE = '42501';
    END IF;
  ELSE
    NEW.accepted_at := NULL;
    NEW.accepted_profile_id := NULL;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'pending' THEN
      NEW.expires_at := now() + interval '30 days';
      NEW.cancelled_at := NULL;
    ELSIF NEW.status = 'cancelled' THEN
      NEW.cancelled_at := now();
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.scout_invitations_guard() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER scout_invitations_guard
  BEFORE INSERT OR UPDATE ON public.scout_invitations
  FOR EACH ROW EXECUTE FUNCTION public.scout_invitations_guard();

-- The only place an invitation is accepted ------------------------------------
-- Refuses unless the account's email is confirmed and it is a scout account.
CREATE FUNCTION private.claim_scout_invitations(_profile_id uuid, _email text, _confirmed_at timestamptz)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  _inv record;
  _claimed integer := 0;
BEGIN
  IF _profile_id IS NULL OR _confirmed_at IS NULL OR btrim(coalesce(_email, '')) = '' THEN
    RETURN 0;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _profile_id)
     OR NOT EXISTS (
       SELECT 1 FROM public.user_roles r
       WHERE r.user_id = _profile_id AND r.role = 'scout'::public.app_role
     ) THEN
    RETURN 0;
  END IF;

  PERFORM set_config('owls_nest.claiming_invitation', 'on', true);

  FOR _inv IN
    SELECT i.id, i.display_name, i.expires_at
    FROM public.scout_invitations i
    WHERE lower(i.email) = lower(btrim(_email))
      AND i.status IN ('pending', 'failed')
    FOR UPDATE
  LOOP
    IF _inv.expires_at <= now() THEN
      UPDATE public.scout_invitations SET status = 'expired' WHERE id = _inv.id;
      CONTINUE;
    END IF;

    INSERT INTO public.team_memberships (profile_id, silver_owl_team_id, status)
    SELECT _profile_id, t.silver_owl_team_id, 'active'::public.membership_status
    FROM public.scout_invitation_teams t
    WHERE t.invitation_id = _inv.id
    ON CONFLICT (profile_id, silver_owl_team_id) DO UPDATE SET status = 'active';

    UPDATE public.profiles
    SET display_name = _inv.display_name
    WHERE id = _profile_id AND btrim(display_name) = '';

    UPDATE public.scout_invitations
    SET status = 'accepted', accepted_at = now(), accepted_profile_id = _profile_id
    WHERE id = _inv.id;

    _claimed := _claimed + 1;
  END LOOP;

  PERFORM set_config('owls_nest.claiming_invitation', 'off', true);
  RETURN _claimed;
END;
$$;

REVOKE ALL ON FUNCTION private.claim_scout_invitations(uuid, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.claim_scout_invitations(uuid, text, timestamptz) TO service_role;

-- Runs when an account's email becomes confirmed. Never blocks sign-up or confirmation.
CREATE FUNCTION public.claim_scout_invitations_on_auth()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  BEGIN
    PERFORM private.claim_scout_invitations(NEW.id, NEW.email::text, NEW.email_confirmed_at);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Owls Nest: invitation claim failed for %: %', NEW.id, SQLERRM;
  END;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_scout_invitations_on_auth() FROM PUBLIC, anon, authenticated;

-- Named to sort after owls_nest_create_scout_profile, so the profile and role exist first.
CREATE TRIGGER owls_nest_scout_invitation_claim_insert
  AFTER INSERT ON auth.users
  FOR EACH ROW
  WHEN (NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.claim_scout_invitations_on_auth();

CREATE TRIGGER owls_nest_scout_invitation_claim_update
  AFTER UPDATE ON auth.users
  FOR EACH ROW
  WHEN (
    NEW.email_confirmed_at IS NOT NULL
    AND (OLD.email_confirmed_at IS NULL OR lower(OLD.email::text) IS DISTINCT FROM lower(NEW.email::text))
  )
  EXECUTE FUNCTION public.claim_scout_invitations_on_auth();

-- Safety net: the signed-in scout retries their own claim. Still requires a confirmed email.
CREATE FUNCTION private.claim_my_scout_invitations()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  _claimed integer;
BEGIN
  SELECT private.claim_scout_invitations(u.id, u.email::text, u.email_confirmed_at)
  INTO _claimed
  FROM auth.users u
  WHERE u.id = auth.uid();
  RETURN coalesce(_claimed, 0);
END;
$$;

REVOKE ALL ON FUNCTION private.claim_my_scout_invitations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.claim_my_scout_invitations() TO authenticated, service_role;

CREATE FUNCTION public.claim_my_scout_invitations()
RETURNS integer
LANGUAGE sql
SET search_path TO ''
AS $$
  SELECT private.claim_my_scout_invitations();
$$;

REVOKE ALL ON FUNCTION public.claim_my_scout_invitations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_my_scout_invitations() TO authenticated, service_role;

-- Coach-only onboarding of one student ----------------------------------------
CREATE FUNCTION private.onboard_scout(_email text, _display_name text, _team_ids uuid[])
RETURNS TABLE (outcome text, scout_invitation_id uuid, scout_profile_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  _e text := lower(btrim(coalesce(_email, '')));
  _name text := btrim(coalesce(_display_name, ''));
  _teams uuid[];
  _user_id uuid;
  _user_email text;
  _user_confirmed timestamptz;
  _inv_id uuid;
BEGIN
  IF NOT private.has_role(auth.uid(), 'coach'::public.app_role) THEN
    RAISE EXCEPTION 'Only coaches can onboard students.' USING ERRCODE = '42501';
  END IF;

  IF char_length(_e) > 254 OR _e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'Enter a valid email address.' USING ERRCODE = '23514';
  END IF;

  IF char_length(_name) NOT BETWEEN 1 AND 120 THEN
    RAISE EXCEPTION 'Enter the student''s name, 120 characters at most.' USING ERRCODE = '23514';
  END IF;

  SELECT coalesce(array_agg(DISTINCT t), '{}'::uuid[]) INTO _teams
  FROM unnest(coalesce(_team_ids, '{}'::uuid[])) AS t
  WHERE t IS NOT NULL;

  IF cardinality(_teams) = 0 THEN
    RAISE EXCEPTION 'Choose at least one Silver Owl team.' USING ERRCODE = '23514';
  END IF;

  IF (SELECT count(*) FROM public.silver_owl_teams s WHERE s.id = ANY (_teams)) <> cardinality(_teams) THEN
    RAISE EXCEPTION 'One of the chosen teams no longer exists.' USING ERRCODE = '23514';
  END IF;

  SELECT u.id, u.email::text, u.email_confirmed_at
  INTO _user_id, _user_email, _user_confirmed
  FROM auth.users u
  WHERE lower(u.email::text) = _e
  ORDER BY u.created_at
  LIMIT 1;

  IF _user_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = _user_id AND r.role = 'scout'::public.app_role
  ) THEN
    RAISE EXCEPTION 'This email belongs to an account that is not a scout, so it cannot be onboarded.'
      USING ERRCODE = '23514';
  END IF;

  UPDATE public.scout_invitations i
  SET status = 'expired'
  WHERE lower(i.email) = _e AND i.status IN ('pending', 'failed') AND i.expires_at <= now();

  SELECT i.id INTO _inv_id
  FROM public.scout_invitations i
  WHERE lower(i.email) = _e AND i.status IN ('pending', 'failed')
  FOR UPDATE;

  IF _inv_id IS NULL THEN
    INSERT INTO public.scout_invitations (email, display_name, invited_by)
    VALUES (_e, _name, auth.uid())
    RETURNING id INTO _inv_id;
  ELSE
    UPDATE public.scout_invitations SET display_name = _name WHERE id = _inv_id;
  END IF;

  INSERT INTO public.scout_invitation_teams (invitation_id, silver_owl_team_id)
  SELECT _inv_id, t FROM unnest(_teams) AS t
  ON CONFLICT DO NOTHING;

  IF _user_id IS NOT NULL AND _user_confirmed IS NOT NULL THEN
    PERFORM private.claim_scout_invitations(_user_id, _user_email, _user_confirmed);
    RETURN QUERY SELECT 'assigned'::text, _inv_id, _user_id;
    RETURN;
  END IF;

  RETURN QUERY SELECT
    CASE WHEN _user_id IS NULL THEN 'invited' ELSE 'awaiting_confirmation' END::text,
    _inv_id,
    NULL::uuid;
END;
$$;

REVOKE ALL ON FUNCTION private.onboard_scout(text, text, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.onboard_scout(text, text, uuid[]) TO authenticated, service_role;

CREATE FUNCTION public.onboard_scout(_email text, _display_name text, _team_ids uuid[])
RETURNS TABLE (outcome text, scout_invitation_id uuid, scout_profile_id uuid)
LANGUAGE sql
SET search_path TO ''
AS $$
  SELECT * FROM private.onboard_scout(_email, _display_name, _team_ids);
$$;

REVOKE ALL ON FUNCTION public.onboard_scout(text, text, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.onboard_scout(text, text, uuid[]) TO authenticated, service_role;

-- Edits an open invitation's name and teams in one step (runs with the caller's own access)
CREATE FUNCTION public.update_scout_invitation(_invitation_id uuid, _display_name text, _team_ids uuid[])
RETURNS void
LANGUAGE plpgsql
SET search_path TO ''
AS $$
DECLARE
  _teams uuid[];
BEGIN
  SELECT coalesce(array_agg(DISTINCT t), '{}'::uuid[]) INTO _teams
  FROM unnest(coalesce(_team_ids, '{}'::uuid[])) AS t
  WHERE t IS NOT NULL;

  IF cardinality(_teams) = 0 THEN
    RAISE EXCEPTION 'Choose at least one Silver Owl team.' USING ERRCODE = '23514';
  END IF;

  UPDATE public.scout_invitations
  SET display_name = _display_name
  WHERE id = _invitation_id AND status IN ('pending', 'failed');

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This invitation is no longer open, so it cannot be edited.' USING ERRCODE = '23514';
  END IF;

  DELETE FROM public.scout_invitation_teams
  WHERE invitation_id = _invitation_id AND NOT (silver_owl_team_id = ANY (_teams));

  INSERT INTO public.scout_invitation_teams (invitation_id, silver_owl_team_id)
  SELECT _invitation_id, t FROM unnest(_teams) AS t
  ON CONFLICT DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.update_scout_invitation(uuid, text, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_scout_invitation(uuid, text, uuid[]) TO authenticated, service_role;