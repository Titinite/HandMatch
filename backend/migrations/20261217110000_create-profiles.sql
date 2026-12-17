-- Up Migration
CREATE TABLE profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  first_name text NOT NULL,
  last_name text NOT NULL,
  date_of_birth date NOT NULL,
  phone text,
  -- Clé étrangère vers le référentiel des communes ajoutée avec HM-37.
  commune_id uuid,
  mobility_km integer NOT NULL DEFAULT 20,
  about text,
  is_available boolean NOT NULL DEFAULT false,
  photo_path text,
  slug text NOT NULL,
  status text NOT NULL DEFAULT 'actif',
  deletion_requested_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_user_id_key UNIQUE (user_id),
  CONSTRAINT profiles_slug_key UNIQUE (slug),
  CONSTRAINT profiles_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT profiles_first_name_check CHECK (btrim(first_name) <> ''),
  CONSTRAINT profiles_last_name_check CHECK (btrim(last_name) <> ''),
  -- Une date de naissance passée le reste : la contrainte ne devient jamais fausse.
  CONSTRAINT profiles_date_of_birth_check CHECK (date_of_birth < CURRENT_DATE),
  CONSTRAINT profiles_mobility_km_check CHECK (mobility_km BETWEEN 0 AND 200),
  CONSTRAINT profiles_about_check CHECK (about IS NULL OR char_length(about) <= 2000),
  CONSTRAINT profiles_slug_check CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT profiles_status_check CHECK (
    status IN ('actif', 'en_attente_consentement', 'desactive', 'suppression_demandee')
  )
);

CREATE INDEX profiles_status_idx ON profiles (status);
CREATE INDEX profiles_commune_id_idx ON profiles (commune_id);

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Down Migration
DROP TABLE profiles;