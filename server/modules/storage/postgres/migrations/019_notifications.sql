CREATE TABLE nora_runtime.notification_preferences(account_id uuid PRIMARY KEY,version integer NOT NULL,value jsonb NOT NULL);
CREATE TABLE nora_runtime.notifications(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),seq bigserial UNIQUE,account_id uuid NOT NULL,
 mission_id uuid REFERENCES nora_runtime.missions(id),session_id uuid REFERENCES nora_runtime.sessions(id),
 kind text NOT NULL CHECK(kind IN('completed','failed','attention','test')),test_browser text,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),read_at timestamptz,UNIQUE(mission_id,kind)
);
CREATE INDEX notifications_owner ON nora_runtime.notifications(account_id,seq DESC);
CREATE TABLE nora_runtime.push_subscriptions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),account_id uuid NOT NULL,browser_hash text NOT NULL,endpoint_hash text UNIQUE NOT NULL,
 definition jsonb NOT NULL,expires_at timestamptz NOT NULL,active boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE nora_runtime.push_deliveries(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),account_id uuid NOT NULL,notification_id uuid NOT NULL REFERENCES nora_runtime.notifications(id),
 subscription_id uuid NOT NULL REFERENCES nora_runtime.push_subscriptions(id),status text NOT NULL DEFAULT 'pending',
 attempt integer NOT NULL DEFAULT 0,available_at timestamptz NOT NULL DEFAULT now(),lease_until timestamptz,token uuid,
 created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(notification_id,subscription_id),
 CHECK(status IN('pending','sending','accepted','skipped','rejected','expired'))
);
CREATE INDEX push_pending ON nora_runtime.push_deliveries(available_at) WHERE status IN('pending','sending');
CREATE FUNCTION nora_runtime.emit_notification() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE owner_id uuid; category text; nid uuid; pref jsonb; task_notify boolean;
BEGIN
 IF OLD.status=NEW.status OR NEW.delegation_parent IS NOT NULL OR NEW.status NOT IN('succeeded','failed','needs_reconciliation') THEN RETURN NEW;END IF;
 SELECT COALESCE(s.profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton)) INTO owner_id
 FROM nora_runtime.sessions s WHERE s.id=NEW.session_id AND NOT s.internal AND s.deleted_at IS NULL;
 IF owner_id IS NULL THEN RETURN NEW;END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('notifications:'||owner_id::text,0));
 IF NEW.automation_run_id IS NOT NULL THEN
  SELECT COALESCE((definition->>'notify')::boolean,false) INTO task_notify FROM nora_runtime.automation_runs WHERE id=NEW.automation_run_id;
  IF NOT COALESCE(task_notify,false) THEN RETURN NEW;END IF;
 END IF;
 category:=CASE NEW.status WHEN 'succeeded' THEN 'completed' WHEN 'failed' THEN 'failed' ELSE 'attention' END;
 SELECT value INTO pref FROM nora_runtime.notification_preferences WHERE account_id=owner_id;
 IF NOT COALESCE((pref->>category)::boolean,true) THEN RETURN NEW;END IF;
 INSERT INTO nora_runtime.notifications(account_id,mission_id,session_id,kind) VALUES(owner_id,NEW.id,NEW.session_id,category) ON CONFLICT DO NOTHING RETURNING id INTO nid;
 IF nid IS NOT NULL AND COALESCE((pref->>'pushEnabled')::boolean,false) THEN
  INSERT INTO nora_runtime.push_deliveries(account_id,notification_id,subscription_id)
  SELECT owner_id,nid,id FROM nora_runtime.push_subscriptions WHERE account_id=owner_id AND active AND expires_at>now() ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER mission_notification AFTER UPDATE OF status ON nora_runtime.missions FOR EACH ROW EXECUTE FUNCTION nora_runtime.emit_notification();
ALTER TABLE nora_runtime.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.notification_preferences FORCE ROW LEVEL SECURITY;
CREATE POLICY notification_preferences_owner ON nora_runtime.notification_preferences USING(nora_runtime.profile_visible(account_id));
ALTER TABLE nora_runtime.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.notifications FORCE ROW LEVEL SECURITY;
CREATE POLICY notifications_owner ON nora_runtime.notifications USING(nora_runtime.profile_visible(account_id));
ALTER TABLE nora_runtime.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.push_subscriptions FORCE ROW LEVEL SECURITY;
CREATE POLICY push_subscriptions_owner ON nora_runtime.push_subscriptions USING(nora_runtime.profile_visible(account_id));
ALTER TABLE nora_runtime.push_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE nora_runtime.push_deliveries FORCE ROW LEVEL SECURITY;
CREATE POLICY push_deliveries_owner ON nora_runtime.push_deliveries USING(nora_runtime.profile_visible(account_id));
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='nora_app') THEN
 GRANT SELECT,INSERT,UPDATE ON nora_runtime.notification_preferences,nora_runtime.notifications,nora_runtime.push_subscriptions,nora_runtime.push_deliveries TO nora_app;
 GRANT USAGE,SELECT ON SEQUENCE nora_runtime.notifications_seq_seq TO nora_app;
END IF;END $$;
