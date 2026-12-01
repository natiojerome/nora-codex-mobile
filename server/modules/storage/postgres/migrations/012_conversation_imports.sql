CREATE TABLE nora_runtime.conversation_imports (
 session_id uuid PRIMARY KEY REFERENCES nora_runtime.sessions(id) ON DELETE CASCADE,
 account_id uuid NOT NULL, remote_id uuid NOT NULL, snapshot jsonb NOT NULL,
 UNIQUE(account_id,remote_id), CHECK(jsonb_typeof(snapshot)='object')
);
ALTER TABLE nora_runtime.conversation_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.conversation_imports FORCE ROW LEVEL SECURITY;
CREATE POLICY imported_owner ON nora_runtime.conversation_imports
 USING(nora_runtime.profile_visible(account_id) AND EXISTS(SELECT 1 FROM nora_runtime.sessions s WHERE s.id=session_id));
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='nora_app') THEN
 GRANT SELECT,INSERT ON nora_runtime.conversation_imports TO nora_app;
END IF; END $$;
