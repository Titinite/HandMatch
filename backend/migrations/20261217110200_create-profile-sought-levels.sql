-- Up Migration
CREATE TABLE profile_sought_levels (
  profile_id uuid NOT NULL,
  level text NOT NULL,
  CONSTRAINT profile_sought_levels_pkey PRIMARY KEY (profile_id, level),
  CONSTRAINT profile_sought_levels_profile_id_fkey FOREIGN KEY (profile_id)
    REFERENCES profiles (id) ON DELETE CASCADE,
  -- Mêmes codes que CLUB_LEVEL_CODES (backend/src/domain/club-levels.ts), vérifiés par un test.
  CONSTRAINT profile_sought_levels_level_check CHECK (
    level IN (
      'nationale_1', 'nationale_2', 'nationale_3', 'prenationale', 'regionale_1',
      'regionale_2', 'departementale', 'u18', 'u15', 'u13', 'u11', 'loisir'
    )
  )
);

-- Down Migration
DROP TABLE profile_sought_levels;