"use client";
/**
 * The app's own question before a change: a title that names what changes, a
 * line or a field, then Cancel and the button that does it.
 *
 * Shared UI, on `Modal`. It replaces the browser's `confirm` and `prompt`,
 * which `no-alert` refuses: they do not look like the app, cannot say why a
 * change failed, and some installed apps never show them. On a phone it is a
 * sheet at the bottom edge (I-117 requirement 5.1).
 * Not responsible for: the request and its state (`useConfirmedAction`).
 *
 * @module ui/ConfirmDialog
 */
import type { ReactNode, SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "./Button";
import { MODAL_PHONE_SHEET } from "./dialog-layout";
import { Modal } from "./Modal";
import { TOUCH_MIN_HEIGHT } from "./target-size";
import { cn } from "./utils";

/** The look of the button that confirms: a change that takes something away is red. */
const TONE_CLASS = {
  danger: "bg-red-600 text-white hover:bg-red-700",
  primary: "",
} as const;

/** Props of {@link ConfirmDialog}. */
export interface ConfirmDialogProps {
  readonly open: boolean;
  /** Names the dialog and what it changes. */
  readonly title: string;
  /** What the confirming button says now, its wording while it works included. */
  readonly confirmLabel: ReactNode;
  /** Red unless told otherwise: most questions precede a deletion. */
  readonly tone?: keyof typeof TONE_CLASS;
  /** The change is on its way: the dialog neither closes nor sends it twice. */
  readonly busy: boolean;
  /** Holds the confirming button back for another reason, such as an empty name. */
  readonly confirmDisabled?: boolean;
  /** Why the last try failed, as an alert, or nothing. */
  readonly failure?: ReactNode;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
  /** Where focus goes when the button that asked is gone or disabled (`Modal`). */
  readonly returnFocusFallback?: () => HTMLElement | null;
  /** What the change does, or the field it needs. */
  readonly children: ReactNode;
}

/**
 * Asks before a change. It opens on its field, where Enter confirms, or
 * without one on Cancel, the choice that changes nothing.
 */
export function ConfirmDialog({
  open,
  title,
  confirmLabel,
  tone = "danger",
  busy,
  confirmDisabled = false,
  failure,
  onConfirm,
  onClose,
  returnFocusFallback,
  children,
}: ConfirmDialogProps) {
  const t = useTranslations("dialogs");

  const close = () => {
    if (!busy) onClose();
  };
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    // React bubbles the event through the portal, to a form the dialog was opened from.
    event.stopPropagation();
    if (!busy) onConfirm();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={title}
      maxWidth="max-w-md"
      className={MODAL_PHONE_SHEET}
      showClose={false}
      returnFocusFallback={returnFocusFallback}
    >
      <form onSubmit={submit} className="space-y-4 px-5 py-4">
        <div className="space-y-2 text-sm text-[var(--text-secondary)]">
          {children}
        </div>
        {failure}
        {/* On screen while a long question scrolls: the form's own bottom padding goes under the
            buttons, and the sheet already pads the home indicator. */}
        <div className="sticky safe-bottom-0 -mb-4 flex justify-end gap-2 bg-[var(--surface)] pb-4">
          <Button
            variant="secondary"
            onClick={close}
            className={TOUCH_MIN_HEIGHT}
          >
            {t("cancel")}
          </Button>
          <Button
            type="submit"
            disabled={confirmDisabled}
            // Not `disabled`: the browser would take the focus off the button just
            // pressed, and a refusal would leave the keyboard nowhere.
            aria-disabled={busy}
            className={cn(
              TOUCH_MIN_HEIGHT,
              TONE_CLASS[tone],
              "aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
            )}
          >
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
