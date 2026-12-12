import { Suspense } from "react";
import { getDb } from "@/lib/db";
import { requireViewer } from "@/lib/viewer";
import { buildTeamOverview, type TeamOverview } from "@/lib/metrics";
import { coachEnabled } from "@/lib/coach";
import { fmtTokens, fmtUsd, fmtMonthLabel, fmtMonthShort } from "@/lib/format";
import { Metric } from "@/components/ds/Metric";
import { Trend } from "@/components/ds/Trend";
import { ColumnChart } from "@/components/ds/ColumnChart";
import { Card } from "@/components/ds/Card";
import { Container } from "@/components/ds/Container";
import { Hero, HeroLead, HeroTitle } from "@/components/ds/Hero";
import { SectionLabel } from "@/components/ds/SectionLabel";
import { PillarBar } from "@/components/ds/PillarBar";
import { DonutChart } from "@/components/ds/DonutChart";
import { EmptyState } from "@/components/ds/EmptyState";
import { Tooltip } from "@/components/ds/Tooltip";
import Link from "next/link";
import { headers } from "next/headers";
import { publicOrigin, uploadCommand } from "@/lib/public-origin";
import { PeopleTable } from "@/components/PeopleTable";
import { TierSplit } from "@/components/TierSplit";
import { TeamCoaching } from "@/components/TeamCoaching";

export const dynamic = "force-dynamic"; // reads SQLite on every request

const PILLAR_HINT =
  "Average pillar score among people who uploaded data this month. Breadth = how much machinery you move · Craft = how well · Efficiency = the return on each intervention · Savvy = judgment";

export default async function TeamDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  await requireViewer();
  const { month } = await searchParams;
  const db = getDb();
  const o = buildTeamOverview(db, month);
  const coachOn = coachEnabled();
  const monthLabel = o.currentMonth ? fmtMonthLabel(o.currentMonth) : "—";
  const title = <HeroTitle>Team · {monthLabel}</HeroTitle>;

  // Fresh deploy: nobody has ever uploaded. Never show empty figures beside
  // the h1 — replace the whole content region, and always offer a way out.
  if (o.people.length === 0) {
    return (
      <>
        <Hero copy={title} />
        <Body>
          <Card padding={11}>
            <EmptyState
              title="Nobody has uploaded sessions yet."
              width={720}
              body={
                <span style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
                  <span>Each teammate runs this once, then signs in with the team token:</span>
                  <code
                    style={{
                      display: "block",
                      fontFamily: "var(--font-figure)",
                      fontSize: "var(--size-body)",
                      padding: "var(--space-3) var(--space-4)",
                      borderRadius: "var(--radius-md)",
                      background: "var(--surface-sunken)",
                      color: "var(--text-primary)",
                      whiteSpace: "pre",
                      overflowX: "auto",
                    }}
                  >
                    {uploadCommand(publicOrigin(await headers()))}
                  </code>
                </span>
              }
            />
          </Card>
        </Body>
      </>
    );
  }

  // A real month with uploads but nothing AQ-parseable in them.
  if (o.currentMonth !== null && o.coverage.withCurrentMonth === 0) {
    const backTo = o.availableMonths.find((m) => m !== o.currentMonth) ?? null;
    return (
      <>
        <Hero copy={title} />
        <Body>
          <Card padding={11}>
            <EmptyState
              label={monthLabel}
              title={`Nobody uploaded sessions in ${monthLabel}.`}
              body={
                <span>
                  Data shows up once someone runs{" "}
                  <code style={{ fontFamily: "var(--font-figure)", fontSize: 14 }}>gnomon push</code> pointed at this
                  server.
                </span>
              }
              action={
                backTo && (
                  <Link
                    href={`/?month=${backTo}`}
                    style={{ font: "var(--type-body)", color: "var(--accent)", borderBottom: "var(--rule-width) solid currentColor" }}
                  >
                    ← Back to {fmtMonthLabel(backTo)}
                  </Link>
                )
              }
            />
          </Card>
        </Body>
      </>
    );
  }

  const prevMonthShort = o.previousMonth ? fmtMonthShort(o.previousMonth) : undefined;
  const uploaded = o.coverage.withCurrentMonth;

  return (
    <>
      <Hero
        copy={
          <>
            {title}
            <HeroLead>
              {uploaded} of {o.coverage.total} {o.coverage.total === 1 ? "engineer" : "engineers"} shared a profile for{" "}
              {monthLabel}. Each one scores the agent transcripts on that engineer&apos;s own machine.
            </HeroLead>
            <p style={{ margin: "var(--space-8) 0 0", fontSize: 15, lineHeight: 1.5, color: "var(--text-tertiary)", maxWidth: 560 }}>
              Only computed summaries reach this dashboard. Prompts and code never leave the engineer&apos;s laptop.
            </p>
          </>
        }
        aside={<TeamSummaryCard o={o} monthLabel={monthLabel} prevMonthShort={prevMonthShort} />}
      />

      <Body>
        {coachOn && (
          <Card as="section">
            <SectionLabel as="h2" size="lg">
              What to improve this month
            </SectionLabel>
            <Suspense fallback={null}>
              <TeamCoaching
                db={db}
                monthKey={o.currentMonth ?? ""}
                pillarAverages={o.pillarAverages}
                coverage={o.coverage}
                avgAqDelta={o.avgAqDelta}
              />
            </Suspense>
          </Card>
        )}

        <TierSplit counts={o.tierDistribution} uploaded={uploaded} monthLabel={monthLabel} />

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", gap: "var(--layout-section-gap)" }}>
          <Card as="section">
            <SectionLabel as="h2" size="lg" hint="Token distribution by model this month. Hover a slice to see its percentage.">
              Most used models
            </SectionLabel>
            {o.modelMix.length > 0 ? (
              <DonutChart data={o.modelMix.map((m) => ({ label: m.model, value: Math.round(m.pct * 100) }))} size={176} />
            ) : (
              <p style={{ font: "var(--type-body)", color: "var(--text-secondary)" }}>No model data this month.</p>
            )}
          </Card>
          <Card as="section">
            <SectionLabel as="h2" size="lg">
              Spend this month
            </SectionLabel>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-9)" }}>
              <Metric
                label="Tokens"
                value={fmtTokens(o.tokensCurrentMonth)}
                size="md"
                trailing={o.tokensDelta !== null && <Trend delta={o.tokensDelta} format={fmtTokens} />}
              />
              <Metric
                label="Cost"
                value={fmtUsd(o.costCurrentMonth)}
                size="md"
                trailing={o.costDelta !== null && <Trend delta={o.costDelta} format={fmtUsd} />}
              />
            </div>
          </Card>
        </div>

        <Card as="section">
          <SectionLabel as="h2" size="lg">
            People
          </SectionLabel>
          <div style={{ overflowX: "auto" }}>
            <PeopleTable rows={o.people} monthKey={o.currentMonth} />
          </div>
        </Card>
      </Body>
    </>
  );
}

