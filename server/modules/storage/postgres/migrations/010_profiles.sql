ALTER TABLE nora_runtime.sessions ADD COLUMN profile_id uuid DEFAULT nullif(current_setting('nora.profile',true),'')::uuid;
CREATE TABLE nora_runtime.profile_legacy(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), account_id uuid NOT NULL);
CREATE TABLE nora_runtime.profile_settings(account_id uuid PRIMARY KEY, default_policy text NOT NULL DEFAULT 'read-only' CHECK(default_policy IN ('read-only','workspace-write','yolo')));
CREATE FUNCTION nora_runtime.profile_visible(owner_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,nora_runtime AS $$
 SELECT nullif(current_setting('nora.profile',true),'') IS NULL OR COALESCE(owner_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton))=nullif(current_setting('nora.profile',true),'')::uuid
$$;
ALTER TABLE nora_runtime.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.sessions FORCE ROW LEVEL SECURITY;
CREATE POLICY profile_sessions ON nora_runtime.sessions USING(nora_runtime.profile_visible(profile_id)) WITH CHECK(nora_runtime.profile_visible(profile_id));
ALTER TABLE nora_runtime.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.missions FORCE ROW LEVEL SECURITY;
CREATE POLICY profile_missions ON nora_runtime.missions USING(EXISTS(SELECT 1 FROM nora_runtime.sessions s WHERE s.id=session_id));
ALTER TABLE nora_runtime.requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.requests FORCE ROW LEVEL SECURITY;
CREATE POLICY profile_requests ON nora_runtime.requests USING(EXISTS(SELECT 1 FROM nora_runtime.missions m WHERE m.id=mission_id));
ALTER TABLE nora_runtime.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.events FORCE ROW LEVEL SECURITY;
CREATE POLICY profile_events ON nora_runtime.events USING(EXISTS(SELECT 1 FROM nora_runtime.missions m WHERE m.id=mission_id));
ALTER TABLE nora_runtime.attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.attempts FORCE ROW LEVEL SECURITY;
CREATE POLICY profile_attempts ON nora_runtime.attempts USING(EXISTS(SELECT 1 FROM nora_runtime.missions m WHERE m.id=mission_id));
ALTER TABLE nora_runtime.shared_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.shared_conversations FORCE ROW LEVEL SECURITY;
CREATE POLICY profile_shared ON nora_runtime.shared_conversations USING(EXISTS(SELECT 1 FROM nora_runtime.sessions s WHERE s.id=session_id));
ALTER TABLE nora_runtime.shared_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.shared_outbox FORCE ROW LEVEL SECURITY;
CREATE POLICY profile_outbox ON nora_runtime.shared_outbox USING(EXISTS(SELECT 1 FROM nora_runtime.sessions s WHERE s.id=session_id));

DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='nora_app') THEN
  GRANT SELECT,INSERT ON nora_runtime.profile_legacy TO nora_app;
  GRANT SELECT,INSERT,UPDATE ON nora_runtime.profile_settings TO nora_app;
 END IF;
END $$;
