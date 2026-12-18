-- Up Migration
CREATE TABLE communes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  insee_code text NOT NULL,
  name text NOT NULL,
  -- Nom normalisé (minuscules, sans accents ni ponctuation) pour la recherche par préfixe.
  search_name text NOT NULL,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  population integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT communes_insee_code_key UNIQUE (insee_code),
  -- 5 chiffres, ou 2A / 2B pour la Corse.
  CONSTRAINT communes_insee_code_check CHECK (insee_code ~ '^([0-9]{5}|2[AB][0-9]{3})$'),
  CONSTRAINT communes_name_check CHECK (btrim(name) <> ''),
  CONSTRAINT communes_latitude_check CHECK (latitude BETWEEN -90 AND 90),
  CONSTRAINT communes_longitude_check CHECK (longitude BETWEEN -180 AND 180),
  CONSTRAINT communes_population_check CHECK (population >= 0)
);

CREATE INDEX communes_search_name_idx ON communes (search_name text_pattern_ops);

CREATE TRIGGER communes_set_updated_at
  BEFORE UPDATE ON communes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Down Migration
DROP TABLE communes;