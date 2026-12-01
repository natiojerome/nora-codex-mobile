import type { Pool } from "pg";
import type { MissionStore } from "../../../contracts/ports.js";
import { PostgresSessions } from "./sessions.js";
import {
  PostgresMissions,
  type TransactionPersonaResolver,
} from "./missions.js";
import { PostgresQueue } from "./queue.js";
export function createStore(
  pool: Pool,
  retryDelayMs: number,
  persona?: TransactionPersonaResolver,
  maxAttempts = 3,
): MissionStore {
  const missions = new PostgresMissions(pool, persona),
    sessions = new PostgresSessions(pool),
    queue = new PostgresQueue(pool, retryDelayMs, maxAttempts);
  return {
    executionPolicy: sessions.executionPolicy.bind(sessions),
    setExecutionPolicy: sessions.setExecutionPolicy.bind(sessions),
    submit: missions.submit.bind(missions),
    get: missions.get.bind(missions),
    list: missions.list.bind(missions),
    sessions: sessions.list.bind(sessions),
    createSession: sessions.create.bind(sessions),
    session: sessions.get.bind(sessions),
    updateSession: sessions.update.bind(sessions),
    events: missions.events.bind(missions),
    requestCancellation: missions.requestCancellation.bind(missions),
    retry: missions.retry.bind(missions),
    reconcile: missions.reconcile.bind(missions),
    claim: queue.claim.bind(queue),
    heartbeat: queue.heartbeat.bind(queue),
    checkpoint: queue.checkpoint.bind(queue),
    record: queue.record.bind(queue),
    finish: queue.finish.bind(queue),
  };
}
