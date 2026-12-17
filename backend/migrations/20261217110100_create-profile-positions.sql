-- Up Migration
CREATE TABLE profile_positions (
  profile_id uuid NOT NULL,
  position text NOT NULL,
  CONSTRAINT profile_positions_pkey PRIMARY KEY (profile_id, position),
  CONSTRAINT profile_positions_profile_id_fkey FOREIGN KEY (profile_id)
    REFERENCES profiles (id) ON DELETE CASCADE,
  CONSTRAINT profile_positions_position_check CHECK (
    position IN (
      'gardien', 'ailier_gauche', 'ailier_droit', 'arriere_gauche',
      'arriere_droit', 'demi_centre', 'pivot'
    )
  )
);

-- Down Migration
DROP TABLE profile_positions;