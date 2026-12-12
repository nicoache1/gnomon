/**
 * The gnomon mark: a single-story "g" whose bowl is a dial, with one quarter read in pink.
 * The ink follows the surrounding text colour; the reading uses --accent-mark.
 */
export function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="28" cy="26" r="15" fill="none" stroke="currentColor" strokeWidth="7" />
      <path d="M28 26V14.5A11.5 11.5 0 0 1 39.5 26z" fill="var(--accent-mark)" />
      <path
        d="M43 11v31c0 10-7 14-15 14-6 0-11-2-14-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
      />
    </svg>
  );
}
