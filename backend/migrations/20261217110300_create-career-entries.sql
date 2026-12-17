-- Up Migration
CREATE TABLE career_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL,
  club_name text NOT NULL,
  start_year integer NOT NULL,
  -- NULL : le club actuel (carrière en cours).
  end_year integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT career_entries_profile_id_fkey FOREIGN KEY (profile_id)
    REFERENCES profiles (id) ON DELETE CASCADE,
  CONSTRAINT career_entries_club_name_check CHECK (btrim(club_name) <> ''),
  CONSTRAINT career_entries_start_year_check CHECK (start_year BETWEEN 1950 AND 2100),
  CONSTRAINT career_entries_end_year_check CHECK (end_year IS NULL OR end_year BETWEEN 1950 AND 2100),
  CONSTRAINT career_entries_years_check CHECK (end_year IS NULL OR start_year <= end_year)
);

CREATE INDEX career_entries_profile_id_idx ON career_entries (profile_id);

CREATE TRIGGER career_entries_set_updated_at
  BEFORE UPDATE ON career_entries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Down Migration
DROP TABLE career_entries;