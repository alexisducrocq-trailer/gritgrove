/**
 * Lit un nombre saisi à la main (« 21,1 », « 42.195 km », « 1 500 m »).
 * Plusieurs nombres (« 750 m, 20 km, 5 km ») : « ambigu », on demande de préciser au lieu d'en inventer un.
 */
export function readNumber(v: string): number | undefined | "ambigu" {
  const joined = v.replace(/(\d)[\s\u00a0\u202f](?=\d{3}(?!\d))/g, "$1");
  const found = joined.match(/\d+(?:[.,]\d+)?/g) ?? [];
  if (found.length > 1) return "ambigu";
  const n = found[0] ? Number(found[0].replace(",", ".")) : 0;
  return n > 0 ? Math.round(n * 1000) / 1000 : undefined;
}

export function toNumber(v: string) {
  const n = readNumber(v);
  return n === "ambigu" ? undefined : n;
}
export function toInt(v: string) {
  const n = toNumber(v);
  return n === undefined ? undefined : Math.round(n);
}
