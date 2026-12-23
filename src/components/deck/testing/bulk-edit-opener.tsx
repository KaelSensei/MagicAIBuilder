/**
 * The Bulk Edit dialog behind a plain button, for the dialog's own tests: its
 * code is already here, so a press opens it at once. How the builder's button
 * loads that code is `BulkEditButton.test.tsx`'s subject.
 *
 * @module deck/testing/bulk-edit-opener
 */
import { useState } from "react";
import type { Deck } from "@/lib/deck/types";
import { BulkEditModal } from "@/components/deck/BulkEditModal";

/** An "Open bulk edit" button and the dialog it opens on `deck`. */
export function BulkEditOpener({ deck }: { readonly deck: Deck }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open bulk edit
      </button>
      <BulkEditModal deck={deck} open={open} onOpenChange={setOpen} />
    </>
  );
}
