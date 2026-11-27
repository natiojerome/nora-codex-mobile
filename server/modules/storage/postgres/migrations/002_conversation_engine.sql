ALTER TABLE nora_runtime.missions ADD COLUMN engine jsonb, ADD COLUMN display_prompt text;
CREATE INDEX missions_session_history ON nora_runtime.missions(session_id,created_at DESC,id DESC);
