CREATE TABLE nora_runtime.context_summaries (
 session_id uuid NOT NULL REFERENCES nora_runtime.sessions(id),
 revision integer NOT NULL CHECK(revision>0), mission_id uuid NOT NULL REFERENCES nora_runtime.missions(id),
 content jsonb NOT NULL CHECK(jsonb_typeof(content)='object'), created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(session_id,revision)
);
CREATE TABLE nora_runtime.context_artifacts (
 id uuid PRIMARY KEY, session_id uuid NOT NULL REFERENCES nora_runtime.sessions(id),
 mission_id uuid NOT NULL REFERENCES nora_runtime.missions(id), key text NOT NULL,
 body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(mission_id,key)
);
CREATE INDEX context_artifacts_session ON nora_runtime.context_artifacts(session_id,created_at);
ALTER TABLE nora_runtime.context_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.context_summaries FORCE ROW LEVEL SECURITY;
CREATE POLICY session_context_summaries ON nora_runtime.context_summaries USING(EXISTS(SELECT 1 FROM nora_runtime.sessions s WHERE s.id=session_id AND s.deleted_at IS NULL)) WITH CHECK(EXISTS(SELECT 1 FROM nora_runtime.sessions s WHERE s.id=session_id AND s.deleted_at IS NULL));
ALTER TABLE nora_runtime.context_artifacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.context_artifacts FORCE ROW LEVEL SECURITY;
CREATE POLICY session_context_artifacts ON nora_runtime.context_artifacts USING(EXISTS(SELECT 1 FROM nora_runtime.sessions s WHERE s.id=session_id AND s.deleted_at IS NULL)) WITH CHECK(EXISTS(SELECT 1 FROM nora_runtime.sessions s WHERE s.id=session_id AND s.deleted_at IS NULL));
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='nora_app') THEN
 GRANT SELECT,INSERT ON nora_runtime.context_summaries,nora_runtime.context_artifacts TO nora_app;
END IF; END $$;
