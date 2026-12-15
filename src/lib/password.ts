import crypto from "node:crypto";
import { COMMON_PASSWORDS } from "./common-passwords";

// scrypt (intégré à Node, aucune dépendance), réglage OWASP économe en mémoire (32 Mo par calcul)
// pour rester à l'aise sur une petite instance Clever Cloud. Les paramètres sont stockés dans l'empreinte,
// on peut donc les durcir plus tard sans casser les mots de passe existants.
const N = 2 ** 15;
const R = 8;
const P = 3;
const KEYLEN = 32;
const MAXMEM = 64 * 1024 * 1024;

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 200;

export const PASSWORD_TOO_COMMON = "Ce mot de passe fait partie des plus utilisés, il se devine en quelques secondes. Ajoute des mots à toi, par exemple trois mots sans rapport entre eux.";

let common: Set<string> | null = null;
// Mots du sport et de l'app que l'on devinerait en premier.
const OBVIOUS = ["gritgrove", "marathon", "running", "courir", "course", "trail", "triathlon", "velo", "cyclisme", "intervals", "paris"];

/**
 * Vrai si le mot de passe est dans la liste des plus courants (fuites publiques, dont françaises),
 * tel quel ou suivi de chiffres et de symboles (« azerty123! », « marathon2027 »).
 */
export function isCommonPassword(password: string): boolean {
  common ??= new Set([...COMMON_PASSWORDS.split("\n"), ...OBVIOUS]);
  const p = password.normalize("NFKC").toLowerCase().trim();
  if (common.has(p)) return true;
  const base = p.replace(/[\d\W_]+$/u, "");
  return base.length >= 4 && base !== p && common.has(base);
}

/** Message d'erreur à afficher, ou null si le mot de passe convient. */
export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `Choisis un mot de passe d'au moins ${PASSWORD_MIN} caractères.`;
  if (password.length > PASSWORD_MAX) return `Ton mot de passe ne doit pas dépasser ${PASSWORD_MAX} caractères.`;
  if (!password.trim()) return "Ton mot de passe ne peut pas être fait que d'espaces.";
  if (isCommonPassword(password)) return PASSWORD_TOO_COMMON;
  return null;
}

function scrypt(password: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    crypto.scrypt(password.normalize("NFKC"), salt, KEYLEN, { N: n, r, p, maxmem: MAXMEM }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

/** Format stocké : scrypt$N$r$p$sel$empreinte (base64url). */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, N, R, P);
  return ["scrypt", N, R, P, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, n, r, p, salt, hash] = stored.split("$");
  if (algo !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const key = await scrypt(password, Buffer.from(salt, "base64url"), Number(n), Number(r), Number(p));
  return key.length === expected.length && crypto.timingSafeEqual(key, expected);
}
