export interface Screen {
  id: string;
  title: string;
  domain: string;
  format: "mobile" | "tablet" | "desktop";
  html: string;
  destinations: { to: string; title: string }[];
}
export let catalog: Screen[] = [];
export async function loadCatalog() {
  const res = await fetch("/assets/catalog.json");
  if (!res.ok) throw Error("Les écrans ne peuvent pas être chargés.");
  const data: unknown = await res.json();
  if (
    !Array.isArray(data) ||
    data.length !== 128 ||
    !data.every(
      (s) =>
        typeof s.id === "string" &&
        /^S\d{3}$/.test(s.id) &&
        typeof s.html === "string",
    )
  )
    throw Error("Catalogue incomplet.");
  catalog = data as Screen[];
}
export function screenById(id: string) {
  return catalog.find((s) => s.id === id);
}
export const liveIds = new Set([
  "S008",
  "S010",
  "S011",
  "S012",
  "S061",
  "S055",
  "S060",
  "S001",
  "S002",
  "S003",
  "S004",
  "S005",
  "S006",
  "S007",
  "S009",
  "S013",
  "S016",
  "S019",
  "S020",
  "S021",
  "S022",
  "S023",
  "S024",
  "S037",
  "S038",
  "S039",
  "S040",
  "S041",
  "S042",
  "S059",
  "S067",
  "S068",
  "S069",
  "S079",
  "S080",
  "S081",
  "S082",
  "S083",
  "S084",
  "S085",
  "S088",
  "S089",
  "S091",
  "S093",
  "S094",
  "S095",
  "S096",
  "S097",
  "S098",
  "S100",
  "S109",
  "S110",
  "S111",
  "S112",
  "S113",
  "S114",
  "S115",
  "S116",
  "S117",
  "S118",
  "S119",
  "S120",
  "S121",
  "S122",
  "S123",
  "S125",
  "S126",
  "S127",
  "S128",
]);
