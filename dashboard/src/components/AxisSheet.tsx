import type { AxisExplanation, TermReading } from "@/lib/axis-guide";

const eyebrow: React.CSSProperties = {
  fontSize: 12,
  fontWeight: "var(--weight-semibold)",
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: "var(--text-tertiary)",
};

const sentence = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const fmtPoints = (n: number) => String(Number(n.toFixed(1)));

/**
 * The body of one axis's sheet: what it asks, where the person stands on its
 * level ladder, the one habit that moves them up, what was measured, and why.
 * The copy is the docs site's (src/data/metrics.json); the numbers are theirs.
 */
export function AxisSheet({ axis, titleId }: { axis: AxisExplanation; titleId: string }) {
  return (
    <>
      {/* Right padding keeps the eyebrow clear of the sheet's close button. */}
      <span style={{ ...eyebrow, display: "block", paddingRight: 44 }}>
        {axis.pillar} · {fmtPoints(axis.points)} of {axis.weight} points
      </span>
      <h2
        id={titleId}
        style={{
          margin: "var(--space-4) 0 var(--space-5)",
          fontFamily: "var(--font-hero)",
          fontWeight: "var(--weight-bold)",
          fontSize: 34,
          lineHeight: 1.1,
          letterSpacing: "var(--tracking-metric)",
        }}
      >
        {axis.name}
      </h2>
      <p style={{ margin: "0 0 var(--space-9)", fontSize: 17, lineHeight: 1.45, color: "var(--text-secondary)", textWrap: "pretty" }}>
        {axis.thesis}
      </p>

      {axis.ladder && <Ladder axis={axis} />}

      {axis.nextMove && (
        <div
          style={{
            margin: "var(--space-7) 0 0",
            padding: "var(--space-6) var(--space-7)",
            borderLeft: "4px solid var(--accent-mark)",
            borderRadius: "0 var(--radius-md) var(--radius-md) 0",
            background: "var(--surface-accent-subtle)",
          }}
        >
          <span style={{ ...eyebrow, color: "var(--text-accent)" }}>Your next move</span>
          <p style={{ margin: "var(--space-2) 0 0", fontSize: 16, fontWeight: "var(--weight-medium)", textWrap: "pretty" }}>
            {axis.nextMove}
          </p>
        </div>
      )}

      <h3 style={{ margin: "var(--space-10) 0 var(--space-4)", fontSize: 16, fontWeight: "var(--weight-semibold)" }}>
        What we measured this month
      </h3>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {axis.terms.map((t) => (
          <TermRow key={t.name} term={t} />
        ))}
      </ul>

      <details style={{ borderTop: "1px solid var(--rule-default)", padding: "var(--space-6) 0", marginTop: "var(--space-6)" }}>
        <summary>Why it matters</summary>
        <p style={{ margin: "var(--space-4) 0 0", fontSize: 14, color: "var(--text-secondary)", textWrap: "pretty" }}>{axis.why}</p>
      </details>
      <details open style={{ borderTop: "1px solid var(--rule-default)", borderBottom: "1px solid var(--rule-default)", padding: "var(--space-6) 0" }}>
        <summary>How to improve</summary>
        <p style={{ margin: "var(--space-4) 0 0", fontSize: 14, color: "var(--text-secondary)", textWrap: "pretty" }}>{axis.improve}</p>
      </details>
      <p style={{ margin: "var(--space-8) 0 0" }}>
        <a href={axis.docsUrl} target="_blank" rel="noopener noreferrer" style={{ fontWeight: "var(--weight-semibold)" }}>
          How {axis.name} is scored →
        </a>
      </p>
    </>
  );
}

/**
 * Novice at the bottom, Elite at the top. The track beside the rungs fills up
 * to the person's rung, where a pin carries their fill; the rung above is
 * marked as the next one.
 */
