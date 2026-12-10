import { href, route } from "./router.js";
import { details } from "./conversations.js";
export function backDestination(): { url: string; label: string } | undefined {
  const r = route();
  const target = (
    id: string,
    label: string,
    params: Record<string, string | undefined> = {},
  ) => ({ url: href(id, params), label });
  if (["S003", "S001", "S125"].includes(r.id)) return;
  if (r.id === "S160")
    return target("S159", "Revenir aux données privées", {
      session: r.session,
    });
  if (r.id === "S159" && r.session)
    return target("S021", "Revenir à la conversation", { session: r.session });
  if (r.id === "S158") return target("S157", "Revenir aux wallets");
  if (r.id === "S079" && r.session)
    return target("S021", "Revenir à la conversation", { session: r.session });
  if (["S110", "S111", "S112"].includes(r.id))
    return target("S109", "Revenir aux prompts", { session: r.session });
  if (
    ["S109", "S113", "S151", "S152", "S156", "S061"].includes(r.id) &&
    r.session
  )
    return target("S021", "Revenir à la conversation", { session: r.session });
  if (["S115", "S116", "S121", "S128"].includes(r.id))
    return r.session
      ? target("S021", "Revenir à la conversation", { session: r.session })
      : target("S019", "Revenir aux conversations");
  if (r.id === "S021" || r.id === "S122") {
    const project = r.session ? details.get(r.session)?.project : undefined;
    return project
      ? target("S009", "Revenir au projet", { project: project.id })
      : target("S019", "Revenir aux conversations");
  }
  if (["S010", "S011", "S012"].includes(r.id))
    return r.project
      ? target("S009", "Revenir au projet", { project: r.project })
      : target("S007", "Revenir aux projets");
  if (["S009", "S008"].includes(r.id))
    return target("S007", "Revenir aux projets");
  if (r.id === "S040" && r.mission)
    return target("S039", "Revenir à la demande", { mission: r.mission });
  if (r.id === "S039" || r.id === "S040")
    return target("S037", "Revenir aux demandes");
  if (["S083", "S085", "S089", "S055", "S061", "S152"].includes(r.id))
    return target("S079", "Revenir aux réglages");
  return target("S003", "Revenir à l’accueil");
}
