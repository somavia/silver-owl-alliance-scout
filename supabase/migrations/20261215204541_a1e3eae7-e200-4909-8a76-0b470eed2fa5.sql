CREATE TYPE public.app_role AS ENUM ('coach', 'scout');
CREATE TYPE public.membership_status AS ENUM ('active', 'inactive');
CREATE TYPE public.event_status AS ENUM ('upcoming', 'active', 'completed', 'cancelled');
CREATE TYPE public.event_source AS ENUM ('vex_import', 'manual');

CREATE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

CREATE TABLE public.profiles (
 id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 display_name text NOT NULL DEFAULT '' CHECK (char_length(display_name) <= 120),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (display_name) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read_own ON public.profiles FOR SELECT TO authenticated USING (id = (SELECT auth.uid()));
CREATE POLICY profiles_edit_own ON public.profiles FOR UPDATE TO authenticated USING (id = (SELECT auth.uid())) WITH CHECK (id = (SELECT auth.uid()));
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.user_roles (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 role public.app_role NOT NULL DEFAULT 'scout',
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY roles_read_own ON public.user_roles FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX user_roles_role_idx ON public.user_roles(role);
CREATE TRIGGER user_roles_updated_at BEFORE UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT _user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
CREATE POLICY profiles_coach_read ON public.profiles FOR SELECT TO authenticated USING ((SELECT public.has_role(auth.uid(), 'coach')));
CREATE POLICY roles_coach_read ON public.user_roles FOR SELECT TO authenticated USING ((SELECT public.has_role(auth.uid(), 'coach')));

CREATE TABLE public.silver_owl_teams (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 team_number text NOT NULL UNIQUE CHECK (team_number = upper(btrim(team_number)) AND team_number ~ '^[0-9]+[A-Z]+$'),
 team_name text NOT NULL CHECK (char_length(btrim(team_name)) BETWEEN 1 AND 200),
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.silver_owl_teams TO authenticated;
GRANT ALL ON public.silver_owl_teams TO service_role;
ALTER TABLE public.silver_owl_teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY silver_owl_teams_coach_manage ON public.silver_owl_teams FOR ALL TO authenticated USING ((SELECT public.has_role(auth.uid(), 'coach'))) WITH CHECK ((SELECT public.has_role(auth.uid(), 'coach')));
CREATE INDEX silver_owl_teams_active_idx ON public.silver_owl_teams(active);
CREATE TRIGGER silver_owl_teams_updated_at BEFORE UPDATE ON public.silver_owl_teams FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.team_memberships (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 silver_owl_team_id uuid NOT NULL REFERENCES public.silver_owl_teams(id) ON DELETE CASCADE,
 status public.membership_status NOT NULL DEFAULT 'active',
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(profile_id, silver_owl_team_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_memberships TO authenticated;
GRANT ALL ON public.team_memberships TO service_role;
ALTER TABLE public.team_memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY memberships_coach_manage ON public.team_memberships FOR ALL TO authenticated USING ((SELECT public.has_role(auth.uid(), 'coach'))) WITH CHECK ((SELECT public.has_role(auth.uid(), 'coach')));
CREATE POLICY memberships_read_own ON public.team_memberships FOR SELECT TO authenticated USING (profile_id = (SELECT auth.uid()));
CREATE INDEX memberships_team_idx ON public.team_memberships(silver_owl_team_id);
CREATE INDEX memberships_profile_status_idx ON public.team_memberships(profile_id, status);
CREATE TRIGGER memberships_updated_at BEFORE UPDATE ON public.team_memberships FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE FUNCTION public.is_active_scout() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM public.user_roles r JOIN public.team_memberships m ON m.profile_id = r.user_id JOIN public.silver_owl_teams t ON t.id = m.silver_owl_team_id WHERE r.user_id = auth.uid() AND r.role = 'scout' AND m.status = 'active' AND t.active);
$$;
REVOKE ALL ON FUNCTION public.is_active_scout() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_scout() TO authenticated, service_role;

CREATE FUNCTION public.can_access_silver_owl_team(_team_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT public.has_role(auth.uid(), 'coach') OR EXISTS (SELECT 1 FROM public.user_roles r JOIN public.team_memberships m ON m.profile_id = r.user_id JOIN public.silver_owl_teams t ON t.id = m.silver_owl_team_id WHERE r.user_id = auth.uid() AND r.role = 'scout' AND m.status = 'active' AND t.active AND t.id = _team_id);
$$;
REVOKE ALL ON FUNCTION public.can_access_silver_owl_team(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_silver_owl_team(uuid) TO authenticated, service_role;
CREATE POLICY silver_owl_teams_scout_read ON public.silver_owl_teams FOR SELECT TO authenticated USING (public.can_access_silver_owl_team(id));

CREATE TABLE public.events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 event_name text NOT NULL CHECK (char_length(btrim(event_name)) BETWEEN 1 AND 250),
 vex_event_id text UNIQUE CHECK (vex_event_id IS NULL OR char_length(btrim(vex_event_id)) > 0),
 event_url text CHECK (event_url IS NULL OR event_url ~ '^https?://[^[:space:]]+$'),
 location text, start_date date NOT NULL, end_date date NOT NULL,
 status public.event_status NOT NULL DEFAULT 'upcoming', source public.event_source NOT NULL DEFAULT 'manual',
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO authenticated;
GRANT ALL ON public.events TO service_role;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY events_coach_manage ON public.events FOR ALL TO authenticated USING ((SELECT public.has_role(auth.uid(), 'coach'))) WITH CHECK ((SELECT public.has_role(auth.uid(), 'coach')));
CREATE POLICY events_scout_read ON public.events FOR SELECT TO authenticated USING ((SELECT public.is_active_scout()));
CREATE INDEX events_start_date_idx ON public.events(start_date);
CREATE INDEX events_status_idx ON public.events(status);
CREATE FUNCTION public.validate_event_dates() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN IF NEW.end_date < NEW.start_date THEN RAISE EXCEPTION 'Event end date must be on or after start date' USING ERRCODE = '23514'; END IF; RETURN NEW; END; $$;
REVOKE ALL ON FUNCTION public.validate_event_dates() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER events_validate_dates BEFORE INSERT OR UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.validate_event_dates();
CREATE TRIGGER events_updated_at BEFORE UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.divisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
 division_name text NOT NULL CHECK (char_length(btrim(division_name)) BETWEEN 1 AND 200),
 vex_division_id text CHECK (vex_division_id IS NULL OR char_length(btrim(vex_division_id)) > 0),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(event_id, division_name), UNIQUE(event_id, vex_division_id), UNIQUE(event_id, id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.divisions TO authenticated;
GRANT ALL ON public.divisions TO service_role;
ALTER TABLE public.divisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY divisions_coach_manage ON public.divisions FOR ALL TO authenticated USING ((SELECT public.has_role(auth.uid(), 'coach'))) WITH CHECK ((SELECT public.has_role(auth.uid(), 'coach')));
CREATE POLICY divisions_scout_read ON public.divisions FOR SELECT TO authenticated USING ((SELECT public.is_active_scout()));
CREATE TRIGGER divisions_updated_at BEFORE UPDATE ON public.divisions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.event_teams (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
 vex_team_number text NOT NULL CHECK (vex_team_number = upper(btrim(vex_team_number)) AND vex_team_number ~ '^[0-9]+[A-Z]+$'),
 team_name text NOT NULL CHECK (char_length(btrim(team_name)) BETWEEN 1 AND 200), organization_name text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(event_id, vex_team_number), UNIQUE(event_id, id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_teams TO authenticated;
GRANT ALL ON public.event_teams TO service_role;
ALTER TABLE public.event_teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY event_teams_coach_manage ON public.event_teams FOR ALL TO authenticated USING ((SELECT public.has_role(auth.uid(), 'coach'))) WITH CHECK ((SELECT public.has_role(auth.uid(), 'coach')));
CREATE POLICY event_teams_scout_read ON public.event_teams FOR SELECT TO authenticated USING ((SELECT public.is_active_scout()));
CREATE TRIGGER event_teams_updated_at BEFORE UPDATE ON public.event_teams FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.event_team_divisions (
 event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
 event_team_id uuid NOT NULL, division_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(event_team_id, division_id),
 FOREIGN KEY(event_id, event_team_id) REFERENCES public.event_teams(event_id, id) ON DELETE CASCADE,
 FOREIGN KEY(event_id, division_id) REFERENCES public.divisions(event_id, id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_team_divisions TO authenticated;
GRANT ALL ON public.event_team_divisions TO service_role;
ALTER TABLE public.event_team_divisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY event_team_divisions_coach_manage ON public.event_team_divisions FOR ALL TO authenticated USING ((SELECT public.has_role(auth.uid(), 'coach'))) WITH CHECK ((SELECT public.has_role(auth.uid(), 'coach')));
CREATE POLICY event_team_divisions_scout_read ON public.event_team_divisions FOR SELECT TO authenticated USING ((SELECT public.is_active_scout()));
CREATE INDEX event_team_divisions_event_team_idx ON public.event_team_divisions(event_id, event_team_id);
CREATE INDEX event_team_divisions_event_division_idx ON public.event_team_divisions(event_id, division_id);
CREATE INDEX event_team_divisions_division_idx ON public.event_team_divisions(division_id);
CREATE TRIGGER event_team_divisions_updated_at BEFORE UPDATE ON public.event_team_divisions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE FUNCTION public.create_scout_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
 BEGIN
 INSERT INTO public.profiles(id, display_name) VALUES (NEW.id, left(coalesce(NEW.raw_user_meta_data ->> 'display_name', ''), 120));
 INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, 'scout');
 RETURN NEW;
 END;
$$;
REVOKE ALL ON FUNCTION public.create_scout_profile() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER owls_nest_create_scout_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.create_scout_profile();

REVOKE ALL ON public.profiles, public.user_roles, public.silver_owl_teams, public.team_memberships, public.events, public.divisions, public.event_teams, public.event_team_divisions FROM anon;
