/**
 * Quick add as the builder page holds it, for the tests that need the palette
 * without the page (I-37).
 *
 * @module search/testing/quick-add
 */
import { useState, type ComponentProps } from "react";
import {
  QuickAddButton,
  QuickAddPaletteHost,
} from "@/components/search/QuickAddPaletteHost";

/** The title bar's button and the palette, with the page's one open state between them. */
export function QuickAdd(
  host: Omit<
    ComponentProps<typeof QuickAddPaletteHost>,
    "open" | "onOpenChange"
  >
) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <QuickAddButton onPress={() => setOpen(true)} />
      <QuickAddPaletteHost {...host} open={open} onOpenChange={setOpen} />
    </>
  );
}
