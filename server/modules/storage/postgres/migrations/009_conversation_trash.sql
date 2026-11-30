ALTER TABLE nora_runtime.sessions ADD COLUMN deleted_at timestamptz;
ALTER TABLE nora_runtime.shared_conversations ADD COLUMN locally_archived boolean NOT NULL DEFAULT false;
ALTER TABLE nora_runtime.shared_outbox DROP CONSTRAINT shared_outbox_part_check;
ALTER TABLE nora_runtime.shared_outbox ADD CONSTRAINT shared_outbox_part_check CHECK(part IN ('exchange','user','assistant','metadata','lifecycle'));
CREATE INDEX sessions_visible_recent ON nora_runtime.sessions(updated_at DESC,id DESC) WHERE deleted_at IS NULL;
