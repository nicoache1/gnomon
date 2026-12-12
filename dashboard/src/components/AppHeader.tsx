import Link from "next/link";
import { Suspense } from "react";
import { MonthSelect } from "@/components/MonthSelect";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Container } from "@/components/ds/Container";
import { Mark } from "@/components/ds/Mark";

function Wordmark() {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-5)", color: "var(--text-primary)" }}>
      <Mark size={36} />
      <span
        style={{
          fontFamily: "var(--font-display-gn)",
          fontWeight: "var(--weight-bold)",
          fontSize: 28,
          letterSpacing: "-0.02em",
          color: "var(--text-primary)",
        }}
      >
        gnomon
      </span>
    </span>
  );
}

/** Shared across both screens (app/(dashboard)/layout.tsx) — the wordmark always returns to the team screen. */
export function AppHeader({ months }: { months: string[] }) {
  return (
    <header className="gn-band" style={{ background: "var(--surface-band)", color: "var(--text-primary)" }}>
      <Container style={{ display: "flex", alignItems: "center", gap: "var(--space-8)", paddingTop: "var(--space-8)", paddingBottom: "var(--space-4)" }}>
        <Link href="/" aria-label="gnomon — back to the team dashboard" style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }}>
          <Wordmark />
        </Link>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "var(--space-5)" }}>
          <Suspense fallback={null}>
            <MonthSelect months={months} />
          </Suspense>
          <ThemeToggle />
        </div>
      </Container>
    </header>
  );
}
