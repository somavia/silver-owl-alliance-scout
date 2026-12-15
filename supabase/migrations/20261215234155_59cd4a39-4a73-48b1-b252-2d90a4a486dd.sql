-- A report names its event, division and match together, so they can never disagree.
ALTER TABLE public.qualification_matches
  ADD CONSTRAINT qualification_matches_event_division_id_key UNIQUE (event_id, division_id, id);

-- ---------------------------------------------------------------- scouting_reports
CREATE TABLE public.scouting_reports (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  silver_owl_team_id uuid NOT NULL REFERENCES public.silver_owl_teams(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  division_id uuid NOT NULL,
  match_id uuid NOT NULL,
  event_team_id uuid NOT NULL,
  pace text CHECK (pace IN ('slow', 'average', 'fast')),
  max_stack_height smallint CHECK (max_stack_height BETWEEN 0 AND 99),
  colour text CHECK (colour IN ('alliance', 'yellow')),
  strategy text CHECK (strategy IN ('stacking', 'defending')),
  positioning text CHECK (positioning IN ('close', 'side')),
  outcome text CHECK (outcome IN ('success', 'partial', 'fail')),
  pins smallint NOT NULL DEFAULT 0 CHECK (pins BETWEEN 0 AND 999),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 4000),
  author_name text NOT NULL DEFAULT '',
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE RESTRICT,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT scouting_reports_match_fkey FOREIGN KEY (event_id, division_id, match_id)
    REFERENCES public.qualification_matches(event_id, division_id, id),
  CONSTRAINT scouting_reports_event_team_fkey FOREIGN KEY (event_id, event_team_id)
    REFERENCES public.event_teams(event_id, id),
  CONSTRAINT scouting_reports_one_per_author_key UNIQUE (match_id, event_team_id, silver_owl_team_id, created_by)
);

CREATE INDEX scouting_reports_team_event_idx ON public.scouting_reports (silver_owl_team_id, event_id);
CREATE INDEX scouting_reports_event_team_idx ON public.scouting_reports (event_id, event_team_id);
CREATE INDEX scouting_reports_match_idx ON public.scouting_reports (event_id, division_id, match_id);
CREATE INDEX scouting_reports_created_by_idx ON public.scouting_reports (created_by);
CREATE INDEX scouting_reports_updated_by_idx ON public.scouting_reports (updated_by);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.scouting_reports TO authenticated;
GRANT ALL ON public.scouting_reports TO service_role;

ALTER TABLE public.scouting_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY scouting_reports_team_read ON public.scouting_reports
  FOR SELECT TO authenticated
  USING (private.can_access_silver_owl_team(silver_owl_team_id));

CREATE POLICY scouting_reports_team_insert ON public.scouting_reports
  FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND private.can_access_silver_owl_team(silver_owl_team_id));

CREATE POLICY scouting_reports_own_or_coach_update ON public.scouting_reports
  FOR UPDATE TO authenticated
  USING (
    private.can_access_silver_owl_team(silver_owl_team_id)
    AND (created_by = (SELECT auth.uid()) OR (SELECT private.has_role((SELECT auth.uid()), 'coach'::public.app_role)))
  )
  WITH CHECK (
    private.can_access_silver_owl_team(silver_owl_team_id)
    AND (created_by = (SELECT auth.uid()) OR (SELECT private.has_role((SELECT auth.uid()), 'coach'::public.app_role)))
  );

CREATE POLICY scouting_reports_own_or_coach_delete ON public.scouting_reports
  FOR DELETE TO authenticated
  USING (
    private.can_access_silver_owl_team(silver_owl_team_id)
    AND (created_by = (SELECT auth.uid()) OR (SELECT private.has_role((SELECT auth.uid()), 'coach'::public.app_role)))
  );

CREATE OR REPLACE FUNCTION public.scouting_reports_stamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW.created_by := auth.uid();
    END IF;
    NEW.author_name := coalesce((SELECT p.display_name FROM public.profiles p WHERE p.id = NEW.created_by), '');
    NEW.updated_by := NULL;
    NEW.created_at := now();
    NEW.updated_at := now();
    IF NOT EXISTS (
      SELECT 1 FROM public.match_alliance_teams a
      WHERE a.match_id = NEW.match_id AND a.event_team_id = NEW.event_team_id
    ) THEN
      RAISE EXCEPTION 'That team is not playing in this match' USING ERRCODE = '23514';
    END IF;
  ELSE
    IF NEW.created_by IS DISTINCT FROM OLD.created_by
       OR NEW.author_name IS DISTINCT FROM OLD.author_name
       OR NEW.silver_owl_team_id IS DISTINCT FROM OLD.silver_owl_team_id
       OR NEW.event_id IS DISTINCT FROM OLD.event_id
       OR NEW.division_id IS DISTINCT FROM OLD.division_id
       OR NEW.match_id IS DISTINCT FROM OLD.match_id
       OR NEW.event_team_id IS DISTINCT FROM OLD.event_team_id THEN
      RAISE EXCEPTION 'A report cannot be moved to another author, team, event or match' USING ERRCODE = '23514';
    END IF;
    NEW.created_at := OLD.created_at;
    NEW.updated_by := coalesce(auth.uid(), NEW.updated_by);
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.scouting_reports_stamp() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER scouting_reports_stamp
  BEFORE INSERT OR UPDATE ON public.scouting_reports
  FOR EACH ROW EXECUTE FUNCTION public.scouting_reports_stamp();

