/**
 * The public deck page and the share page offer an export (I-50 requirement
 * 5.2) without putting the dialog or the exporters in their first load, which
 * `perf-budgets.json` caps (I-71 slice 7). Most visitors only read the deck.
 *
 * It walks the static imports from each page (`test/first-load-graph`); the
 * build's own measure is `scripts/check-bundle-budget.mjs`, in CI.
 */
import { describe, expect, it } from "vitest";
import { dynamicTargetsOf, staticGraphOf } from "@/test/first-load-graph";

const DIALOG = "src/components/deck/ViewerExportDialog.tsx";

/** What only the dialog needs. */
const EXPORT_CODE = [
  DIALOG,
  "src/components/deck/ExportModal.tsx",
  "src/lib/deck/export.ts",
  "src/lib/deck/viewer-export-deck.ts",
];

describe.each([
  "src/app/[locale]/deck/[id]/page.tsx",
  "src/app/[locale]/share/[token]/page.tsx",
])("the first load of %s", (page) => {
  const firstLoad = staticGraphOf(page);

  it("holds none of the export's code", () => {
    expect(EXPORT_CODE.filter((file) => firstLoad.has(file))).toEqual([]);
  });

  // The dialog window and its libraries (Radix, Framer Motion) weigh more than
  // the room either page has left; these pages open no other `Modal`.
  it("holds no dialog window", () => {
    expect(firstLoad.has("src/components/ui/Modal.tsx")).toBe(false);
  });

  it("reaches the export dialog through a dynamic import", () => {
    expect(dynamicTargetsOf(firstLoad).has(DIALOG)).toBe(true);
  });
});
