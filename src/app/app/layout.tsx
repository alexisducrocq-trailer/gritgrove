import { getCurrentUser } from "@/lib/auth";
import { SessionUpgrade } from "./session-upgrade";

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const user = await getCurrentUser();
  return (
    <>
      {children}
      {user?.legacySession && <SessionUpgrade />}
    </>
  );
}
