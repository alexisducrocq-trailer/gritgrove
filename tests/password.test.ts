import { describe, expect, it } from "vitest";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/password";

describe("mots de passe", () => {
  it("l'empreinte vérifie le bon mot de passe et refuse les autres", async () => {
    const stored = await hashPassword("Marathon2027!");
    expect(stored.startsWith("scrypt$")).toBe(true);
    expect(stored).not.toContain("Marathon2027!");
    expect(await verifyPassword("Marathon2027!", stored)).toBe(true);
    expect(await verifyPassword("marathon2027!", stored)).toBe(false);
    expect(await verifyPassword("", stored)).toBe(false);
  });

  it("deux empreintes du même mot de passe diffèrent (sel aléatoire)", async () => {
    expect(await hashPassword("identique")).not.toBe(await hashPassword("identique"));
  });

  it("une empreinte abîmée est refusée sans planter", async () => {
    expect(await verifyPassword("x", "n'importe quoi")).toBe(false);
  });

  it("règles de longueur", () => {
    expect(passwordProblem("court")).toMatch(/8 caractères/);
    expect(passwordProblem("        ")).toMatch(/espaces/);
    expect(passwordProblem("assez long")).toBeNull();
    expect(passwordProblem("x".repeat(201))).toMatch(/200/);
  });
});
