import "server-only";

/** Accès au tableau de bord : adresses de ADMIN_EMAILS, ou à défaut COACH_CONTACT_EMAIL. */
export function isAdmin(email: string) {
  const list = [process.env.ADMIN_EMAILS ?? "", process.env.COACH_CONTACT_EMAIL ?? ""].join(",")
    .split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return list.includes(email.toLowerCase());
}
