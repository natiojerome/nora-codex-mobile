// Portable Markdown and manifest are authoritative. Rebuild, or verify with --check.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
const root = new URL("./", import.meta.url);
const manifest = JSON.parse(
  await readFile(new URL("manifest.json", root), "utf8"),
);
if (
  manifest.format !== 1 ||
  manifest.coordinator !== "nora" ||
  !Array.isArray(manifest.agents)
)
  throw Error("Unsupported development team manifest");
const ids = new Set(),
  skillCache = new Map();
const agents = [];
for (const profile of manifest.agents) {
  if (
    !/^[a-z][a-z0-9-]{0,63}$/.test(profile.id) ||
    ids.has(profile.id) ||
    profile.id === "nora" ||
    typeof profile.name !== "string" ||
    !profile.name.trim() ||
    typeof profile.role !== "string" ||
    !profile.role.trim() ||
    profile.personality !== `agents/${profile.id}/AGENTS.md` ||
    !Array.isArray(profile.skills) ||
    !profile.skills.length
  )
    throw Error("Invalid development specialist");
  ids.add(profile.id);
  const personality = (
    await readFile(new URL(profile.personality, root), "utf8")
  ).trim();
  if (!personality || personality.length > 12000)
    throw Error("Invalid specialist personality");
  const section = (title) => {
    const marker = "## " + title + "\n\n";
    const start = personality.indexOf(marker);
    if (start < 0) throw Error("Missing agent section: " + title);
    return personality
      .slice(start + marker.length)
      .split("\n## ")[0]
      .trim();
  };
  const guide = Object.fromEntries(
    Object.entries({
      mission: "Mission",
      activation: "Quand intervenir",
      exclusions: "Quand passer la main",
      deliverables: "Livrable attendu",
      validation: "Critères de réussite",
      examples: "Exemples",
    }).map(([key, title]) => [key, section(title)]),
  );
  const skills = [];
  for (const name of profile.skills) {
    if (!/^[a-z][a-z0-9-]{0,63}$/.test(name))
      throw Error("Invalid specialist skill name");
    let skill = skillCache.get(name);
    if (!skill) {
      const markdown = await readFile(
        new URL(`skills/${name}/SKILL.md`, root),
        "utf8",
      );
      const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(markdown);
      if (!match) throw Error("Skill frontmatter required");
      const meta = parse(match[1]);
      if (
        meta.name !== name ||
        typeof meta.description !== "string" ||
        !meta.description.trim() ||
        meta.description.length > 1024 ||
        !match[2].trim()
      )
        throw Error("Invalid skill contract");
      skill = {
        name,
        description: meta.description,
        instructions: match[2].trim(),
      };
      skillCache.set(name, skill);
    }
    skills.push(skill);
  }
  agents.push({
    id: profile.id,
    name: profile.name,
    role: profile.role,
    avatar: profile.avatar,
    toolServices: profile.toolServices ?? [],
    guide,
    personality: section("Personnalité"),
    skills,
  });
}
const target = new URL("../../server/core/dev-team.ts", root);
const source = `import type { AgentDefinition } from "../contracts/team.js";\nimport { agentMarkdown } from "./agent-profile.js";\n// Generated from teams/development/manifest.json and portable Markdown.\n// Run node teams/development/generate-catalog.mjs after changing those sources.\nexport interface DevSkill {\n  name: string;\n  description: string;\n  instructions: string;\n}\nexport interface DevAgent extends AgentDefinition {\n  id: string;\n  name: string;\n  role: string;\n  personality: string;\n  skills: readonly DevSkill[];\n  toolServices: readonly string[];\n}\nexport const devTeam: readonly DevAgent[] = ${JSON.stringify(agents, null, 2)};\nexport function findDevAgent(id: string): DevAgent | undefined {\n  return devTeam.find((agent) => agent.id === id);\n}\nexport function specialistInstructions(agent: DevAgent): string {\n  return [agentMarkdown({...agent, selectedSkills:agent.skills.map(s=>s.name)}), ...agent.skills.map((skill) => skill.instructions)].join("\\n\\n");\n}\n`;
// Use the repository's formatter so verification matches normal format:check.
const { format } = await import("prettier");
const formatted = await format(source, { filepath: fileURLToPath(target) });
if (process.argv.includes("--check")) {
  if ((await readFile(target, "utf8")) !== formatted)
    throw Error("Development team catalog is stale; regenerate it");
  console.log(
    `${agents.length} development specialists and ${skillCache.size} skills match portable sources`,
  );
} else {
  await writeFile(target, formatted);
  console.log(
    `Generated ${agents.length} development specialists and ${skillCache.size} skills`,
  );
}
