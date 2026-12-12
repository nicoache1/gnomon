import { CopyCommand } from "@/components/CopyCommand";
import { RevealToken } from "@/components/RevealToken";

/** How a teammate gets a month onto this dashboard, in the order they do it. */
export function UploadSteps({ command }: { command: string }) {
  return (
    <ol className="gn-steps">
      <Step n={1} title="Run this in a terminal">
        <CopyCommand command={command} />
      </Step>
      <Step n={2} title="Sign in with the team token">
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          <span>A browser tab opens. Paste the team token there:</span>
          <RevealToken />
        </div>
      </Step>
      <Step n={3} title="Refresh this page">
        Their month shows up here, scored. Everyone else repeats steps 1 and 2.
      </Step>
    </ol>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li>
      <span className="gn-step-n" aria-hidden="true">
        {n}
      </span>
      <span style={{ font: "var(--type-title-sm)", color: "var(--text-primary)", alignSelf: "center" }}>{title}</span>
      <div style={{ font: "var(--type-body)", color: "var(--text-secondary)", textWrap: "pretty" }}>{children}</div>
    </li>
  );
}
