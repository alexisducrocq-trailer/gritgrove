import { getCurrentUser } from "@/lib/auth";
import { SessionUpgrade } from "../app/session-upgrade";

export default async function OnboardingLayout({ children }: LayoutProps<"/onboarding">) {
  const user = await getCurrentUser();
  return (
    <>
      {children}
      {user?.legacySession && <SessionUpgrade />}
    </>
  );
}
