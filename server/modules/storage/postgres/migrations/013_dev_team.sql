ALTER TABLE nora_runtime.sessions ADD COLUMN internal boolean NOT NULL DEFAULT false;
ALTER TABLE nora_runtime.missions ADD COLUMN delegation_parent uuid REFERENCES nora_runtime.missions(id);
ALTER TABLE nora_runtime.missions ADD COLUMN specialist jsonb;
ALTER TABLE nora_runtime.missions ADD COLUMN delegation_phase text CHECK(delegation_phase IN ('planned','waiting','ready'));
ALTER TABLE nora_runtime.missions ADD COLUMN delegation_plan jsonb;
ALTER TABLE nora_runtime.missions ADD CONSTRAINT delegation_child_identity CHECK((delegation_parent IS NULL)=(specialist IS NULL));
ALTER TABLE nora_runtime.missions ADD CONSTRAINT delegation_no_self CHECK(delegation_parent IS DISTINCT FROM id);
CREATE INDEX delegation_children ON nora_runtime.missions(delegation_parent) WHERE delegation_parent IS NOT NULL;
CREATE INDEX delegation_waiting ON nora_runtime.missions(id) WHERE delegation_phase='waiting';