/** The grey page under the hero: one column of sections with even spacing. */
function Body({ children }: { children: React.ReactNode }) {
  return (
    <Container style={{ display: "flex", flexDirection: "column", gap: "var(--layout-section-gap)", paddingTop: "var(--space-11)" }}>
      {children}
    </Container>
  );
}

/** The landing hero's "Team · September 2026" card, with this month's real numbers. */
function TeamSummaryCard({
  o,
  monthLabel,
  prevMonthShort,
}: {
  o: TeamOverview;
  monthLabel: string;
  prevMonthShort?: string;
}) {
  return (
    <Card padding={9} style={{ borderRadius: "var(--radius-xl)", boxShadow: "var(--shadow-hero)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--space-5)" }}>
        <span style={{ fontSize: 14, fontWeight: "var(--weight-semibold)", color: "var(--text-secondary)" }}>Team AQ · {monthLabel}</span>
        <span
          style={{
            padding: "4px 12px",
            borderRadius: "var(--radius-full)",
            background: "var(--surface-sunken)",
            fontSize: 12,
            fontWeight: "var(--weight-semibold)",
            color: "var(--text-secondary)",
            whiteSpace: "nowrap",
          }}
        >
          {o.coverage.withCurrentMonth} {o.coverage.withCurrentMonth === 1 ? "person" : "people"}
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "flex-end", flexWrap: "wrap", gap: "var(--space-3) var(--space-6)", marginTop: "var(--space-7)" }}>
        <span style={{ font: "var(--type-metric-xl)", letterSpacing: "var(--tracking-metric)", color: "var(--text-accent)", fontVariantNumeric: "tabular-nums" }}>
          {o.avgAq ?? "—"}
        </span>
        <span style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)", paddingBottom: 8 }}>
          <span style={{ fontSize: 16, color: "var(--text-secondary)" }}>out of 100</span>
          {o.avgAqDelta !== null && <Trend delta={o.avgAqDelta} against={prevMonthShort} />}
        </span>
      </div>

      {o.teamAqTrend.length > 0 && (
        <div style={{ marginTop: "var(--space-7)" }}>
          <ColumnChart
            height={104}
            data={o.teamAqTrend.map((t) => ({ label: fmtMonthShort(t.monthKey), value: t.aq, emphasis: t.monthKey === o.currentMonth }))}
            ariaLabel="Team AQ over the last few months"
          />
        </div>
      )}

      <div style={{ height: 1, background: "var(--rule-default)", margin: "var(--space-8) 0 var(--space-6)" }} />

      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-5)" }}>
        <h2 style={{ margin: 0, fontSize: 14, fontWeight: "var(--weight-semibold)", color: "var(--text-secondary)" }}>Four pillars</h2>
        <Tooltip label={PILLAR_HINT} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
        {o.pillarAverages.map((p) => (
          <PillarBar key={p.name} name={p.name} weight={`${p.weight}%`} value={Math.round(p.avgScore)} max={p.weight} />
        ))}
      </div>
    </Card>
  );
}
