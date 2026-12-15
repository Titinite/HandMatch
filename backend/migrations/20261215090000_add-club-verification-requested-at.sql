-- Up Migration
ALTER TABLE clubs ADD COLUMN verification_requested_at timestamptz NOT NULL DEFAULT now();
UPDATE clubs SET verification_requested_at = created_at;

ALTER TABLE club_verification_events DROP CONSTRAINT club_verification_events_decision_check;
ALTER TABLE club_verification_events ADD CONSTRAINT club_verification_events_decision_check
  CHECK (decision IN ('verifie', 'refuse', 'modification_ffhb'));

-- Down Migration
DELETE FROM club_verification_events WHERE decision = 'modification_ffhb';
ALTER TABLE club_verification_events DROP CONSTRAINT club_verification_events_decision_check;
ALTER TABLE club_verification_events ADD CONSTRAINT club_verification_events_decision_check
  CHECK (decision IN ('verifie', 'refuse'));

ALTER TABLE clubs DROP COLUMN verification_requested_at;