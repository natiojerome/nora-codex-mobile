ALTER TABLE nora_runtime.missions ADD COLUMN persona jsonb;
ALTER TABLE nora_runtime.missions ADD CONSTRAINT mission_persona_object CHECK (persona IS NULL OR jsonb_typeof(persona)='object');
