import { describe, expect, it } from "vitest";
import { summarizeAcquisitionPlan } from "./acquisition-plan-summary";

// What the panel shows of these totals is tested in
// src/components/collection/AcquisitionPlanPanel.unpriced-total.test.tsx.
describe("summarizeAcquisitionPlan", () => {
  it("knows that a plan with nothing to buy now costs nothing", () => {
    const deferredOnly = {
      acquireQuantity: 0,
      deferredQuantity: 1,
      price: null,
    };

    expect(summarizeAcquisitionPlan([deferredOnly]).knownCost).toBe(0);
  });
});
