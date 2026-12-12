import type {
  AgentRouting,
  RoutingLimits,
  ProviderTelemetry,
} from "../contracts/routing.js";
import type { ModelChoice } from "../contracts/engine-setup.js";
import type { EngineSelection } from "../contracts/mission.js";
import { DomainError } from "../contracts/mission.js";
export function selectAgentEngine(
  route: AgentRouting,
  parent: EngineSelection,
  catalogue: ModelChoice[],
  limits: RoutingLimits,
  requiredContext: number,
) {
  if (route.mode === "inherit")
    return { engine: parent, paidRoute: false, requiresFree: false };
  const model =
    route.mode === "fixed"
      ? catalogue.find((m) => m.id === route.engine.model)
      : catalogue
          .filter(
            (m) =>
              m.isFree === true &&
              m.tools === true &&
              m.pricing?.input === 0 &&
              m.pricing.output === 0 &&
              (m.contextWindow ?? 0) >= requiredContext,
          )
          .sort(
            (a, b) =>
              (b.contextWindow ?? 0) - (a.contextWindow ?? 0) ||
              a.id.localeCompare(b.id),
          )[0];
  if (!model || model.tools === false)
    throw new DomainError(
      "UNSUPPORTED",
      "Aucun modèle compatible avec cette route. Aucun repli payant.",
    );
  if (
    model.contextWindow !== null &&
    model.contextWindow !== undefined &&
    model.contextWindow < requiredContext
  )
    throw new DomainError(
      "UNSUPPORTED",
      "Le contexte annoncé du modèle est insuffisant.",
    );
  const engine: EngineSelection =
    route.mode === "fixed"
      ? route.engine
      : {
          provider: "openrouter",
          model: model.id,
          effort: model.defaultEffort,
        };
  if (engine.effort !== null && !model.efforts.includes(engine.effort))
    throw new DomainError("INVALID", "Niveau de raisonnement non disponible.");
  const same =
    engine.provider === parent.provider && engine.model === parent.model;
  const free =
    model.isFree === true &&
    model.pricing?.input === 0 &&
    model.pricing.output === 0;
  const paidRoute = !same && engine.provider !== "chatgpt" && !free;
  if (paidRoute && (!limits.allowPaidRouting || !limits.apiAttemptsPerDay))
    throw new DomainError(
      "CONFLICT",
      "Autorise cette route facturée et définis un plafond de tentatives API avant de l’utiliser.",
    );
  return {
    engine,
    paidRoute,
    requiresFree: free && engine.provider !== "chatgpt",
  };
}
export function normalizeQuotas(
  provider: string,
  raw: unknown,
): ProviderTelemetry {
  const result: ProviderTelemetry = {
    provider,
    available: false,
    fetchedAt: new Date().toISOString(),
    limits: [],
  };
  if (!raw || typeof raw !== "object") return result;
  const value = raw as Record<string, unknown>,
    groups = value.rateLimitsByLimitId;
  const indexed =
    groups && typeof groups === "object" ? Object.entries(groups) : [];
  const entries: [string, unknown][] = indexed.length
    ? indexed
    : [["codex", value.rateLimits]];
  for (const [id, entry] of entries) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const windows = [];
    for (const key of ["primary", "secondary"]) {
      const w = record[key] as Record<string, unknown> | null;
      if (
        !w ||
        typeof w.windowDurationMins !== "number" ||
        !Number.isFinite(w.windowDurationMins) ||
        w.windowDurationMins <= 0 ||
        typeof w.usedPercent !== "number" ||
        !Number.isFinite(w.usedPercent)
      )
        continue;
      const reset =
        typeof w.resetsAt === "number" && Number.isFinite(w.resetsAt)
          ? new Date(w.resetsAt * 1000)
          : null;
      windows.push({
        minutes: w.windowDurationMins,
        remainingPercent: Math.max(0, Math.min(100, 100 - w.usedPercent)),
        resetsAt:
          reset && Number.isFinite(reset.getTime())
            ? reset.toISOString()
            : null,
      });
    }
    if (windows.length)
      result.limits.push({
        id: typeof record.limitId === "string" ? record.limitId : id!,
        name: typeof record.limitName === "string" ? record.limitName : null,
        windows,
      });
  }
  result.available = result.limits.length > 0;
  return result;
}
export class ProviderFailure extends Error {
  constructor(
    readonly kind:
      | "RATE_LIMITED"
      | "PROVIDER_UNAVAILABLE"
      | "AUTH_REQUIRED"
      | "CONTEXT_LIMIT"
      | "HISTORY_INCOMPATIBLE",
  ) {
    super(kind);
  }
}
export function classifyProviderError(raw: unknown): ProviderFailure | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.message === "string") {
    try {
      const error = JSON.parse(record.message)?.error;
      if (
        error?.code === "invalid_reasoning_replay" ||
        error?.metadata?.provider_error_code === "invalid_reasoning_replay"
      )
        return new ProviderFailure("HISTORY_INCOMPATIBLE");
    } catch {
      /* Plain diagnostic text is not a trusted status code. */
    }
  }
  const info = record.codexErrorInfo ?? record.codex_error_info;
  const name =
    typeof info === "string"
      ? info
      : info && typeof info === "object"
        ? Object.keys(info)[0]
        : null;
  const details =
    info && typeof info === "object" && name
      ? (info as Record<string, unknown>)[name]
      : null;
  const status =
    details && typeof details === "object"
      ? ((details as Record<string, unknown>).httpStatusCode ??
        (details as Record<string, unknown>).http_status_code)
      : null;
  if (name === "unauthorized" || status === 401 || status === 403)
    return new ProviderFailure("AUTH_REQUIRED");
  if (name === "contextWindowExceeded")
    return new ProviderFailure("CONTEXT_LIMIT");
  if (status === 429) return new ProviderFailure("RATE_LIMITED");
  if (["usageLimitExceeded", "rateLimitExceeded"].includes(name ?? ""))
    return new ProviderFailure("RATE_LIMITED");
  if (
    [
      "serverOverloaded",
      "internalServerError",
      "flexUnavailable",
      "httpConnectionFailed",
      "responseStreamConnectionFailed",
      "responseStreamDisconnected",
    ].includes(name ?? "")
  )
    return new ProviderFailure("PROVIDER_UNAVAILABLE");
  return null;
}
