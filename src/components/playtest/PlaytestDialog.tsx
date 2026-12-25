"use client";
// Full-screen modal frame for the playtest: dialog role, focus trap and return, Escape
import type { ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { motion } from "@/components/ui/motion";
import { useDialogFocusReturn } from "@/hooks/useDialogFocusReturn";
import { isTextEntryTarget } from "@/components/playtest/key-targets";
import { cn } from "@/components/ui/utils";

/**
 * On a touch screen every button, list and field of the playtest is at least 44 px high, so a
 * thumb can play the game (I-117 requirement 6.1). One rule on the frame, so a control added
 * later is not forgotten; the dialogs opened over the playtest are outside it and size their own.
 * A button with a short label takes `TOUCH_MIN_WIDTH` for its width.
 */
const TOUCH_SIZED_CONTROLS =
  "[@media(pointer:coarse)]:[&_button]:min-h-11 [@media(pointer:coarse)]:[&_select]:min-h-11 [@media(pointer:coarse)]:[&_input:not([type=checkbox])]:min-h-11 [@media(pointer:coarse)]:[&_label:has([type=checkbox])]:min-h-11";

interface PlaytestDialogProps {
  readonly onClose: () => void;
  /**
   * What Escape does before it closes the playtest: returns true when it took the key, for
   * example to leave the selection on the battlefield.
   */
  readonly onEscape: () => boolean;
  /** The playtest, which must render a `ModalTitle` to name the dialog. */
  readonly children: ReactNode;
}

/**
 * The playtest's full-screen modal dialog.
 *
 * Focus moves to the first control on open, stays inside the playtest, and
 * goes back to the builder's Playtest button on close. Escape closes it unless
 * the focus is in a text field or `onEscape` takes the key: closing ends a
 * game that was not saved, so anything smaller that Escape can leave comes first.
 *
 * It covers the whole screen, so the frame pads by every safe-area inset: the
 * header stays clear of the notch and the hand above the home indicator (I-40
 * requirement 2.1). It is fixed to the viewport, so the body's side padding
 * does not move it, and it adds the side insets itself.
 */
export function PlaytestDialog({
  onClose,
  onEscape,
  children,
}: PlaytestDialogProps) {
  const focusReturn = useDialogFocusReturn();
  // The action log cancels an edit with Escape, so a text field keeps the key.
  const keepOpenIfTaken = (event: KeyboardEvent): void => {
    if (isTextEntryTarget(event.target) || onEscape()) event.preventDefault();
  };

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Content
          asChild
          {...focusReturn}
          onEscapeKeyDown={keepOpenIfTaken}
        >
          <motion.div
            className={cn(
              "fixed inset-0 z-50 flex flex-col bg-[var(--background)] safe-pt-0 safe-pb-0 safe-px-0 text-[var(--text-primary)]",
              TOUCH_SIZED_CONTROLS
            )}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            {children}
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
