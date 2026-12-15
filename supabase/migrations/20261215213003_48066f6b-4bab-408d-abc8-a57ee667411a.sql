CREATE TYPE public.alliance_color AS ENUM ('red', 'blue');

ALTER TABLE public.events
  ADD COLUMN season text,
  ADD COLUMN archived_at timestamptz,
  ADD COLUMN last_synced_at timestamptz,
  ADD CONSTRAINT events_season_check CHECK (season IS NULL OR char_length(btrim(season)) BETWEEN 1 AND 120);

CREATE INDEX events_archived_at_idx ON public.events (archived_at);

ALTER TABLE public.event_teams
  ADD COLUMN source public.event_source NOT NULL DEFAULT 'manual';

CREATE TABLE public.qualification_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  division_id uuid NOT NULL,
  match_number integer NOT NULL,
  scheduled_at timestamptz,
  field_name text,
  vex_match_id text,
  source public.event_source NOT NULL DEFAULT 'manual',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT qualification_matches_number_check CHECK (match_number BETWEEN 1 AND 9999),
  CONSTRAINT qualification_matches_field_check CHECK (field_name IS NULL OR char_length(btrim(field_name)) BETWEEN 1 AND 80),
  CONSTRAINT qualification_matches_vex_match_id_check CHECK (vex_match_id IS NULL OR char_length(btrim(vex_match_id)) > 0),
  CONSTRAINT qualification_matches_event_division_fkey FOREIGN KEY (event_id, division_id) REFERENCES public.divisions(event_id, id) ON DELETE CASCADE,
  CONSTRAINT qualification_matches_event_id_id_key UNIQUE (event_id, id),
  CONSTRAINT qualification_matches_division_number_key UNIQUE (division_id, match_number),
  CONSTRAINT qualification_matches_event_vex_match_key UNIQUE (event_id, vex_match_id)
);

CREATE INDEX qualification_matches_event_division_idx ON public.qualification_matches (event_id, division_id);
CREATE INDEX qualification_matches_event_scheduled_idx ON public.qualification_matches (event_id, scheduled_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.qualification_matches TO authenticated;
GRANT ALL ON public.qualification_matches TO service_role;

ALTER TABLE public.qualification_matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY qualification_matches_coach_manage ON public.qualification_matches
  FOR ALL TO authenticated
  USING (private.has_role((SELECT auth.uid()), 'coach'::public.app_role))
  WITH CHECK (private.has_role((SELECT auth.uid()), 'coach'::public.app_role));

CREATE POLICY qualification_matches_scout_read ON public.qualification_matches
  FOR SELECT TO authenticated
  USING ((SELECT private.is_active_scout()));

CREATE TRIGGER qualification_matches_updated_at
  BEFORE UPDATE ON public.qualification_matches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.match_alliance_teams (
  match_id uuid NOT NULL,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  event_team_id uuid NOT NULL,
  alliance public.alliance_color NOT NULL,
  position smallint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT match_alliance_teams_pkey PRIMARY KEY (match_id, event_team_id),
  CONSTRAINT match_alliance_teams_position_check CHECK (position BETWEEN 1 AND 3),
  CONSTRAINT match_alliance_teams_slot_key UNIQUE (match_id, alliance, position),
  CONSTRAINT match_alliance_teams_event_match_fkey FOREIGN KEY (event_id, match_id) REFERENCES public.qualification_matches(event_id, id) ON DELETE CASCADE,
  CONSTRAINT match_alliance_teams_event_team_fkey FOREIGN KEY (event_id, event_team_id) REFERENCES public.event_teams(event_id, id)
);

CREATE INDEX match_alliance_teams_event_match_idx ON public.match_alliance_teams (event_id, match_id);
CREATE INDEX match_alliance_teams_event_team_idx ON public.match_alliance_teams (event_id, event_team_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.match_alliance_teams TO authenticated;
GRANT ALL ON public.match_alliance_teams TO service_role;

ALTER TABLE public.match_alliance_teams ENABLE ROW LEVEL SECURITY;

CREATE POLICY match_alliance_teams_coach_manage ON public.match_alliance_teams
  FOR ALL TO authenticated
  USING (private.has_role((SELECT auth.uid()), 'coach'::public.app_role))
  WITH CHECK (private.has_role((SELECT auth.uid()), 'coach'::public.app_role));

CREATE POLICY match_alliance_teams_scout_read ON public.match_alliance_teams
  FOR SELECT TO authenticated
  USING ((SELECT private.is_active_scout()));

CREATE TRIGGER match_alliance_teams_updated_at
  BEFORE UPDATE ON public.match_alliance_teams
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.save_qualification_match(
  _event_id uuid,
  _match_id uuid,
  _division_id uuid,
  _match_number integer,
  _scheduled_at timestamptz,
  _field_name text,
  _red uuid[],
  _blue uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _id uuid;
  _red_count integer := coalesce(cardinality(_red), 0);
  _blue_count integer := coalesce(cardinality(_blue), 0);
BEGIN
  IF _red_count < 1 OR _red_count > 3 OR _blue_count < 1 OR _blue_count > 3 THEN
    RAISE EXCEPTION 'Each alliance needs between one and three teams' USING ERRCODE = '23514';
  END IF;

  IF (SELECT count(DISTINCT t) FROM unnest(_red || _blue) AS t) <> _red_count + _blue_count THEN
    RAISE EXCEPTION 'A team can only appear once in a match' USING ERRCODE = '23514';
  END IF;

  IF _match_id IS NULL THEN
    INSERT INTO public.qualification_matches (event_id, division_id, match_number, scheduled_at, field_name)
    VALUES (_event_id, _division_id, _match_number, _scheduled_at, nullif(btrim(_field_name), ''))
    RETURNING id INTO _id;
  ELSE
    UPDATE public.qualification_matches
    SET division_id = _division_id,
        match_number = _match_number,
        scheduled_at = _scheduled_at,
        field_name = nullif(btrim(_field_name), '')
    WHERE id = _match_id AND event_id = _event_id
    RETURNING id INTO _id;

    IF _id IS NULL THEN
      RAISE EXCEPTION 'Match not found or you are not allowed to change it' USING ERRCODE = '42501';
    END IF;

    DELETE FROM public.match_alliance_teams WHERE match_id = _id;
  END IF;

  INSERT INTO public.match_alliance_teams (match_id, event_id, event_team_id, alliance, position)
  SELECT _id, _event_id, t.team_id, 'red'::public.alliance_color, t.ord::smallint
  FROM unnest(_red) WITH ORDINALITY AS t(team_id, ord);

  INSERT INTO public.match_alliance_teams (match_id, event_id, event_team_id, alliance, position)
  SELECT _id, _event_id, t.team_id, 'blue'::public.alliance_color, t.ord::smallint
  FROM unnest(_blue) WITH ORDINALITY AS t(team_id, ord);

  RETURN _id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_qualification_match(uuid, uuid, uuid, integer, timestamptz, text, uuid[], uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_qualification_match(uuid, uuid, uuid, integer, timestamptz, text, uuid[], uuid[]) TO authenticated, service_role;