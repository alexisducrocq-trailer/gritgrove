// Usage :
//   node scripts/agents/deposer-suggestion.mjs <agent_testeur|veille> "<écran ou source>" fichier-message.txt [capture.jpg]
//   node scripts/agents/deposer-suggestion.mjs historique   (affiche les suggestions déjà faites)
import { readFileSync } from "node:fs";
import { ouvrirNavigateurSimple, envoyerSuggestion, suggestionsDejaFaites } from "./outils.mjs";

const [source, ecran, fichier, image] = process.argv.slice(2);
if (source === "historique") {
  const { browser, page } = await ouvrirNavigateurSimple();
  try { console.log(JSON.stringify(await suggestionsDejaFaites(page), null, 2)); } finally { await browser.close(); }
  process.exit(0);
}
if (!source || !fichier) { console.error("Usage : deposer-suggestion.mjs <source> <écran> <message.txt> [capture.jpg]"); process.exit(1); }
const message = readFileSync(fichier, "utf8");
const screenshot = image ? `data:image/jpeg;base64,${readFileSync(image).toString("base64")}` : undefined;
const { browser, page } = await ouvrirNavigateurSimple();
try {
  console.log(await envoyerSuggestion(page, { source, page: ecran, message, screenshot }));
} finally { await browser.close(); }
