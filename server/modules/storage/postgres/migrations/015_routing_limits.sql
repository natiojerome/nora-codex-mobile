CREATE TABLE nora_runtime.routing_limits(account_id uuid PRIMARY KEY,version integer NOT NULL CHECK(version>0),api_attempts_per_day integer CHECK(api_attempts_per_day BETWEEN 0 AND 10000),allow_paid_routing boolean NOT NULL DEFAULT false,read_only_attempts integer NOT NULL DEFAULT 1 CHECK(read_only_attempts BETWEEN 1 AND 3));
CREATE TABLE nora_runtime.routing_reservations(mission_id uuid NOT NULL REFERENCES nora_runtime.missions(id) ON DELETE CASCADE,attempt integer NOT NULL,account_id uuid NOT NULL,day date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,PRIMARY KEY(mission_id,attempt));
CREATE INDEX routing_daily ON nora_runtime.routing_reservations(account_id,day);
CREATE TABLE nora_runtime.provider_cooldowns(account_id uuid NOT NULL,provider text NOT NULL,failures integer NOT NULL DEFAULT 0,until_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(account_id,provider));
ALTER TABLE nora_runtime.routing_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.routing_limits FORCE ROW LEVEL SECURITY;
CREATE POLICY routing_limits_owner ON nora_runtime.routing_limits USING(nora_runtime.profile_visible(account_id));
ALTER TABLE nora_runtime.routing_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.routing_reservations FORCE ROW LEVEL SECURITY;
CREATE POLICY routing_reservations_owner ON nora_runtime.routing_reservations USING(nora_runtime.profile_visible(account_id));
ALTER TABLE nora_runtime.provider_cooldowns ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.provider_cooldowns FORCE ROW LEVEL SECURITY;
CREATE POLICY provider_cooldowns_owner ON nora_runtime.provider_cooldowns USING(nora_runtime.profile_visible(account_id));
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='nora_app') THEN
 GRANT SELECT,INSERT,UPDATE ON nora_runtime.routing_limits,nora_runtime.provider_cooldowns TO nora_app;
 GRANT SELECT,INSERT ON nora_runtime.routing_reservations TO nora_app;
END IF; END $$;
