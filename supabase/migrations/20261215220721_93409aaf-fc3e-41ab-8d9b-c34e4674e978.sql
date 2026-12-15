-- Coach-only account directory (emails live in auth.users)
CREATE OR REPLACE FUNCTION private.list_scout_accounts()
RETURNS TABLE (user_id uuid, display_name text, email text, registered_at timestamptz)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT private.has_role(auth.uid(), 'coach'::public.app_role) THEN
    RAISE EXCEPTION 'Only coaches can list scout accounts' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT p.id, p.display_name, u.email::text, u.created_at
  FROM public.user_roles r
  JOIN public.profiles p ON p.id = r.user_id
  JOIN auth.users u ON u.id = r.user_id
  WHERE r.role = 'scout'
  ORDER BY lower(coalesce(nullif(p.display_name, ''), u.email::text));
END;
$$;

REVOKE ALL ON FUNCTION private.list_scout_accounts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.list_scout_accounts() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_scout_accounts()
RETURNS TABLE (user_id uuid, display_name text, email text, registered_at timestamptz)
LANGUAGE sql
STABLE
SET search_path TO ''
AS $$
  SELECT * FROM private.list_scout_accounts();
$$;

REVOKE ALL ON FUNCTION public.list_scout_accounts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_scout_accounts() TO authenticated, service_role;

-- Team-scoped scouting notes
CREATE TABLE public.scouting_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  silver_owl_team_id uuid NOT NULL REFERENCES public.silver_owl_teams(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  event_team_id uuid,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 4000),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE RESTRICT,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT scouting_notes_event_team_fkey FOREIGN KEY (event_id, event_team_id)
    REFERENCES public.event_teams(event_id, id) ON DELETE CASCADE
);

CREATE INDEX scouting_notes_team_event_idx ON public.scouting_notes (silver_owl_team_id, event_id);
CREATE INDEX scouting_notes_event_idx ON public.scouting_notes (event_id);
CREATE INDEX scouting_notes_event_team_idx ON public.scouting_notes (event_id, event_team_id);
CREATE INDEX scouting_notes_created_by_idx ON public.scouting_notes (created_by);
CREATE INDEX scouting_notes_updated_by_idx ON public.scouting_notes (updated_by);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.scouting_notes TO authenticated;
GRANT ALL ON public.scouting_notes TO service_role;

ALTER TABLE public.scouting_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY scouting_notes_team_read ON public.scouting_notes
  FOR SELECT TO authenticated
  USING ((SELECT private.can_access_silver_owl_team(silver_owl_team_id)));

CREATE POLICY scouting_notes_team_insert ON public.scouting_notes
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND private.can_access_silver_owl_team(silver_owl_team_id)
  );

CREATE POLICY scouting_notes_team_update ON public.scouting_notes
  FOR UPDATE TO authenticated
  USING (private.can_access_silver_owl_team(silver_owl_team_id))
  WITH CHECK (private.can_access_silver_owl_team(silver_owl_team_id));

CREATE POLICY scouting_notes_team_delete ON public.scouting_notes
  FOR DELETE TO authenticated
  USING (private.can_access_silver_owl_team(silver_owl_team_id));

-- Keep authorship honest: creator and team never change, editor is always the caller
CREATE OR REPLACE FUNCTION public.scouting_notes_stamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.created_by IS DISTINCT FROM OLD.created_by
       OR NEW.silver_owl_team_id IS DISTINCT FROM OLD.silver_owl_team_id
       OR NEW.event_id IS DISTINCT FROM OLD.event_id THEN
      RAISE EXCEPTION 'A note cannot be moved to another author, team or event' USING ERRCODE = '23514';
    END IF;
    NEW.updated_by := coalesce(auth.uid(), NEW.updated_by);
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER scouting_notes_stamp
  BEFORE UPDATE ON public.scouting_notes
  FOR EACH ROW EXECUTE FUNCTION public.scouting_notes_stamp();