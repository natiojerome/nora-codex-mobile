CREATE TABLE nora_runtime.dev_team_operations (
 account_id uuid NOT NULL REFERENCES nora_runtime.dev_team_settings(account_id),
 key uuid NOT NULL, fingerprint text NOT NULL, version integer NOT NULL CHECK(version>0),
 PRIMARY KEY(account_id,key)
);
ALTER TABLE nora_runtime.dev_team_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.dev_team_operations FORCE ROW LEVEL SECURITY;
CREATE POLICY dev_team_operations_owner ON nora_runtime.dev_team_operations USING(nora_runtime.profile_visible(account_id));
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='nora_app') THEN
 GRANT SELECT,INSERT ON nora_runtime.dev_team_operations TO nora_app;
END IF; END $$;
