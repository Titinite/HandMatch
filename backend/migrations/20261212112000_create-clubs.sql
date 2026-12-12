-- Up Migration
CREATE TABLE clubs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  ffhb_number text NOT NULL,
  city text NOT NULL,
  founded_on date,
  contact_email citext NOT NULL,
  logo_path text,
  verification_status text NOT NULL DEFAULT 'en_attente',
  verification_reviewed_by uuid,
  verification_reviewed_at timestamptz,
  verification_note text,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clubs_user_id_key UNIQUE (user_id),
  CONSTRAINT clubs_ffhb_number_key UNIQUE (ffhb_number),
  CONSTRAINT clubs_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT clubs_verification_reviewed_by_fkey FOREIGN KEY (verification_reviewed_by)
    REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT clubs_name_check CHECK (btrim(name) <> ''),
  CONSTRAINT clubs_ffhb_number_check CHECK (ffhb_number <> '' AND ffhb_number = btrim(ffhb_number)),
  CONSTRAINT clubs_city_check CHECK (btrim(city) <> ''),
  CONSTRAINT clubs_verification_status_check CHECK (
    verification_status IN ('en_attente', 'verifie', 'refuse', 'suspendu')
  )
);

CREATE INDEX clubs_verification_status_idx ON clubs (verification_status);
CREATE INDEX clubs_city_idx ON clubs (city);
CREATE INDEX clubs_name_idx ON clubs (name);

CREATE TRIGGER clubs_set_updated_at
  BEFORE UPDATE ON clubs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Down Migration
DROP TABLE clubs;