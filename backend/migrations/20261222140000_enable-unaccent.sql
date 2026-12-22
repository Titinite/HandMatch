-- Up Migration
-- Recherche des clubs insensible aux accents (« begles » trouve « Bègles »).
CREATE EXTENSION IF NOT EXISTS unaccent;

-- Down Migration
DROP EXTENSION unaccent;