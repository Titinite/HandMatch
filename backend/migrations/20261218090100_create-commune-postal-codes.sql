-- Up Migration
CREATE TABLE commune_postal_codes (
  commune_id uuid NOT NULL,
  postal_code text NOT NULL,
  CONSTRAINT commune_postal_codes_pkey PRIMARY KEY (commune_id, postal_code),
  CONSTRAINT commune_postal_codes_commune_id_fkey FOREIGN KEY (commune_id)
    REFERENCES communes (id) ON DELETE CASCADE,
  CONSTRAINT commune_postal_codes_postal_code_check CHECK (postal_code ~ '^[0-9]{5}$')
);

CREATE INDEX commune_postal_codes_postal_code_idx
  ON commune_postal_codes (postal_code text_pattern_ops);

-- Down Migration
DROP TABLE commune_postal_codes;