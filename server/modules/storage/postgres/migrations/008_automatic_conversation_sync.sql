ALTER TABLE nora_runtime.shared_conversations ADD COLUMN automatic boolean NOT NULL DEFAULT false;
ALTER TABLE nora_runtime.shared_outbox ADD COLUMN part text NOT NULL DEFAULT 'exchange' CHECK(part IN ('exchange','user','assistant','metadata'));
ALTER TABLE nora_runtime.shared_outbox ADD COLUMN metadata jsonb;
ALTER TABLE nora_runtime.shared_outbox DROP CONSTRAINT shared_outbox_mission_id_key;
CREATE UNIQUE INDEX shared_outbox_mission_part ON nora_runtime.shared_outbox(mission_id,part) WHERE mission_id IS NOT NULL;
ALTER TABLE nora_runtime.shared_outbox DROP CONSTRAINT shared_outbox_method_check;
ALTER TABLE nora_runtime.shared_outbox ADD CONSTRAINT shared_outbox_method_check CHECK(method IN ('conversations_create','conversations_append','conversations_turn_start','conversations_turn_finish','conversations_get','conversations_update'));
