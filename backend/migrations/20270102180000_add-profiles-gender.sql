-- Up Migration
-- Valeur par défaut : les profils existants restent valides (« non_precise »). Le choix est
-- obligatoire à l'inscription, exigé par l'API et non par la base.
ALTER TABLE profiles ADD COLUMN gender text NOT NULL DEFAULT 'non_precise';

ALTER TABLE profiles
  ADD CONSTRAINT profiles_gender_check CHECK (gender IN ('masculin', 'feminin', 'non_precise'));

-- Down Migration
ALTER TABLE profiles DROP COLUMN gender;