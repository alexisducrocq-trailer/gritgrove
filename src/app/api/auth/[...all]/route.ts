import { getAuth } from "@/lib/auth";

// Toutes les pages techniques de Better Auth (/api/auth/...) : connexion, inscription, liens, sessions.
export const dynamic = "force-dynamic";

const handler = (req: Request) => getAuth().handler(req);
export { handler as GET, handler as POST };
