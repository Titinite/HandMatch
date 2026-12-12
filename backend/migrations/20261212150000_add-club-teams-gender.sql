-- Up Migration
ALTER TABLE club_teams ADD COLUMN gender text NOT NULL DEFAULT 'mixte';
ALTER TABLE club_teams ALTER COLUMN gender DROP DEFAULT;
ALTER TABLE club_teams ADD CONSTRAINT club_teams_gender_check
  CHECK (gender IN ('masculin', 'feminin', 'mixte'));

-- Down Migration
ALTER TABLE club_teams DROP COLUMN gender;