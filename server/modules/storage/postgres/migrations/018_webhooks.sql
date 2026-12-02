CREATE TABLE nora_runtime.webhook_sources(
 id uuid PRIMARY KEY,account_id uuid NOT NULL,version integer NOT NULL CHECK(version>0),definition jsonb NOT NULL,
 key_version integer NOT NULL DEFAULT 0,key_operation uuid,key_expected_version integer,
 minute timestamptz,minute_count integer NOT NULL DEFAULT 0
);
CREATE TABLE nora_runtime.webhook_daily(account_id uuid PRIMARY KEY,day date NOT NULL,count integer NOT NULL);
CREATE TABLE nora_runtime.webhook_receipts(
 id uuid PRIMARY KEY,source_id uuid NOT NULL REFERENCES nora_runtime.webhook_sources(id),account_id uuid NOT NULL,
 external_id text NOT NULL,fingerprint text NOT NULL,event_type text NOT NULL,resource_id text,event_id uuid,
 status text NOT NULL CHECK(status IN('received','ignored')),reason text,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(source_id,external_id)
);
CREATE INDEX webhook_recent ON nora_runtime.webhook_receipts(source_id,created_at DESC);
CREATE INDEX webhook_fingerprint ON nora_runtime.webhook_receipts(source_id,fingerprint);
ALTER TABLE nora_runtime.domain_events ALTER COLUMN mission_id DROP NOT NULL,ALTER COLUMN mission_version DROP NOT NULL,ALTER COLUMN session_id DROP NOT NULL;
ALTER TABLE nora_runtime.domain_events ADD COLUMN webhook_source_id uuid REFERENCES nora_runtime.webhook_sources(id),
 ADD COLUMN webhook_version integer,ADD COLUMN webhook_type text,ADD COLUMN webhook_resource_id text;
ALTER TABLE nora_runtime.webhook_receipts ADD FOREIGN KEY(event_id) REFERENCES nora_runtime.domain_events(id);
ALTER TABLE nora_runtime.webhook_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.webhook_sources FORCE ROW LEVEL SECURITY;
CREATE POLICY webhook_sources_owner ON nora_runtime.webhook_sources USING(nora_runtime.profile_visible(account_id));
ALTER TABLE nora_runtime.webhook_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.webhook_daily FORCE ROW LEVEL SECURITY;
CREATE POLICY webhook_daily_owner ON nora_runtime.webhook_daily USING(nora_runtime.profile_visible(account_id));
ALTER TABLE nora_runtime.webhook_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.webhook_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY webhook_receipts_owner ON nora_runtime.webhook_receipts USING(nora_runtime.profile_visible(account_id));
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='nora_app') THEN
 GRANT SELECT,INSERT,UPDATE ON nora_runtime.webhook_sources,nora_runtime.webhook_daily,nora_runtime.webhook_receipts TO nora_app;
END IF;END $$;
