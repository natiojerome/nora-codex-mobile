CREATE TABLE nora_runtime.automations(
 id uuid PRIMARY KEY,account_id uuid NOT NULL,version integer NOT NULL CHECK(version>0),
 definition jsonb NOT NULL,workspace text NOT NULL,next_at timestamptz NOT NULL,
 active boolean NOT NULL,archived boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX automations_due ON nora_runtime.automations(next_at) WHERE active AND NOT archived;
CREATE TABLE nora_runtime.automation_runs(
 id uuid PRIMARY KEY,task_id uuid NOT NULL REFERENCES nora_runtime.automations(id),
 account_id uuid NOT NULL,version integer NOT NULL,definition jsonb NOT NULL,
 scheduled_at timestamptz NOT NULL,status text NOT NULL CHECK(status IN('pending','dispatched','skipped','blocked')),
 reason text,mission_id uuid REFERENCES nora_runtime.missions(id),manual_key uuid,
 dispatch_checked_at timestamptz NOT NULL DEFAULT '-infinity',
 seen_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(task_id,manual_key)
);
CREATE UNIQUE INDEX automation_scheduled ON nora_runtime.automation_runs(task_id,scheduled_at) WHERE manual_key IS NULL;
CREATE INDEX automation_pending ON nora_runtime.automation_runs(created_at) WHERE status='pending';
ALTER TABLE nora_runtime.missions ADD COLUMN automation_run_id uuid UNIQUE REFERENCES nora_runtime.automation_runs(id), ADD COLUMN script_id text CHECK(script_id IS NULL OR script_id='workspace-summary');
ALTER TABLE nora_runtime.automations ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.automations FORCE ROW LEVEL SECURITY;
CREATE POLICY automations_owner ON nora_runtime.automations USING(nora_runtime.profile_visible(account_id));
ALTER TABLE nora_runtime.automation_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.automation_runs FORCE ROW LEVEL SECURITY;
CREATE POLICY automation_runs_owner ON nora_runtime.automation_runs USING(nora_runtime.profile_visible(account_id));
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='nora_app') THEN
 GRANT SELECT,INSERT,UPDATE ON nora_runtime.automations,nora_runtime.automation_runs TO nora_app;
END IF; END $$;
