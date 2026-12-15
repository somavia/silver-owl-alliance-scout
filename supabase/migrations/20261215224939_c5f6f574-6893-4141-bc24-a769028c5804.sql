ALTER TABLE public.scout_invitations ALTER COLUMN expires_at SET DEFAULT (now() + interval '14 days');

CREATE OR REPLACE FUNCTION public.scout_invitations_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $$
DECLARE
  _claiming boolean := coalesce(current_setting('owls_nest.claiming_invitation', true), '') = 'on';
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

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.scout_invitations_guard() FROM PUBLIC, anon, authenticated;