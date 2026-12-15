import { redirect } from "next/navigation";
import { homeAfterLogin, requireUser } from "@/lib/auth";

// Point d'arrivée après une connexion : l'accueil, ou la suite de l'inscription.
export default async function SuitePage() {
  const user = await requireUser();
  redirect(await homeAfterLogin(user.id));
}
