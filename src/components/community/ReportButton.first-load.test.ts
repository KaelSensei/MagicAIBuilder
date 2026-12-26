/**
 * Every page with a report button leaves the dialog out of its first load
 * (I-71 slice 7), and the builder leaves out the button too: it is in the card
 * packages panel, which loads once opened.
 *
 * It walks the static imports (`test/first-load-graph`); the build's own
 * measure is `scripts/check-bundle-budget.mjs`, in CI.
 */
import { describe, expect, it } from "vitest";
import { dynamicTargetsOf, staticGraphOf } from "@/test/first-load-graph";

const BUTTON = "src/components/community/ReportButton.tsx";
const DIALOG = "src/components/community/ReportDialog.tsx";

/** What only the dialog needs. */
const DIALOG_CODE = [
  DIALOG,
  "src/components/community/ReportForm.tsx",
  "src/lib/community/reports/report-client.ts",
  "src/lib/community/reports/report-contract.ts",
];

describe.each([
  "src/app/[locale]/deck/[id]/page.tsx",
  "src/app/[locale]/share/[token]/page.tsx",
  "src/app/[locale]/u/[username]/page.tsx",
])("the first load of %s", (page) => {
  it("has the button, and only a dynamic import of its dialog", () => {
    const firstLoad = staticGraphOf(page);

    expect(firstLoad.has(BUTTON)).toBe(true);
    expect(DIALOG_CODE.filter((file) => firstLoad.has(file))).toEqual([]);
    expect(firstLoad.has("src/components/ui/Modal.tsx")).toBe(false);
    expect(dynamicTargetsOf(firstLoad).has(DIALOG)).toBe(true);
  });
});

it("brings nothing of reports to the builder's first load", () => {
  const firstLoad = staticGraphOf("src/app/[locale]/builder/[deckId]/page.tsx");

  expect(
    [BUTTON, ...DIALOG_CODE].filter((file) => firstLoad.has(file))
  ).toEqual([]);
});
