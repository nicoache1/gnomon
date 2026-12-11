import { describe, expect, it } from "vitest";
import { columnFocus } from "@/lib/chart";

describe("columnFocus", () => {
  it("focuses the bar marked as emphasised", () => {
    expect(columnFocus([{ emphasis: false }, { emphasis: true }, { emphasis: false }])).toBe(1);
  });

  it("focuses the last bar when no bar says anything about emphasis", () => {
    expect(columnFocus([{}, {}, {}])).toBe(2);
  });

  it("focuses nothing when every bar is explicitly not emphasised", () => {
    expect(columnFocus([{ emphasis: false }, { emphasis: false }])).toBe(-1);
  });
});
