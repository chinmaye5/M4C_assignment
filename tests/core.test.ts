import { describe, it, expect } from "vitest";
import { classify } from "../lib/risk";
import { grantFacts, grantOptions } from "../lib/grants";
import { MONTHS } from "../lib/data";
import { select, summarize } from "../lib/metrics";

describe("risk thresholds", () => {
  it("classifies at the boundaries", () => {
    expect(classify(75)).toBe("On Track");
    expect(classify(74.99)).toBe("Behind");
    expect(classify(60)).toBe("Behind");
    expect(classify(59.99)).toBe("At Risk");
    expect(classify(35)).toBe("At Risk");
    expect(classify(34.99)).toBe("Critical");
  });
});

describe("metrics", () => {
  it("computes September totals", () => {
    const s = summarize(select({ month: "2025-09" }));
    expect(s.schools).toBe(2300);
    expect(s.enrollment).toBe(402142);
    expect(s.attendance).toBe(487336);
  });
  it("applies grade and subject filters", () => {
    const all = summarize(select({ month: "2025-09" }));
    const c7 = summarize(select({ month: "2025-09" }), "7", "Math");
    expect(c7.enrollment).toBeLessThan(all.enrollment);
  });
});

describe("grant facts reconcile with the grant file", () => {
  for (const g of grantOptions()) for (const m of MONTHS) {
    it(`${g.id} ${m}`, () => expect(grantFacts(g.id, m)?.reconciles).toBe(true));
  }
});
