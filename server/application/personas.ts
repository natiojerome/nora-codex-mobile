import type { MissionStore } from "../contracts/ports.js";
import type {
  PersonaContext,
  PersonaRepository,
  PersonaScope,
  PersonaDocument,
} from "../contracts/personas.js";
import { DomainError } from "../contracts/mission.js";
import { resolvePersona } from "../core/personas.js";
export class Personas {
  constructor(
    private readonly repository: PersonaRepository,
    private readonly sessions: Pick<MissionStore, "session">,
  ) {}
  private async context(sessionId?: string): Promise<PersonaContext> {
    if (!sessionId) return { workspace: "demo", project: false };
    const session = await this.sessions.session(sessionId);
    return {
      workspace: session.workspace,
      project: !!session.project,
      sessionId,
    };
  }
  async read(sessionId?: string) {
    const context = await this.context(sessionId),
      layers = await this.repository.read(context),
      { instructions, ...effective } = resolvePersona(
        await this.repository.base(),
        layers,
      );
    void instructions;
    return { layers, effective };
  }
  async write(
    sessionId: string | undefined,
    scope: PersonaScope,
    revision: string,
    document: PersonaDocument,
  ) {
    const context = await this.context(sessionId);
    if (
      (scope === "project" && !context.project) ||
      (scope === "conversation" && !context.sessionId)
    )
      throw new DomainError(
        "INVALID",
        "Cette portée n’est pas disponible ici.",
      );
    await this.repository.write(context, scope, revision, document);
    return this.read(sessionId);
  }
}
