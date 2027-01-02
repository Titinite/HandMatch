-- Up Migration
-- Libellé libre de la fonction « autre » ; l'API exige sa présence avec « autre » et l'efface sinon.
ALTER TABLE profiles ADD COLUMN other_function_label text;

ALTER TABLE profiles
  ADD CONSTRAINT profiles_other_function_label_check CHECK (
    other_function_label IS NULL
    OR (btrim(other_function_label) <> '' AND char_length(other_function_label) <= 60)
  );

CREATE TABLE profile_functions (
  profile_id uuid NOT NULL,
  function_code text NOT NULL,
  CONSTRAINT profile_functions_pkey PRIMARY KEY (profile_id, function_code),
  CONSTRAINT profile_functions_profile_id_fkey FOREIGN KEY (profile_id)
    REFERENCES profiles (id) ON DELETE CASCADE,
  -- Mêmes codes que STAFF_FUNCTION_CODES (backend/src/domain/profile-staff.ts).
  CONSTRAINT profile_functions_function_code_check CHECK (
    function_code IN (
      'entraineur_principal', 'entraineur_adjoint', 'entraineur_gardiens',
      'preparateur_physique', 'arbitre', 'dirigeant', 'table_de_marque',
      'soigneur', 'accompagnateur', 'autre'
    )
  )
);
CREATE INDEX profile_functions_function_code_idx ON profile_functions (function_code);

CREATE TABLE profile_age_categories (
  profile_id uuid NOT NULL,
  category text NOT NULL,
  CONSTRAINT profile_age_categories_pkey PRIMARY KEY (profile_id, category),
  CONSTRAINT profile_age_categories_profile_id_fkey FOREIGN KEY (profile_id)
    REFERENCES profiles (id) ON DELETE CASCADE,
  CONSTRAINT profile_age_categories_category_check CHECK (
    category IN ('baby_hand', 'u9', 'u11', 'u13', 'u15', 'u18', 'seniors')
  )
);
CREATE INDEX profile_age_categories_category_idx ON profile_age_categories (category);

CREATE TABLE profile_availability_slots (
  profile_id uuid NOT NULL,
  slot text NOT NULL,
  CONSTRAINT profile_availability_slots_pkey PRIMARY KEY (profile_id, slot),
  CONSTRAINT profile_availability_slots_profile_id_fkey FOREIGN KEY (profile_id)
    REFERENCES profiles (id) ON DELETE CASCADE,
  CONSTRAINT profile_availability_slots_slot_check CHECK (
    slot IN ('soirs_semaine', 'mercredi', 'weekend')
  )
);
CREATE INDEX profile_availability_slots_slot_idx ON profile_availability_slots (slot);

CREATE TABLE profile_qualifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL,
  title text NOT NULL,
  year integer,
  CONSTRAINT profile_qualifications_profile_id_fkey FOREIGN KEY (profile_id)
    REFERENCES profiles (id) ON DELETE CASCADE,
  CONSTRAINT profile_qualifications_title_check CHECK (
    btrim(title) <> '' AND char_length(title) <= 100
  ),
  -- Bornes de sécurité : l'API refuse une année future.
  CONSTRAINT profile_qualifications_year_check CHECK (year IS NULL OR year BETWEEN 1950 AND 2100)
);
CREATE INDEX profile_qualifications_profile_id_idx ON profile_qualifications (profile_id);

-- Down Migration
DROP TABLE profile_qualifications;
DROP TABLE profile_availability_slots;
DROP TABLE profile_age_categories;
DROP TABLE profile_functions;
ALTER TABLE profiles DROP COLUMN other_function_label;