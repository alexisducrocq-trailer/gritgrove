import { describe, expect, it } from "vitest";
import { toClaudeHistory } from "@/lib/coach/history";

describe("historique envoyé au coach", () => {
  it("met la nouvelle question en dernier", () => {
    const h = toClaudeHistory([
      { role: "user", content: "Salut" },
      { role: "assistant", content: "Bonjour !" },
    ], "Quelle séance demain ?");
    expect(h.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(h.at(-1)?.content).toBe("Quelle séance demain ?");
  });

  it("commence toujours par un message de l'athlète", () => {
    const h = toClaudeHistory([
      { role: "assistant", content: "Message d'accueil" },
      { role: "user", content: "Salut" },
      { role: "assistant", content: "Bonjour !" },
    ], "Et ensuite ?");
    expect(h[0]).toEqual({ role: "user", content: "Salut" });
  });

  it("fusionne deux messages consécutifs du même rôle pour garder l'alternance", () => {
    const h = toClaudeHistory([
      { role: "user", content: "A" },
      { role: "assistant", content: "B" },
      { role: "assistant", content: "C" },
      { role: "user", content: "D" },
      { role: "assistant", content: "E" },
    ], "F");
    expect(h.map((m) => m.role)).toEqual(["user", "assistant", "user", "assistant", "user"]);
    expect(h[1].content).toBe("B\n\nC");
  });

  it("rattache la question à un message resté sans réponse", () => {
    const h = toClaudeHistory([
      { role: "user", content: "A" },
      { role: "assistant", content: "B" },
      { role: "user", content: "[Proposition validée : 3 séance(s) écrite(s) dans le calendrier.]" },
    ], "Merci !");
    expect(h.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(h.at(-1)?.content).toBe("[Proposition validée : 3 séance(s) écrite(s) dans le calendrier.]\n\nMerci !");
  });

  it("fonctionne sans historique", () => {
    expect(toClaudeHistory([], "Salut")).toEqual([{ role: "user", content: "Salut" }]);
  });

  it("ne modifie pas les messages lus en base", () => {
    const past = [{ role: "user", content: "A" }, { role: "user", content: "B" }];
    toClaudeHistory(past, "C");
    expect(past).toEqual([{ role: "user", content: "A" }, { role: "user", content: "B" }]);
  });
});
