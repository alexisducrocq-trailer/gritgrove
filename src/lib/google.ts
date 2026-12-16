/**
 * Connexion avec un compte Google (bouton « Continuer avec Google »).
 * Active seulement si GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET sont renseignés chez l'hébergeur :
 * sans eux, le bouton n'apparaît pas et rien ne change.
 */
export function googleConfig(env: Record<string, string | undefined> = process.env) {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return {
    clientId,
    clientSecret,
    // Laisse choisir le compte Google à chaque fois (utile sur un ordinateur partagé).
    prompt: "select_account" as const,
    // Minimisation (RGPD) : on ne garde que l'adresse email vérifiée par Google, ni nom ni photo.
    mapProfileToUser: () => ({ name: "", image: undefined }),
  };
}

export const isGoogleEnabled = () => googleConfig() !== null;
