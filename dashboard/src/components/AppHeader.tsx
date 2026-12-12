import Link from "next/link";
import { Suspense } from "react";
import { UploadMetricsButton, UploadMetricsDialog } from "@/components/UploadMetrics";
import { MonthSelect } from "@/components/MonthSelect";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Container } from "@/components/ds/Container";
import type { UploadSignIn } from "@/lib/viewer";

function Wordmark() {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-5)" }}>
      <svg width="36" height="36" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M32 8 L32 52 L8 52 Z" fill="var(--mark-light)" />
        <path d="M32 8 L44 52 L32 52 Z" fill="var(--mark-dark)" />
      </svg>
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

/**
 * Shared across both screens (app/(dashboard)/layout.tsx) — the wordmark always
 * returns to the team screen. `myMetrics` and `upload` come from headerLinks:
 * null hides each one. The upload dialog is rendered after the header, not
 * inside it, so it does not inherit the dark band's colours.
 */
export function AppHeader({
  months,
  myMetrics = null,
  upload = null,
}: {
  months: string[];
  myMetrics?: string | null;
  upload?: { command: string; signIn: UploadSignIn } | null;
}) {
  return (
    <>
      <header className="gn-band" style={{ background: "var(--surface-band)", color: "var(--text-primary)" }}>
        <Container style={{ display: "flex", alignItems: "center", gap: "var(--space-8)", paddingTop: "var(--space-8)", paddingBottom: "var(--space-4)" }}>
          <Link href="/" aria-label="gnomon — back to the team dashboard" style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }}>
            <Wordmark />
          </Link>
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "var(--space-5)" }}>
            {myMetrics && (
              <Link
                href={myMetrics}
                style={{
                  font: "var(--type-body-sm)",
                  fontWeight: "var(--weight-semibold)",
                  color: "var(--text-primary)",
                  textDecoration: "none",
                  whiteSpace: "nowrap",
                }}
              >
                My metrics
              </Link>
            )}
            {upload && <UploadMetricsButton />}
            <Suspense fallback={null}>
              <MonthSelect months={months} />
            </Suspense>
            <ThemeToggle />
          </div>
        </Container>
      </header>
      {upload && <UploadMetricsDialog command={upload.command} signIn={upload.signIn} />}
    </>
  );
}
