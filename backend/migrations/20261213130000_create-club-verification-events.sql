-- Up Migration
CREATE TABLE club_verification_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL,
  reviewed_by uuid,
  decision text NOT NULL,
  previous_status text NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT club_verification_events_club_id_fkey FOREIGN KEY (club_id)
    REFERENCES clubs (id) ON DELETE CASCADE,
  CONSTRAINT club_verification_events_reviewed_by_fkey FOREIGN KEY (reviewed_by)
    REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT club_verification_events_decision_check CHECK (decision IN ('verifie', 'refuse')),
  CONSTRAINT club_verification_events_previous_status_check CHECK (
    previous_status IN ('en_attente', 'verifie', 'refuse', 'suspendu')
  ),
  CONSTRAINT club_verification_events_note_check CHECK (
    decision <> 'refuse' OR btrim(coalesce(note, '')) <> ''
  )
);

CREATE INDEX club_verification_events_club_id_created_at_idx
  ON club_verification_events (club_id, created_at);

-- Down Migration
DROP TABLE club_verification_events;