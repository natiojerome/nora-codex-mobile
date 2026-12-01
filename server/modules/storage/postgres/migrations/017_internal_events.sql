ALTER TABLE nora_runtime.automations ALTER COLUMN next_at DROP NOT NULL;
CREATE TABLE nora_runtime.event_roots(id uuid PRIMARY KEY,account_id uuid NOT NULL,runs integer NOT NULL DEFAULT 0 CHECK(runs BETWEEN 0 AND 20));
CREATE TABLE nora_runtime.domain_events(
 id uuid PRIMARY KEY,account_id uuid NOT NULL,mission_id uuid NOT NULL REFERENCES nora_runtime.missions(id),mission_version integer NOT NULL,
 session_id uuid NOT NULL,task_id uuid,root_id uuid NOT NULL REFERENCES nora_runtime.event_roots(id),
 task_path uuid[] NOT NULL DEFAULT '{}',status text NOT NULL CHECK(status IN('succeeded','failed','cancelled')),attempt integer NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),processed_at timestamptz,UNIQUE(mission_id,mission_version)
);
CREATE INDEX domain_events_pending ON nora_runtime.domain_events(created_at,id) WHERE processed_at IS NULL;
CREATE TABLE nora_runtime.event_rules(
 id uuid PRIMARY KEY,account_id uuid NOT NULL,version integer NOT NULL CHECK(version>0),definition jsonb NOT NULL,
 armed_at timestamptz NOT NULL DEFAULT clock_timestamp(),last_triggered_at timestamptz
);
CREATE TABLE nora_runtime.event_deliveries(
 event_id uuid NOT NULL REFERENCES nora_runtime.domain_events(id),rule_id uuid NOT NULL REFERENCES nora_runtime.event_rules(id),
 account_id uuid NOT NULL,rule_version integer NOT NULL,status text NOT NULL CHECK(status IN('enqueued','ignored')),
 reason text,run_id uuid REFERENCES nora_runtime.automation_runs(id),created_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(event_id,rule_id)
);
ALTER TABLE nora_runtime.automation_runs ADD COLUMN source_event_id uuid REFERENCES nora_runtime.domain_events(id),
 ADD COLUMN event_rule_id uuid REFERENCES nora_runtime.event_rules(id),ADD COLUMN event_rule_version integer,
 ADD COLUMN task_path uuid[] NOT NULL DEFAULT '{}',ADD COLUMN causal_root_id uuid REFERENCES nora_runtime.event_roots(id);
DROP INDEX nora_runtime.automation_scheduled;
CREATE UNIQUE INDEX automation_scheduled ON nora_runtime.automation_runs(task_id,scheduled_at) WHERE manual_key IS NULL AND source_event_id IS NULL;
CREATE UNIQUE INDEX automation_event_once ON nora_runtime.automation_runs(task_id,source_event_id) WHERE source_event_id IS NOT NULL;
CREATE UNIQUE INDEX automation_root_task_once ON nora_runtime.automation_runs(causal_root_id,task_id) WHERE causal_root_id IS NOT NULL;
CREATE FUNCTION nora_runtime.emit_mission_completion() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE owner_id uuid; root_id uuid; task_id uuid; lineage uuid[]; event_id uuid;
BEGIN
 IF NEW.status NOT IN('succeeded','failed','cancelled') OR OLD.status=NEW.status OR NEW.delegation_parent IS NOT NULL THEN RETURN NEW; END IF;
 SELECT COALESCE(s.profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton)) INTO owner_id FROM nora_runtime.sessions s WHERE s.id=NEW.session_id;
 IF owner_id IS NULL THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('nora-events-v1',0));
 event_id:=gen_random_uuid();lineage:='{}';
 IF NEW.automation_run_id IS NOT NULL THEN
  SELECT r.causal_root_id,r.task_id,r.task_path INTO root_id,task_id,lineage FROM nora_runtime.automation_runs r WHERE r.id=NEW.automation_run_id;
  lineage:=COALESCE(lineage,'{}')||task_id;
 END IF;
 root_id:=COALESCE(root_id,event_id);
 INSERT INTO nora_runtime.event_roots(id,account_id) VALUES(root_id,owner_id) ON CONFLICT DO NOTHING;
 INSERT INTO nora_runtime.domain_events(id,account_id,mission_id,mission_version,session_id,task_id,root_id,task_path,status,attempt)
 VALUES(event_id,owner_id,NEW.id,NEW.version,NEW.session_id,task_id,root_id,COALESCE(lineage,'{}'),NEW.status,NEW.attempt) ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER mission_completion_event AFTER UPDATE OF status ON nora_runtime.missions FOR EACH ROW EXECUTE FUNCTION nora_runtime.emit_mission_completion();
ALTER TABLE nora_runtime.event_roots ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.event_roots FORCE ROW LEVEL SECURITY;
CREATE POLICY event_roots_owner ON nora_runtime.event_roots USING(nora_runtime.profile_visible(account_id));
ALTER TABLE nora_runtime.domain_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.domain_events FORCE ROW LEVEL SECURITY;
CREATE POLICY domain_events_owner ON nora_runtime.domain_events USING(nora_runtime.profile_visible(account_id));
ALTER TABLE nora_runtime.event_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.event_rules FORCE ROW LEVEL SECURITY;
CREATE POLICY event_rules_owner ON nora_runtime.event_rules USING(nora_runtime.profile_visible(account_id));
ALTER TABLE nora_runtime.event_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.event_deliveries FORCE ROW LEVEL SECURITY;
CREATE POLICY event_deliveries_owner ON nora_runtime.event_deliveries USING(nora_runtime.profile_visible(account_id));
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='nora_app') THEN
 GRANT SELECT,INSERT,UPDATE ON nora_runtime.event_roots,nora_runtime.domain_events,nora_runtime.event_rules,nora_runtime.event_deliveries TO nora_app;
END IF; END $$;
