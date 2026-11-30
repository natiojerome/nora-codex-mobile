const compact = new Intl.NumberFormat("fr-FR", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const full = new Intl.NumberFormat("fr-FR");
export const fullNumber = (value: number) => full.format(value);
export function compactNumber(value: number) {
  return compact.format(value).toLocaleLowerCase("fr-FR");
}
