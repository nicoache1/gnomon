"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { AxisExplanation } from "@/lib/axis-guide";
import { PillarBar } from "@/components/ds/PillarBar";
import { AxisSheet } from "@/components/AxisSheet";

export type AxisRow = {
  /** The upload's axis name: stable key. */
  key: string;
  weight: number;
  score: number;
  startHere: boolean;
  /** Null when the docs no longer describe this axis: the row stays plain. */
  explanation: AxisExplanation | null;
};

/** Sits above the row rather than beside the name, so narrow cards never wrap it. */
const startHereTag = (
  <span
    style={{
      display: "block",
      marginBottom: "var(--space-1)",
      fontSize: 11,
      fontWeight: "var(--weight-semibold)",
      letterSpacing: "0.06em",
      textTransform: "uppercase",
      color: "var(--text-accent)",
    }}
  >
    Start here
  </span>
);

/**
 * One pillar's axis rows. An explained axis is a button that opens its sheet in
 * a modal <dialog>: Escape, the close button or a click on the backdrop close
 * it, and the browser hands focus back to the row that opened it.
 */
export function AxisList({ axes }: { axes: AxisRow[] }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const open = axes.find((a) => a.key === openKey)?.explanation ?? null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
  }, [open]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
      {axes.map((a) => {
        const bar = (
          <>
            {a.startHere && startHereTag}
            <PillarBar name={a.explanation?.name ?? a.key} value={Number(a.score.toFixed(1))} max={a.weight || 100} size="sm" />
          </>
        );
        return a.explanation ? (
          <button
            key={a.key}
            type="button"
            className="gn-axis-row"
            aria-haspopup="dialog"
            aria-label={`${a.explanation.name}${a.startHere ? ", start here" : ""}: what it measures and how to improve`}
            onClick={() => setOpenKey(a.key)}
          >
            {bar}
          </button>
        ) : (
          <div key={a.key} style={{ padding: "var(--space-3) 0" }}>
            {bar}
          </div>
        );
      })}

      <dialog
        ref={dialogRef}
        className="gn-axis-sheet"
        aria-labelledby={titleId}
        onClose={() => setOpenKey(null)}
        onClick={(e) => {
          // A click that lands on the <dialog> itself (not its content) is the backdrop.
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        {open && (
          <div className="gn-axis-sheet__body">
            <button
              type="button"
              aria-label="Close"
              onClick={() => dialogRef.current?.close()}
              style={{
                position: "absolute",
                top: "var(--space-8)",
                right: "var(--space-8)",
                width: 32,
                height: 32,
                border: 0,
                borderRadius: "var(--radius-full)",
                background: "var(--surface-sunken)",
                color: "var(--text-secondary)",
                fontSize: 15,
                cursor: "pointer",
              }}
            >
              ✕
              </button>
            <AxisSheet axis={open} titleId={titleId} />
          </div>
        )}
      </dialog>
    </div>
  );
}
