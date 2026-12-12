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

/**
 * A column's height in px. Values are clamped to the chart's top so an explicit
 * `max` never lets a bar overflow; any positive value stays at least 6px tall;
 * zero (a month with no data) gets no bar at all, so it never reads as a low score.
 */
export function columnHeight(value: number, top: number, area: number): number {
  if (value <= 0 || top <= 0) return 0;
  return Math.max(6, Math.round((Math.min(value, top) / top) * area));
}

/** A column has data when its value is above 0; 0 or less means nobody was measured. */
export function hasColumnData(value: number): boolean {
  return value > 0;
}

/** The caption value for a column: the number, or "—" when there is no data. */
export function columnValueText(value: number): string {
  return hasColumnData(value) ? String(value) : "—";
}
