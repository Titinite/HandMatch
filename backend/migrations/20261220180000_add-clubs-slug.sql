-- Up Migration
-- Identifiant de lecture de l'URL publique (« as-handball-exemple »). Fixé à la création : il ne
-- change pas quand le club est renommé, pour que les liens partagés restent valables.
ALTER TABLE clubs ADD COLUMN slug text;
-- Clubs existants (données de développement) : slug provisoire, aucune donnée de production à ce stade.
UPDATE clubs SET slug = 'club-' || left(id::text, 8);
ALTER TABLE clubs ALTER COLUMN slug SET NOT NULL;
ALTER TABLE clubs ADD CONSTRAINT clubs_slug_key UNIQUE (slug);
ALTER TABLE clubs ADD CONSTRAINT clubs_slug_check CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- Down Migration
ALTER TABLE clubs DROP COLUMN slug;