-- ---------------------------------------------------------------- scouting_notes: categories and author name
ALTER TABLE public.scouting_notes
  ADD COLUMN category text NOT NULL
    CONSTRAINT scouting_notes_category_check CHECK (category IN ('autonomous', 'driver', 'strategy', 'design')),
  ADD COLUMN author_name text NOT NULL DEFAULT '';

CREATE OR REPLACE FUNCTION public.scouting_notes_stamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW.created_by := auth.uid();
    END IF;
    NEW.author_name := coalesce((SELECT p.display_name FROM public.profiles p WHERE p.id = NEW.created_by), '');
    NEW.updated_by := NULL;
    NEW.created_at := now();
    NEW.updated_at := now();
  ELSE
    IF NEW.created_by IS DISTINCT FROM OLD.created_by
       OR NEW.author_name IS DISTINCT FROM OLD.author_name
       OR NEW.silver_owl_team_id IS DISTINCT FROM OLD.silver_owl_team_id
       OR NEW.event_id IS DISTINCT FROM OLD.event_id
       OR NEW.event_team_id IS DISTINCT FROM OLD.event_team_id THEN
      RAISE EXCEPTION 'A note cannot be moved to another author, team or event' USING ERRCODE = '23514';
    END IF;
    NEW.created_at := OLD.created_at;
    NEW.updated_by := coalesce(auth.uid(), NEW.updated_by);
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.scouting_notes_stamp() FROM PUBLIC, anon, authenticated;

DROP TRIGGER scouting_notes_stamp ON public.scouting_notes;
CREATE TRIGGER scouting_notes_stamp
  BEFORE INSERT OR UPDATE ON public.scouting_notes
  FOR EACH ROW EXECUTE FUNCTION public.scouting_notes_stamp();

-- ---------------------------------------------------------------- team_scouting_status (flag / DNP per workspace)
CREATE TABLE public.team_scouting_status (
  silver_owl_team_id uuid NOT NULL REFERENCES public.silver_owl_teams(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  event_team_id uuid NOT NULL,
  flagged boolean NOT NULL DEFAULT false,
  dnp boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (silver_owl_team_id, event_team_id),
  CONSTRAINT team_scouting_status_event_team_fkey FOREIGN KEY (event_id, event_team_id)
    REFERENCES public.event_teams(event_id, id) ON DELETE CASCADE
);

CREATE INDEX team_scouting_status_event_team_idx ON public.team_scouting_status (event_id, event_team_id);
CREATE INDEX team_scouting_status_updated_by_idx ON public.team_scouting_status (updated_by);

GRANT SELECT, INSERT, UPDATE ON public.team_scouting_status TO authenticated;
GRANT ALL ON public.team_scouting_status TO service_role;

ALTER TABLE public.team_scouting_status ENABLE ROW LEVEL SECURITY;

CREATE POLICY team_scouting_status_team_read ON public.team_scouting_status
  FOR SELECT TO authenticated
  USING (private.can_access_silver_owl_team(silver_owl_team_id));

CREATE POLICY team_scouting_status_team_insert ON public.team_scouting_status
  FOR INSERT TO authenticated
  WITH CHECK (private.can_access_silver_owl_team(silver_owl_team_id));

CREATE POLICY team_scouting_status_team_update ON public.team_scouting_status
  FOR UPDATE TO authenticated
  USING (private.can_access_silver_owl_team(silver_owl_team_id))
  WITH CHECK (private.can_access_silver_owl_team(silver_owl_team_id));

CREATE OR REPLACE FUNCTION public.team_scouting_status_stamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.silver_owl_team_id IS DISTINCT FROM OLD.silver_owl_team_id
       OR NEW.event_id IS DISTINCT FROM OLD.event_id
       OR NEW.event_team_id IS DISTINCT FROM OLD.event_team_id THEN
      RAISE EXCEPTION 'A team mark cannot be moved to another workspace or team' USING ERRCODE = '23514';
    END IF;
    NEW.created_at := OLD.created_at;
  END IF;
  NEW.updated_by := coalesce(auth.uid(), NEW.updated_by);
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.team_scouting_status_stamp() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER team_scouting_status_stamp
  BEFORE INSERT OR UPDATE ON public.team_scouting_status
  FOR EACH ROW EXECUTE FUNCTION public.team_scouting_status_stamp();