"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ds/Button";

type Status = "idle" | "copied" | "failed";

const LABEL: Record<Status, string> = { idle: "Copy upload command", copied: "Copied", failed: "Copy failed" };

/**
 * The header's copy button for the upload command. The Clipboard API only
 * exists on HTTPS and localhost, so a plain-HTTP deployment falls back to
 * execCommand on a hidden textarea; the command also sits in the tooltip.
 */
export function CopyUploadCommand({ command }: { command: string }) {
  const [status, setStatus] = useState<Status>("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy(): Promise<void> {
    let ok = false;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(command);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      const area = document.createElement("textarea");
      area.value = command;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      ok = document.execCommand?.("copy") ?? false;
      area.remove();
    }
    setStatus(ok ? "copied" : "failed");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus("idle"), 2000);
  }

  return (
    <span title={command}>
      <Button variant="secondary" size="sm" onClick={copy}>
        <span aria-live="polite">{LABEL[status]}</span>
      </Button>
    </span>
  );
}
