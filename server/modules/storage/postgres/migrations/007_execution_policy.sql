ALTER TABLE nora_runtime.missions DROP CONSTRAINT missions_policy_check;
ALTER TABLE nora_runtime.missions ADD CONSTRAINT missions_policy_check CHECK(policy IN ('read-only','workspace-write','yolo'));
ALTER TABLE nora_runtime.sessions ADD COLUMN policy text CHECK(policy IS NULL OR policy IN ('read-only','workspace-write','yolo'));
ALTER TABLE nora_runtime.settings ADD COLUMN default_policy text NOT NULL DEFAULT 'read-only' CHECK(default_policy IN ('read-only','workspace-write','yolo'));
