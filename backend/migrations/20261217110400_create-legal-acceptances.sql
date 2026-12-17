-- Up Migration
CREATE TABLE legal_acceptances (
  user_id uuid NOT NULL,
  document text NOT NULL,
  version text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT legal_acceptances_pkey PRIMARY KEY (user_id, document, version),
  CONSTRAINT legal_acceptances_user_id_fkey FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT legal_acceptances_document_check CHECK (document IN ('cgu', 'privacy')),
  CONSTRAINT legal_acceptances_version_check CHECK (btrim(version) <> '')
);

-- Down Migration
DROP TABLE legal_acceptances;