CREATE TABLE nora_runtime.work_plans (
 id uuid PRIMARY KEY, profile_id uuid, scope_kind text NOT NULL CHECK(scope_kind IN ('project','conversation')),
 scope_key text NOT NULL, plan jsonb NOT NULL CHECK(jsonb_typeof(plan)='object'),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX work_plans_scope ON nora_runtime.work_plans(profile_id,scope_kind,scope_key,created_at DESC,id DESC);
CREATE TABLE nora_runtime.work_plan_revisions (
 plan_id uuid NOT NULL REFERENCES nora_runtime.work_plans(id), revision integer NOT NULL CHECK(revision>0),
 mission_id uuid NOT NULL REFERENCES nora_runtime.missions(id), plan jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(plan_id,revision)
);
ALTER TABLE nora_runtime.missions ADD COLUMN work_plan_id uuid REFERENCES nora_runtime.work_plans(id);
ALTER TABLE nora_runtime.work_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.work_plans FORCE ROW LEVEL SECURITY;
CREATE POLICY profile_work_plans ON nora_runtime.work_plans USING(nora_runtime.profile_visible(profile_id)) WITH CHECK(nora_runtime.profile_visible(profile_id));
ALTER TABLE nora_runtime.work_plan_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.work_plan_revisions FORCE ROW LEVEL SECURITY;
CREATE POLICY profile_work_plan_revisions ON nora_runtime.work_plan_revisions USING(EXISTS(SELECT 1 FROM nora_runtime.work_plans p WHERE p.id=plan_id));
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='nora_app') THEN
 GRANT SELECT,INSERT,UPDATE ON nora_runtime.work_plans TO nora_app;
 GRANT SELECT,INSERT ON nora_runtime.work_plan_revisions TO nora_app;
END IF; END $$;
