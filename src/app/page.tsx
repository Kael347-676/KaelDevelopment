import { isAuthenticated, isUsingDefaultPassword } from "@/lib/auth";
import { DashboardApp } from "@/components/DashboardApp";
import { LoginView } from "@/components/LoginView";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const authed = await isAuthenticated();

  if (!authed) {
    return <LoginView usingDefaultPassword={isUsingDefaultPassword()} />;
  }

  return <DashboardApp />;
}
