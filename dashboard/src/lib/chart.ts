/**
 * Which bar of a column chart is the focused month. An explicit `emphasis`
 * wins; when no bar sets it at all, the latest (last) bar is the focus; when
 * every bar is explicitly not emphasised (the month on screen is outside the
 * window), nothing is focused rather than implying the latest month is current.
 */
export function columnFocus(data: { emphasis?: boolean }[]): number {
  const marked = data.findIndex((d) => d.emphasis);
  if (marked !== -1) return marked;
  return data.every((d) => d.emphasis === undefined) ? data.length - 1 : -1;
}
