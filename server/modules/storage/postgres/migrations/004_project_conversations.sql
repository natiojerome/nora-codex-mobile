ALTER TABLE nora_runtime.sessions ADD COLUMN project jsonb;
ALTER TABLE nora_runtime.sessions ADD CONSTRAINT session_project_object CHECK(project IS NULL OR (jsonb_typeof(project)='object' AND project ?& ARRAY['id','accountId','name']));
CREATE INDEX sessions_project_recent ON nora_runtime.sessions ((project->>'id'),updated_at DESC,id DESC) WHERE project IS NOT NULL;
