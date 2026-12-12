import { getDb, distinctMonthKeys } from "@/lib/db";
import { AppHeader } from "@/components/AppHeader";
import { AppFooter } from "@/components/AppFooter";

// Shared chrome for the two dashboard screens (Team, Profile). Its own route
// group, NOT the root layout — /cli-auth sits outside it with its own page.
// Each page opens with its own dark Hero right under the header, then its body
// on the grey page; backgrounds run full width, content is capped by Container.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const months = distinctMonthKeys(getDb(), 3);

  return (
    <div
      className="gn-app"
      style={{ background: "var(--surface-page)", color: "var(--text-primary)", minHeight: "100vh", display: "flex", flexDirection: "column" }}
    >
      <AppHeader months={months} />
      <main style={{ flex: 1, paddingBottom: "var(--space-14)" }}>{children}</main>
      <AppFooter />
    </div>
  );
}