function Ladder({ axis }: { axis: AxisExplanation }) {
  const rungs = axis.ladder!.map((r, i) => ({ ...r, i })).reverse();
  const current = axis.ladder![axis.levelIndex];
  return (
    <ol
      aria-label={`Level on ${axis.name}: ${axis.fill} of 100, ${current.level}`}
      style={{
        listStyle: "none",
        margin: 0,
        padding: "var(--space-6) var(--space-7) var(--space-6) var(--space-5)",
        background: "var(--surface-sunken)",
        borderRadius: "var(--radius-lg)",
      }}
    >
      {rungs.map((r) => {
        const here = r.i === axis.levelIndex;
        const next = r.i === axis.levelIndex + 1;
        return (
          <li
            key={r.level}
            aria-current={here ? "step" : undefined}
            style={{ display: "grid", gridTemplateColumns: "44px 1fr", columnGap: "var(--space-5)" }}
          >
            <Track filled={r.i < axis.levelIndex} here={here} fill={axis.fill} first={r.i === axis.ladder!.length - 1} last={r.i === 0} />
            <div
              style={
                here
                  ? { margin: "var(--space-2) 0", padding: "var(--space-5) var(--space-6)", background: "var(--surface-raised)", borderRadius: "var(--radius-md)" }
                  : {
                      padding: "var(--space-4) 0",
                      borderBottom: r.i > 0 && r.i !== axis.levelIndex + 1 ? "1px solid var(--rule-default)" : "none",
                    }
              }
            >
              <div style={{ display: "flex", alignItems: "baseline", gap: "var(--space-4)", fontSize: here ? 15 : 14 }}>
                <span style={{ fontWeight: here ? "var(--weight-semibold)" : undefined, color: here || next ? "var(--text-primary)" : "var(--text-tertiary)" }}>
                  {r.level}
                  {here && " · you are here"}
                </span>
                {next && <span style={{ ...eyebrow, fontSize: 11, color: "var(--text-accent)" }}>Next</span>}
                <span data-figure style={{ marginLeft: "auto", fontSize: 12, color: "var(--text-tertiary)" }}>{r.floor}</span>
              </div>
              {here && (
                <p style={{ margin: "var(--space-3) 0 0", fontSize: 14, color: "var(--text-secondary)", textWrap: "pretty" }}>
                  {r.looksLike}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** One rung's slice of the vertical gauge. */
function Track({ filled, here, fill, first, last }: { filled: boolean; here: boolean; fill: number; first: boolean; last: boolean }) {
  const bar = (background: string, extra: React.CSSProperties = {}) => (
    <span aria-hidden="true" style={{ position: "absolute", left: "50%", width: 10, marginLeft: -5, background, ...extra }} />
  );
  return (
    <div style={{ position: "relative" }}>
      {here ? (
        <>
          {bar("var(--surface-raised)", { top: first ? "50%" : 0, height: first ? 0 : "50%", borderRadius: first ? 0 : undefined })}
          {bar("var(--accent-mark)", { top: "50%", bottom: 0, borderRadius: last ? "0 0 999px 999px" : undefined })}
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: 22,
              height: 22,
              transform: "translate(-50%, -50%)",
              borderRadius: "var(--radius-full)",
              background: "var(--surface-raised)",
              border: "4px solid var(--accent-mark)",
              boxSizing: "border-box",
            }}
          />
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              right: "calc(50% + 16px)",
              top: "50%",
              transform: "translateY(-50%)",
              fontFamily: "var(--font-hero)",
              fontWeight: "var(--weight-bold)",
              fontSize: 17,
              color: "var(--text-accent)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {fill}
          </span>
        </>
      ) : (
        bar(filled ? "var(--accent-mark)" : "var(--surface-raised)", {
          top: first ? "var(--space-4)" : 0,
          bottom: last ? "var(--space-4)" : 0,
          borderRadius: first ? "999px 999px 0 0" : last ? "0 0 999px 999px" : undefined,
        })
      )}
    </div>
  );
}

function TermRow({ term }: { term: TermReading }) {
  return (
    <li style={{ padding: "var(--space-5) 0", borderTop: "1px solid var(--rule-default)" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: "var(--space-4)", fontSize: 14 }}>
        <span>{term.name}</span>
        <span
          style={
            term.value == null
              ? { marginLeft: "auto", fontSize: 13, color: "var(--text-tertiary)" }
              : { marginLeft: "auto", fontFamily: "var(--font-hero)", fontWeight: "var(--weight-semibold)", fontVariantNumeric: "tabular-nums" }
          }
        >
          {term.value ?? "Not in this upload"}
        </span>
      </div>
      {term.progress != null && (
        <div
          role="img"
          aria-label={`${term.name}: ${Math.round(term.progress * 100)}% of full credit`}
          style={{ position: "relative", height: 6, marginTop: "var(--space-4)", background: "var(--chart-track)", borderRadius: "var(--radius-full)" }}
        >
          <span style={{ position: "absolute", inset: "0 auto 0 0", width: `${term.progress * 100}%`, background: "var(--chart-1)", borderRadius: "var(--radius-full)" }} />
        </div>
      )}
      <p style={{ margin: "var(--space-3) 0 0", fontSize: 13, color: "var(--text-tertiary)", textWrap: "pretty" }}>
        {term.definition} {sentence(term.target)}.
      </p>
    </li>
  );
}
