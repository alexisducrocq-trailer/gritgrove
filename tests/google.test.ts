import { describe, expect, it } from "vitest";
import { googleConfig } from "@/lib/google";

describe("connexion Google", () => {
  it("reste coupée tant que l'identifiant et le secret ne sont pas tous deux renseignés", () => {
    expect(googleConfig({})).toBeNull();
    expect(googleConfig({ GOOGLE_CLIENT_ID: "id" })).toBeNull();
    expect(googleConfig({ GOOGLE_CLIENT_ID: " ", GOOGLE_CLIENT_SECRET: "secret" })).toBeNull();
  });

  it("ne garde ni le nom ni la photo du compte Google", () => {
    const c = googleConfig({ GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret" });
    expect(c?.clientId).toBe("id");
    expect(c?.mapProfileToUser()).toEqual({ name: "", image: undefined });
  });
});
