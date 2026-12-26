"use client";
/**
 * What a phone has under the builder's panels: the toolbar, and the More sheet
 * it opens (I-37 requirements 11.1 and 11.2).
 *
 * @module components/builder/BuilderPhoneControls
 */
import { useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import type { BuilderMoreSheetProps } from "@/components/builder/BuilderMoreSheet";
import { BuilderMoreSheetSlot } from "@/components/builder/BuilderMoreSheetSlot";
import {
  BuilderPhoneToolbar,
  type BuilderPhoneToolbarProps,
} from "@/components/builder/BuilderPhoneToolbar";

/** Props of {@link BuilderPhoneControls}. */
export interface BuilderPhoneControlsProps
  extends
    Omit<BuilderPhoneToolbarProps, "onMore" | "moreButtonRef">,
    Omit<BuilderMoreSheetProps, "onStatistics" | "onClose"> {
  /** The statistics' panel, which takes the focus when More opens it. */
  readonly statsPanelRef: RefObject<HTMLElement | null>;
}

/**
 * The toolbar and its sheet. An action that leaves the sheet acts once it is
 * closed, with the focus on More: a dialog it opens gives the focus back there.
 */
export function BuilderPhoneControls({
  deckId,
  statsPanelRef,
  onPlaytest,
  onExport,
  onShare,
  children,
  ...toolbar
}: BuilderPhoneControlsProps) {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const closeMore = () => setIsMoreOpen(false);

  const leaveFor = (act: () => void) => () => {
    // At once: the sheet's focus trap would fetch the focus back.
    flushSync(closeMore);
    moreButtonRef.current?.focus();
    act();
  };
  const showStatistics = () => {
    // A hidden panel takes no focus.
    flushSync(() => toolbar.onShowPanel("stats"));
    statsPanelRef.current?.focus();
  };

  return (
    <>
      <BuilderPhoneToolbar
        {...toolbar}
        moreButtonRef={moreButtonRef}
        onMore={() => setIsMoreOpen(true)}
      />
      <BuilderMoreSheetSlot
        open={isMoreOpen}
        deckId={deckId}
        onStatistics={leaveFor(showStatistics)}
        onPlaytest={leaveFor(onPlaytest)}
        onExport={leaveFor(onExport)}
        onShare={onShare && leaveFor(onShare)}
        onClose={closeMore}
      >
        {children}
      </BuilderMoreSheetSlot>
    </>
  );
}
