"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ds/Button";

type Status = "idle" | "copied" | "manual";

const LABEL: Record<Status, string> = { idle: "Copy", copied: "Copied", manual: "Press Ctrl+C" };

/**
 * A shell command in its own block, with a button that copies it. The
 * Clipboard API only exists on HTTPS and localhost, so a dashboard served over
 * plain HTTP on an IP falls back to execCommand; if that fails too, the
 * command is left selected for a manual copy.
 */
export function CopyCommand({ command }: { command: string }) {
  const codeRef = useRef<HTMLElement>(null);
  const [status, setStatus] = useState<Status>("idle");

  function selectCommand(): void {
    const code = codeRef.current;
    const selection = window.getSelection();
    if (!code || !selection) return;
    const range = document.createRange();
    range.selectNodeContents(code);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  async function copy(): Promise<void> {
    let ok = false;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(command);
        ok = true;
      }
    } catch {
      // Denied or unavailable: fall through to the legacy path.
    }
    if (!ok) {
      selectCommand();
      ok = document.execCommand?.("copy") ?? false;
    }
    setStatus(ok ? "copied" : "manual");
    if (ok) window.setTimeout(() => setStatus("idle"), 2000);
  }

  return (
    <span style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", maxWidth: "100%" }}>
      <code
        ref={codeRef}
        style={{
          flex: "1 1 auto",
          minWidth: 0,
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
        {command}
      </code>
      <Button variant="secondary" size="sm" ariaLabel="Copy command" onClick={copy}>
        <span aria-live="polite">{LABEL[status]}</span>
      </Button>
    </span>
  );
}
