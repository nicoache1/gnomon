import { describe, expect, it } from "vitest";
import { columnFocus, columnHeight, columnValueText } from "@/lib/chart";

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

describe("columnHeight", () => {
  it("scales a value against the chart's top", () => {
    expect(columnHeight(50, 100, 60)).toBe(30);
  });

  it("keeps a small positive value visible", () => {
    expect(columnHeight(1, 100, 60)).toBe(6);
  });

  it("draws zero or no data as an empty slot, not a low score", () => {
    expect(columnHeight(0, 100, 60)).toBe(0);
    expect(columnHeight(-3, 100, 60)).toBe(0);
  });

  it("keeps a tiny positive value at the 6px floor", () => {
    expect(columnHeight(0.001, 100, 60)).toBe(6);
  });

  it("draws nothing when the chart has no top to scale against", () => {
    expect(columnHeight(5, 0, 60)).toBe(0);
  });

  it("never grows past the chart when a value exceeds an explicit max", () => {
    expect(columnHeight(140, 100, 60)).toBe(60);
  });
});

describe("columnValueText", () => {
  it("prints a real value", () => {
    expect(columnValueText(74)).toBe("74");
  });

  it("prints a dash for a month with no data, never a score of 0", () => {
    expect(columnValueText(0)).toBe("—");
    expect(columnValueText(-1)).toBe("—");
  });
});
