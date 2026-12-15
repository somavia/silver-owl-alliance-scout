ALTER TABLE public.scout_invitations
  ADD COLUMN activation_code_hash text,
  ADD COLUMN activation_code_set_at timestamptz,
  ADD COLUMN activation_failed_attempts integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.scout_invitations_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  _claiming boolean := coalesce(current_setting('owls_nest.claiming_invitation', true), '') = 'on';
  _coding boolean := coalesce(current_setting('owls_nest.setting_activation_code', true), '') = 'on';
  _lifetime constant interval := interval '14 days';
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
    NEW.expires_at := now() + _lifetime;
    NEW.activation_code_hash := NULL;
    NEW.activation_code_set_at := NULL;
    NEW.activation_failed_attempts := 0;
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
      NEW.expires_at := now() + _lifetime;
      NEW.cancelled_at := NULL;
    ELSIF NEW.status = 'cancelled' THEN
      NEW.cancelled_at := now();
    END IF;
  END IF;

  -- Activation codes: any status change wipes the code; only the code functions may write it.
  IF NEW.status NOT IN ('pending', 'failed') OR NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.activation_code_hash := NULL;
    NEW.activation_code_set_at := NULL;
    NEW.activation_failed_attempts := 0;
  ELSIF NOT _coding THEN
    NEW.activation_code_hash := OLD.activation_code_hash;
    NEW.activation_code_set_at := OLD.activation_code_set_at;
    NEW.activation_failed_attempts := OLD.activation_failed_attempts;
  ELSIF NEW.activation_code_hash IS NULL THEN
    NEW.activation_code_set_at := NULL;
  ELSIF NEW.activation_code_hash IS DISTINCT FROM OLD.activation_code_hash THEN
    NEW.activation_code_set_at := now();
    NEW.activation_failed_attempts := 0;
    NEW.expires_at := now() + _lifetime;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.generate_scout_activation_code(_invitation_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  _alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  _bytes bytea := extensions.gen_random_bytes(12);
  _code text := '';
  _found uuid;
BEGIN
  IF NOT private.has_role(auth.uid(), 'coach'::public.app_role) THEN
    RAISE EXCEPTION 'Only coaches can issue activation codes.' USING ERRCODE = '42501';
  END IF;

  FOR i IN 0..11 LOOP
    _code := _code || substr(_alphabet, (get_byte(_bytes, i) & 31) + 1, 1);
  END LOOP;

  PERFORM set_config('owls_nest.setting_activation_code', 'on', true);
  UPDATE public.scout_invitations
  SET activation_code_hash = extensions.crypt(_code, extensions.gen_salt('bf', 10))
  WHERE id = _invitation_id AND status IN ('pending', 'failed')
  RETURNING id INTO _found;
  PERFORM set_config('owls_nest.setting_activation_code', 'off', true);

  IF _found IS NULL THEN
    RAISE EXCEPTION 'Only an open invitation can get an activation code. Reopen it first.'
      USING ERRCODE = '23514';
  END IF;

  RETURN substr(_code, 1, 4) || '-' || substr(_code, 5, 4) || '-' || substr(_code, 9, 4);
END;
$function$;

REVOKE ALL ON FUNCTION public.generate_scout_activation_code(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_scout_activation_code(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.verify_scout_activation(_email text, _name text, _code text)
 RETURNS TABLE(invitation_id uuid, invited_name text, existing_user_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  _e text := lower(btrim(coalesce(_email, '')));
  _n text := lower(regexp_replace(btrim(coalesce(_name, '')), '\s+', ' ', 'g'));
  _c text := upper(regexp_replace(coalesce(_code, ''), '[^A-Za-z0-9]', '', 'g'));
  _inv record;
  _user record;
BEGIN
  SELECT i.id, i.display_name, i.expires_at,
         i.activation_code_hash AS hash, i.activation_failed_attempts AS attempts
  INTO _inv
  FROM public.scout_invitations i
  WHERE lower(i.email) = _e AND i.status IN ('pending', 'failed')
  FOR UPDATE;

  IF _inv.id IS NULL OR _inv.hash IS NULL OR _inv.expires_at <= now() THEN
    -- Same amount of work as a real check, so timing does not reveal whether an invitation exists.
    PERFORM extensions.crypt(_c, '$2a$10$abcdefghijklmnopqrstuu');
    RETURN;
  END IF;

  IF length(_c) <> 12
     OR _inv.hash <> extensions.crypt(_c, _inv.hash)
     OR lower(regexp_replace(btrim(_inv.display_name), '\s+', ' ', 'g')) <> _n THEN
    PERFORM set_config('owls_nest.setting_activation_code', 'on', true);
    UPDATE public.scout_invitations
    SET activation_failed_attempts = _inv.attempts + 1,
        activation_code_hash = CASE WHEN _inv.attempts + 1 >= 10 THEN NULL ELSE activation_code_hash END
    WHERE id = _inv.id;
    PERFORM set_config('owls_nest.setting_activation_code', 'off', true);
    RETURN;
  END IF;

  SELECT u.id, u.email_confirmed_at INTO _user
  FROM auth.users u
  WHERE lower(u.email::text) = _e
  ORDER BY u.created_at
  LIMIT 1;

  -- A confirmed account, or one that is not a plain scout, is never touched by an activation.
  IF _user.id IS NOT NULL AND (
       _user.email_confirmed_at IS NOT NULL
       OR EXISTS (SELECT 1 FROM public.user_roles r
                  WHERE r.user_id = _user.id AND r.role <> 'scout'::public.app_role)
       OR NOT EXISTS (SELECT 1 FROM public.user_roles r
                      WHERE r.user_id = _user.id AND r.role = 'scout'::public.app_role)
     ) THEN
    RETURN;
  END IF;

  RETURN QUERY SELECT _inv.id, _inv.display_name::text, _user.id;
END;
$function$;

REVOKE ALL ON FUNCTION public.verify_scout_activation(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_scout_activation(text, text, text) TO service_role;