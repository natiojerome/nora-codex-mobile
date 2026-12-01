CREATE TABLE nora_runtime.dev_team_settings (
 account_id uuid PRIMARY KEY, version integer NOT NULL CHECK(version>0), overrides jsonb NOT NULL DEFAULT '{}'
);
ALTER TABLE nora_runtime.dev_team_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.dev_team_settings FORCE ROW LEVEL SECURITY;
CREATE POLICY dev_team_owner ON nora_runtime.dev_team_settings USING(nora_runtime.profile_visible(account_id));
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='nora_app') THEN
 GRANT SELECT,INSERT,UPDATE ON nora_runtime.dev_team_settings TO nora_app;
END IF; END $$;
