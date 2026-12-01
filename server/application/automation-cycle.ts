import type {
  AutomationOutbox,
  AutomationSubmit,
} from "../contracts/automations.js";
import { DomainError } from "../contracts/mission.js";
export async function runAutomationCycle(
  outbox: AutomationOutbox,
  submit: AutomationSubmit,
) {
  await outbox.tick();
  let dispatched = 0;
  for (const run of await outbox.pending()) {
    const d = run.definition;
    try {
      await submit(run.owner, run.id, {
        automationRunId: run.id,
        sessionId: d.sessionId,
        workspace: d.workspace,
        prompt: d.prompt,
        displayPrompt: "Tâche · " + d.name,
        policy: "read-only",
        maxAttempts: 1,
        ...(d.action.kind === "agent"
          ? { engine: d.action.engine }
          : { scriptId: d.action.scriptId }),
      });
      dispatched++;
    } catch (e) {
      if (e instanceof DomainError && e.code === "CONFLICT") continue;
      if (
        e instanceof DomainError &&
        ["INVALID", "NOT_FOUND", "UNSUPPORTED"].includes(e.code)
      )
        await outbox.block(run.id, e.code);
      // Unknown result remains pending; same key reconciles a committed mission.
    }
  }
  return dispatched;
}
