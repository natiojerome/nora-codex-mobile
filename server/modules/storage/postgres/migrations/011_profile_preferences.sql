CREATE TABLE nora_runtime.profile_ui(account_id uuid PRIMARY KEY,version integer NOT NULL CHECK(version>0),data jsonb NOT NULL);
CREATE TABLE nora_runtime.profile_ui_operations(account_id uuid NOT NULL REFERENCES nora_runtime.profile_ui(account_id),key uuid NOT NULL,fingerprint text NOT NULL,PRIMARY KEY(account_id,key));
ALTER TABLE nora_runtime.profile_ui ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.profile_ui FORCE ROW LEVEL SECURITY;
CREATE POLICY profile_ui_owner ON nora_runtime.profile_ui USING(nora_runtime.profile_visible(account_id));
ALTER TABLE nora_runtime.profile_ui_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.profile_ui_operations FORCE ROW LEVEL SECURITY;
CREATE POLICY profile_ui_ops_owner ON nora_runtime.profile_ui_operations USING(nora_runtime.profile_visible(account_id));
CREATE TABLE nora_runtime.profile_ui_deleted_prompts(account_id uuid NOT NULL REFERENCES nora_runtime.profile_ui(account_id),id uuid NOT NULL,PRIMARY KEY(account_id,id));
ALTER TABLE nora_runtime.profile_ui_deleted_prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.profile_ui_deleted_prompts FORCE ROW LEVEL SECURITY;
CREATE POLICY profile_ui_deleted_owner ON nora_runtime.profile_ui_deleted_prompts USING(nora_runtime.profile_visible(account_id));
CREATE TABLE nora_runtime.profile_ui_cache_origin(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),account_id uuid NOT NULL);
INSERT INTO nora_runtime.profile_ui_cache_origin(singleton,account_id) SELECT true,account_id FROM nora_runtime.profile_legacy WHERE singleton;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='nora_app') THEN
 GRANT SELECT ON nora_runtime.profile_ui_cache_origin TO nora_app;
 GRANT SELECT,INSERT,UPDATE ON nora_runtime.profile_ui TO nora_app;
 GRANT SELECT,INSERT ON nora_runtime.profile_ui_deleted_prompts,nora_runtime.profile_ui_operations TO nora_app;
END IF; END $$;
