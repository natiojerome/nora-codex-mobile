CREATE TABLE nora_runtime.sessions (
 id uuid PRIMARY KEY,workspace text NOT NULL,checkpoint jsonb,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE nora_runtime.missions (
 id uuid PRIMARY KEY,session_id uuid NOT NULL REFERENCES nora_runtime.sessions(id),workspace text NOT NULL,
 prompt text NOT NULL CHECK(length(btrim(prompt))>0),policy text NOT NULL CHECK(policy IN ('read-only','workspace-write')),
 max_attempts integer NOT NULL CHECK(max_attempts>0),attempt integer NOT NULL DEFAULT 0,
 status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','running','succeeded','failed','cancelled','needs_reconciliation')),
 version integer NOT NULL DEFAULT 1,cancel_requested boolean NOT NULL DEFAULT false,
 result text,error_code text,worker_id text,lease_token uuid,lease_until timestamptz,
 available_at timestamptz NOT NULL DEFAULT now(),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(status<>'running' OR (lease_token IS NOT NULL AND lease_until IS NOT NULL))
);
CREATE TABLE nora_runtime.attempts (
 mission_id uuid NOT NULL REFERENCES nora_runtime.missions(id),number integer NOT NULL,token uuid NOT NULL UNIQUE,
 status text NOT NULL,worker_id text NOT NULL,error_code text,
 started_at timestamptz NOT NULL DEFAULT now(),finished_at timestamptz,
 PRIMARY KEY(mission_id,number)
);
CREATE TABLE nora_runtime.events (
 sequence bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,mission_id uuid NOT NULL REFERENCES nora_runtime.missions(id),
 kind text NOT NULL,data jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE nora_runtime.requests (
 key uuid PRIMARY KEY,fingerprint text NOT NULL,mission_id uuid NOT NULL REFERENCES nora_runtime.missions(id)
);
CREATE INDEX mission_queue ON nora_runtime.missions(available_at,created_at,id) WHERE status='queued';
CREATE INDEX mission_session ON nora_runtime.missions(session_id);
CREATE UNIQUE INDEX active_workspace ON nora_runtime.missions(workspace) WHERE status='running';
CREATE UNIQUE INDEX active_session ON nora_runtime.missions(session_id) WHERE status='running';
CREATE INDEX mission_events ON nora_runtime.events(mission_id,sequence);

CREATE TABLE nora_runtime.settings(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),capacity integer NOT NULL CHECK(capacity>0));
INSERT INTO nora_runtime.settings(singleton,capacity) VALUES(true,2);
