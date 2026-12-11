export type ColumnDatum = { label: string; value: number; emphasis?: boolean };

/**
 * The landing's month blocks: wide rounded bars, the emphasised month in full
 * pink, the one before it a step lighter, older ones pale. The caption under
 * each bar reads "Jun · 74" — the value sits in its own span so it can be
 * found on its own.
 */
export function ColumnChart({
  data,
  height = 96,
  gap,
  max,
  ariaLabel,
}: {
  data: ColumnDatum[];
  height?: number;
  gap?: string;
  max?: number;
  ariaLabel?: string;
}) {
  const top = max ?? Math.max(...data.map((d) => d.value), 1);
  const emphasisIndex = data.findIndex((d) => d.emphasis);
  const focus = emphasisIndex === -1 ? data.length - 1 : emphasisIndex;
  const barArea = height - 22; // room for the caption

  const fill = (i: number) => (i === focus ? "var(--chart-1)" : i === focus - 1 ? "var(--chart-prev)" : "var(--chart-3)");

  return (
    <div
      role="img"
      aria-label={ariaLabel ?? data.map((d) => `${d.label} ${d.value}`).join(", ")}
      style={{ display: "flex", alignItems: "flex-end", gap: gap ?? "var(--space-5)", height }}
    >
      {data.map((d, i) => (
        <div key={d.label} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: "var(--space-3)" }}>
          <div
            style={{
              height: Math.max(6, Math.round((Math.max(0, d.value) / top) * barArea)),
              background: fill(i),
              borderRadius: "var(--radius-sm)",
            }}
          />
          <span
            style={{
              fontSize: "var(--size-label)",
              color: i === focus ? "var(--text-primary)" : "var(--text-secondary)",
              fontWeight: i === focus ? "var(--weight-semibold)" : "var(--weight-regular)",
              whiteSpace: "nowrap",
            }}
          >
            {d.label} · <span style={{ fontVariantNumeric: "tabular-nums" }}>{d.value}</span>
          </span>
        </div>
      ))}
    </div>
  );
}
