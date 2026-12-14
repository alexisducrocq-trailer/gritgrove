import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { decrypt, encrypt } from "@/lib/crypto";

beforeAll(() => {
  process.env.APP_ENCRYPTION_KEY ??= randomBytes(32).toString("base64");
});

describe("chiffrement des clés et jetons", () => {
  it("retrouve le texte d'origine", () => {
    const secret = "sk-ant-exemple-é";
    const enc = encrypt(secret);
    expect(enc).not.toContain(secret);
    expect(decrypt(enc)).toBe(secret);
  });

  it("refuse un texte chiffré modifié", () => {
    const [iv, tag, data] = encrypt("jeton").split(".");
    const altered = Buffer.from(data, "base64url");
    altered[0] ^= 1;
    expect(() => decrypt([iv, tag, altered.toString("base64url")].join("."))).toThrow();
  });
});
