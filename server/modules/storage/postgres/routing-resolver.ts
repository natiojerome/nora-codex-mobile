import type { Pool } from "pg";
import type { ResolveRoutingPlan } from "../../../contracts/routing.js";
import type { EngineSetup } from "../../../contracts/engine-setup.js";
import { DomainError } from "../../../contracts/mission.js";
import { resolveDevTeam } from "../../../core/dev-team-settings.js";
import { selectAgentEngine } from "../../../core/routing.js";
import { specialistInstructions } from "../../../core/dev-team.js";
// Composition supplies a profile-scoped broker; credentials never enter the plan.
export function routingResolver(
  query: Pick<Pool, "query">,
  setup: (owner: string) => Pick<EngineSetup, "models">,
): ResolveRoutingPlan {
  return async (mission, steps) => {
    if (!mission.engine)
      throw new DomainError("UNSUPPORTED", "Modèle du parent requis.");
    const { rows } = await query.query(
      "SELECT COALESCE(s.profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton)) AS owner,t.version,t.overrides,l.api_attempts_per_day,l.allow_paid_routing FROM nora_runtime.sessions s LEFT JOIN nora_runtime.dev_team_settings t ON t.account_id=COALESCE(s.profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton)) LEFT JOIN nora_runtime.routing_limits l ON l.account_id=COALESCE(s.profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton)) WHERE s.id=$1",
      [mission.sessionId],
    );
    const row = rows[0];
    if (!row?.owner) throw new DomainError("INVALID", "Profil requis.");
    const team = resolveDevTeam(row.overrides),
      broker = setup(row.owner);
    const catalogue = new Map<string, ReturnType<EngineSetup["models"]>>();
    return {
      version: row.version ?? 0,
      engines: await Promise.all(
        steps.map(async (step) => {
          const agent = team.find((a) => a.id === step.agentId);
          if (!agent?.enabled)
            throw new DomainError("INVALID", "Spécialiste indisponible.");
          const route = agent.routing;
          if (route.mode === "inherit")
            return { engine: mission.engine!, paidRoute: false };
          const provider =
            route.mode === "free" ? "openrouter" : route.engine.provider;
          let models = catalogue.get(provider);
          if (!models) {
            models = broker.models(provider, true);
            catalogue.set(provider, models);
          }
          const required =
            new TextEncoder().encode(
              mission.prompt +
                step.objective +
                (step.context ?? "") +
                specialistInstructions(agent),
            ).length + 8192;
          return selectAgentEngine(
            route,
            mission.engine!,
            await models,
            {
              apiAttemptsPerDay: row.api_attempts_per_day ?? null,
              allowPaidRouting: row.allow_paid_routing ?? false,
            },
            required,
          );
        }),
      ),
    };
  };
}
