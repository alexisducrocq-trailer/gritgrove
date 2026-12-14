// Outils des agents d'amélioration continue (testeur et veille).
// Utilisés par les tâches planifiées Claude dans l'environnement cloud. Voir docs/agents/.
// Le jeton AGENTS_TOKEN est soit ajouté par le proxy réseau (secret réseau de l'environnement,
// en-tête x-agents-token pour gritgrove.fr), soit lu dans la variable d'environnement AGENTS_TOKEN.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

export const SITE = (process.env.AGENTS_SITE ?? "https://gritgrove.fr").replace(/\/$/, "");
const tokenHeader = () => (process.env.AGENTS_TOKEN ? { "x-agents-token": process.env.AGENTS_TOKEN } : {});

/** Appelle une route /api/agents depuis la page (même origine, le cookie de session reste dans le navigateur). */
async function callApi(page, method, path, body) {
  if (!page.url().startsWith(SITE)) await page.goto(`${SITE}/`);
  const res = await page.evaluate(async ({ method, url, headers, body }) => {
    const r = await fetch(url, { method, headers: { "content-type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined, credentials: "include" });
    return { status: r.status, text: await r.text() };
  }, { method, url: `${SITE}${path}`, headers: tokenHeader(), body });
  if (res.status >= 300) throw new Error(`${method} ${path} : ${res.status} ${res.text.slice(0, 200)}`);
  return JSON.parse(res.text);
}

/**
 * Ouvre un navigateur connecté à un compte de démo vierge.
 * appareil : "mobile" (iPhone 15) ou "ordinateur".
 */
export async function ouvrirSessionDemo({ appareil = "mobile" } = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext(appareil === "mobile"
    ? { ...devices["iPhone 15"], locale: "fr-FR", timezoneId: "Europe/Paris" }
    : { viewport: { width: 1366, height: 900 }, locale: "fr-FR", timezoneId: "Europe/Paris" });
  const page = await context.newPage();
  await callApi(page, "POST", "/api/agents/demo");
  await page.goto(`${SITE}/onboarding`);
  return { browser, context, page };
}

/** Capture JPEG compacte, prête à joindre à une suggestion. */
export async function capture(page, { pleinePage = false } = {}) {
  const buf = await page.screenshot({ type: "jpeg", quality: 55, fullPage: pleinePage });
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}

/** Dépose une suggestion dans /admin/avis. source : "agent_testeur" ou "veille". */
export async function envoyerSuggestion(page, { source, page: ecran, message, screenshot }) {
  return callApi(page, "POST", "/api/agents/suggestions", { source, page: ecran, message, screenshot });
}

/** Supprime le compte de démo (à appeler en fin de passage, même en cas d'erreur). */
export async function supprimerCompteDemo(page) {
  return callApi(page, "DELETE", "/api/agents/demo");
}

/** Pour la veille : ouvre un navigateur sans compte, juste pour déposer les suggestions. */
export async function ouvrirNavigateurSimple() {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ locale: "fr-FR" })).newPage();
  await page.goto(`${SITE}/`);
  return { browser, page };
}

/** Suggestions déjà déposées par les agents (120 derniers jours), avec leur statut et la note d'Alexis. */
export async function suggestionsDejaFaites(page) {
  return callApi(page, "GET", "/api/agents/suggestions");
}

/** Numéro de semaine ISO, pour choisir le profil et l'inspiration du passage. */
export function semaineIso(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
}
