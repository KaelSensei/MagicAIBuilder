"use client";
/**
 * What the dialogs that move the main build share: their frame, the read of the deck's lists, a
 * step that takes the focus, and the buttons at the bottom (I-55 slice 7).
 *
 * Deck building (ui), loaded with `PromoteDialog`, `MakeMainDialog` and `RestorePreviewDialog`.
 *
 * @module builder/builds/MoveMainDialog
 */
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/components/ui/utils";
import type { BuildAddress, OpenBuild } from "@/lib/deck/builds/build-editor";
import type { DeckBuildCards } from "@/lib/deck/builds/deck-build-cards";
import { useDeckBuildCards } from "./use-deck-builds";

/** Props of a dialog that moves the main build from the build on screen. */
export interface MoveMainDialogProps {
  readonly address: BuildAddress;
  readonly build: OpenBuild;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** The frame. It keeps one height, so that nothing moves when the lists arrive. */
export function MoveMainFrame({
  open,
  title,
  onClose,
  returnFocusFallback,
  children,
}: {
  readonly open: boolean;
  readonly title: string;
  readonly onClose: () => void;
  readonly returnFocusFallback?: () => HTMLElement | null;
  /** Mounted anew each time the dialog opens. */
  readonly children: ReactNode;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      maxWidth="max-w-2xl"
      className={cn(
        MODAL_PHONE_SHEET,
        "h-dvh [scrollbar-gutter:stable] sm:h-[min(44rem,calc(100dvh-2rem))]"
      )}
      returnFocusFallback={returnFocusFallback}
    >
      <div className="space-y-4 px-5 pt-4 text-sm text-[var(--text-primary)]">
        {children}
      </div>
    </Modal>
  );
}

/** Reads every list of the deck as stored now, then shows what is asked of them. */
export function ReadLists({
  deckId,
  hasUnsaved,
  children,
}: {
  readonly deckId: string;
  /** Whether edits of the build on screen still wait: the lists stored are not the ones shown. */
  readonly hasUnsaved: boolean;
  readonly children: (lists: DeckBuildCards) => ReactNode;
}) {
  const t = useTranslations("builder.builds");
  const { data, isError, isFetchedAfterMount, refetch } = useDeckBuildCards(
    deckId,
    !hasUnsaved
  );
  if (hasUnsaved) return <output className="pb-4">{t("move.unsaved")}</output>;
  if (data && isFetchedAfterMount) return children(data);
  if (!isError) return <output className="pb-4">{t("move.loading")}</output>;
  return (
    <div className="space-y-2 pb-4">
      <ErrorLine className="text-sm">{t("move.loadFailed")}</ErrorLine>
      <Button variant="secondary" onClick={() => void refetch()}>
        {t("dialog.retry")}
      </Button>
    </div>
  );
}

/** The heading of a step that replaced another: the button pressed is gone, so it takes the focus. */
export function StepHeading({ children }: { readonly children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <h3 ref={heading} tabIndex={-1} className="font-semibold">
      {children}
    </h3>
  );
}

/** The buttons, in reach while the dialog scrolls. */
export function MoveMainActions({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <div className="sticky safe-bottom-0 flex flex-wrap justify-end gap-2 bg-[var(--surface)] pb-4 pt-2">
      {children}
    </div>
  );
}

/** Why the last try did nothing, then the way out and the button that makes the move. */
export function MoveMainConfirm({
  isBusy,
  failure,
  backLabel,
  onBack,
  confirmLabel,
  onConfirm,
}: {
  readonly isBusy: boolean;
  /** In the player's language; null before a try. */
  readonly failure: string | null;
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly confirmLabel: string;
  /** Null when there is nothing to confirm. */
  readonly onConfirm: (() => void) | null;
}) {
  const t = useTranslations("builder.builds.move");
  return (
    <MoveMainActions>
      {failure && (
        <ErrorLine className="basis-full text-sm">{failure}</ErrorLine>
      )}
      <Button
        variant="secondary"
        onClick={() => {
          if (!isBusy) onBack();
        }}
      >
        {backLabel}
      </Button>
      {onConfirm && (
        <Button
          // Not `disabled`: a refusal would then find the keyboard nowhere.
          aria-disabled={isBusy}
          className="aria-disabled:opacity-50"
          onClick={() => {
            if (!isBusy) onConfirm();
          }}
        >
          {isBusy ? t("sending") : confirmLabel}
        </Button>
      )}
    </MoveMainActions>
  );
}
