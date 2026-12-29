/**
 * A project page's first load leaves out its checklist, which it shows only after a press
 * (I-113 slice 3; I-71 slice 7), as the collection's does with its dialogs.
 *
 * It walks the static imports from the page (`test/first-load-graph`). The build's own measure is
 * `scripts/check-bundle-budget.mjs`, in CI.
 */
import { expect, it } from "vitest";
import { dynamicTargetsOf, staticGraphOf } from "@/test/first-load-graph";

it("loads the checklist, its paper and its CSV only on demand", () => {
  const firstLoad = staticGraphOf("src/app/[locale]/projects/[id]/page.tsx");
  const dialog = "src/components/deck/projects/ChecklistDialog.tsx";

  expect(dynamicTargetsOf(firstLoad)).toContain(dialog);
  expect(
    [
      dialog,
      "src/lib/deck/projects/checklist-paper.ts",
      "src/lib/deck/projects/project-checklist.ts",
      "src/lib/print-html-document.ts",
    ].filter((file) => firstLoad.has(file))
  ).toEqual([]);
});
