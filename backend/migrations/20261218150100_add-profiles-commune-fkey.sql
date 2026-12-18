-- Up Migration
-- La colonne existe depuis HM-35 ; la contrainte attendait le référentiel des communes.
ALTER TABLE profiles ADD CONSTRAINT profiles_commune_id_fkey FOREIGN KEY (commune_id)
  REFERENCES communes (id);

-- Down Migration
ALTER TABLE profiles DROP CONSTRAINT profiles_commune_id_fkey;