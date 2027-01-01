// Vérifie les parcours clés sur l'app construite et démarrée (npm run build puis npm start).
// Usage : node tests/parcours.mjs http://localhost:3000
import http from "node:http";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");

const checks = [
  // Pages publiques : elles doivent s'afficher.
  { path: "/", status: 200, text: "GritGrove" },
  { path: "/paris", status: 200 },
  { path: "/connexion", status: 200, text: "Mot de passe oublié" },
  { path: "/inscription", status: 200, text: "Créer mon compte" },
  { path: "/mot-de-passe-oublie", status: 200 },
  { path: "/auth/mot-de-passe?token=x", status: 200 },
  { path: "/confidentialite", status: 200 },
  { path: "/cgu", status: 200 },
  { path: "/mentions-legales", status: 200 },
  { path: "/guides", status: 200, text: "Importer tout ton historique Strava" },
  { path: "/guides/importer-son-historique", status: 200, text: "Link to history file" },
  { path: "/guides/importer-historique-garmin", status: 308, location: "/guides/importer-son-historique" },
  { path: "/faq", status: 200, text: "Import All Garmin Data" },
  { path: "/guides/importer-historique-strava", status: 200, text: "Import All Strava Data" },
  { path: "/guides/relier-ses-services", status: 200, text: "Relie ta montre à la source" },
  { path: "/sitemap.xml", status: 200, text: "/guides/importer-historique-strava" },
  { path: "/manifest.webmanifest", status: 200 },
  { path: "/page-qui-n-existe-pas", status: 404 },
  // Espaces réservés : sans connexion, retour à la page de connexion.
  { path: "/app", status: 307, location: "/connexion" },
  { path: "/app/coach", status: 307, location: "/connexion" },
  { path: "/admin", status: 307, location: "/connexion" },
  { path: "/admin/relance", status: 307, location: "/connexion" },
  { path: "/admin/cibles", status: 307, location: "/connexion" },
  // Routes techniques : refusées sans le bon secret.
  { path: "/api/cron/rappel-vendredi", method: "POST", status: 401 },
  { path: "/api/cron/point-hebdo", method: "POST", status: 401 },
  { path: "/api/agents/suggestions", status: 401 },
  { path: "/api/export", status: [307, 401] },
];

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { await fetch(base, { redirect: "manual" }); return; } catch { await new Promise((r) => setTimeout(r, 1000)); }
  }
  throw new Error(`L'app ne répond pas sur ${base}`);
}

await waitForServer();
let failed = 0;
for (const c of checks) {
  const res = await fetch(base + c.path, { method: c.method ?? "GET", redirect: "manual" });
  const expected = [c.status].flat();
  const problems = [];
  if (!expected.includes(res.status)) problems.push(`code ${res.status} au lieu de ${expected.join(" ou ")}`);
  if (c.location && !(res.headers.get("location") ?? "").includes(c.location)) problems.push(`redirige vers ${res.headers.get("location")} au lieu de ${c.location}`);
  if (c.text && !(await res.text()).includes(c.text)) problems.push(`le texte « ${c.text} » est absent`);
  console.log(`${problems.length ? "ÉCHEC" : "ok   "} ${c.method ?? "GET"} ${c.path}${problems.length ? ` : ${problems.join(", ")}` : ""}`);
  failed += problems.length ? 1 : 0;
}

// « www » renvoie vers l'adresse sans « www » (sinon l'inscription y est refusée). fetch ne permet pas de choisir l'en-tête Host.
function locationFor(host, path) {
  return new Promise((resolve, reject) => {
    http.get(base + path, { headers: { host } }, (res) => { res.resume(); resolve(`${res.statusCode} ${res.headers.location ?? ""}`.trim()); }).on("error", reject);
  });
}
for (const [host, path, expected] of [
  ["www.gritgrove.fr", "/", "308 https://gritgrove.fr"],
  ["www.gritgrove.fr", "/inscription?parcours=paris", "308 https://gritgrove.fr/inscription?parcours=paris"],
  ["gritgrove.fr", "/inscription", "200"],
]) {
  const got = await locationFor(host, path);
  const ok = got === expected;
  console.log(`${ok ? "ok   " : "ÉCHEC"} ${host}${path}${ok ? "" : ` : « ${got} » au lieu de « ${expected} »`}`);
  failed += ok ? 0 : 1;
}
if (failed) { console.error(`${failed} parcours en échec`); process.exit(1); }
console.log("Tous les parcours répondent comme prévu.");
