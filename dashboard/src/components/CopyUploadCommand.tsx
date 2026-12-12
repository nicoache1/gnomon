"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ds/Button";

/**
 * The header's "Upload metrics" button: a dialog with the upload command for
 * this server and a Copy button, the way mirdash offers it. The Clipboard API
 * only exists on HTTPS and localhost, so a plain-HTTP deployment falls back to
 * selecting the command for Ctrl+C.
 */
export function CopyUploadCommand({ command }: { command: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const code = useRef<HTMLElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [copied, setCopied] = useState<"idle" | "copied" | "manual">("idle");
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(command);
      setCopied("copied");
    } catch {
      const node = code.current;
      const selection = window.getSelection();
      if (node && selection) {
        const range = document.createRange();
        range.selectNodeContents(node);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      setCopied("manual");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied("idle"), 2000);
  }

  return (
    <>
      <Button variant="secondary" size="sm" iconLeft={<UploadIcon />} onClick={() => dialog.current?.showModal()}>
        Upload metrics
      </Button>
      <dialog
        ref={dialog}
        className="gn-dialog"
        aria-labelledby="upload-dialog-title"
        onClick={(e) => {
          // A click on the backdrop lands on the dialog itself.
          if (e.target === dialog.current) dialog.current?.close();
        }}
      >
        <div className="gn-dialog-body">
          <div className="gn-dialog-head">
            <h2 id="upload-dialog-title" className="gn-dialog-title">
              Upload your metrics
            </h2>
            <button type="button" className="gn-dialog-close" aria-label="Close" onClick={() => dialog.current?.close()}>
              <CloseIcon />
            </button>
          </div>
          <p className="gn-dialog-text">Run this command to upload your local AI metrics.</p>
          <p className="gn-dialog-note">
            Requires{" "}
            <a href="https://docs.astral.sh/uv/getting-started/installation/" target="_blank" rel="noopener noreferrer">
              uv
            </a>{" "}
            installed
          </p>
          <div className="gn-command">
            <code ref={code} className="gn-command-text" title={command}>
              {command}
            </code>
            <Button variant="secondary" size="sm" onClick={copy} iconLeft={copied === "copied" ? <CheckIcon /> : <CopyIcon />}>
              <span aria-live="polite">{copied === "copied" ? "Copied!" : copied === "manual" ? "Press Ctrl+C" : "Copy"}</span>
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}

function UploadIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 10.5V2.75M4.75 6 8 2.75 11.25 6M2.75 10.75v1.5c0 .55.45 1 1 1h8.5c.55 0 1-.45 1-1v-1.5" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="5.25" y="5.25" width="8.5" height="8.5" rx="1.75" />
      <path d="M10.75 5.25V3.5a1.25 1.25 0 0 0-1.25-1.25h-6A1.25 1.25 0 0 0 2.25 3.5v6a1.25 1.25 0 0 0 1.25 1.25h1.75" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.25 8.5l3 3 6.5-7" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}
