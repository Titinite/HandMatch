-- Up Migration
CREATE TABLE club_teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL,
  name text NOT NULL,
  level text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT club_teams_club_id_fkey FOREIGN KEY (club_id)
    REFERENCES clubs (id) ON DELETE CASCADE,
  CONSTRAINT club_teams_name_check CHECK (btrim(name) <> '')
);

CREATE INDEX club_teams_club_id_idx ON club_teams (club_id);

CREATE TRIGGER club_teams_set_updated_at
  BEFORE UPDATE ON club_teams
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Down Migration
DROP TABLE club_teams;