"use client";
/**
 * The builder's frame around an open deck: the site header, the guest deck's
 * notice, and the deck itself in the page's main landmark.
 *
 * The frame is as tall as the window and never scrolls: the panels inside do.
 *
 * @module components/builder/BuilderFrame
 */
import type { ReactNode } from "react";
import { GuestDeckNotice } from "@/components/builder/GuestDeckNotice";
import { Header } from "@/components/layout/Header";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";

/** Props of {@link BuilderFrame}. */
export interface BuilderFrameProps {
  /** The open deck; the header imports into it, and the guest deck gets its notice. */
  readonly deckId: string;
  /** The deck's title bar, its panels and its summary bar, stacked. */
  readonly children: ReactNode;
}

/**
 * Lays out an open deck under the site header. `main` leaves the header and
 * the notice out, so the skip link leads to the deck's title bar.
 */
export function BuilderFrame({ deckId, children }: BuilderFrameProps) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <Header deckId={deckId} />
      {deckId === GUEST_DECK_ID && <GuestDeckNotice />}
      <main id="main-content" className="flex min-h-0 flex-1 flex-col">
        {children}
      </main>
    </div>
  );
}
