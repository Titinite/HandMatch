-- Up Migration
-- Nullable : les clubs créés avant le référentiel n'ont pas de commune ; l'API l'exige pour les nouveaux.
ALTER TABLE clubs ADD COLUMN commune_id uuid;
ALTER TABLE clubs ADD CONSTRAINT clubs_commune_id_fkey FOREIGN KEY (commune_id)
  REFERENCES communes (id);
CREATE INDEX clubs_commune_id_idx ON clubs (commune_id);

-- Down Migration
DROP INDEX clubs_commune_id_idx;
ALTER TABLE clubs DROP CONSTRAINT clubs_commune_id_fkey;
ALTER TABLE clubs DROP COLUMN commune_id;