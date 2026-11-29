CREATE TABLE nora_runtime.shared_conversations (
 session_id uuid PRIMARY KEY REFERENCES nora_runtime.sessions(id) ON DELETE CASCADE,
 account_id uuid NOT NULL, enabled boolean NOT NULL, title text NOT NULL, project_ref jsonb,
 remote_id uuid, published integer NOT NULL DEFAULT 0, last_sequence integer NOT NULL DEFAULT 0,
 last_published_at timestamptz, error text, failures integer NOT NULL DEFAULT 0,
 next_at timestamptz NOT NULL DEFAULT now(), lease_token uuid, lease_until timestamptz,
 UNIQUE(account_id,remote_id), CHECK(published>=0 AND last_sequence>=0)
);
CREATE TABLE nora_runtime.shared_outbox (
 id uuid PRIMARY KEY, session_id uuid NOT NULL REFERENCES nora_runtime.shared_conversations(session_id) ON DELETE CASCADE,
 mission_id uuid REFERENCES nora_runtime.missions(id), method text NOT NULL,
 args jsonb NOT NULL, answer text, expected_sequence integer NOT NULL DEFAULT 0,
 done boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(mission_id), CHECK(jsonb_typeof(args)='object'),
 CHECK(method IN ('conversations_create','conversations_append','conversations_turn_start','conversations_turn_finish'))
);
CREATE UNIQUE INDEX shared_outbox_pending ON nora_runtime.shared_outbox(session_id) WHERE NOT done;
CREATE INDEX shared_publication_due ON nora_runtime.shared_conversations(next_at) WHERE enabled;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='nora_app') THEN
  GRANT SELECT,INSERT,UPDATE ON nora_runtime.shared_conversations,nora_runtime.shared_outbox TO nora_app;
 END IF;
END $$;
