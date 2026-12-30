/**
 * The frame of the pages a gift link leads to: the way home, one title and what follows.
 *
 * Collection context (ui), no state, rendered on the server.
 *
 * @module components/collection/wanted/gifts/GiftFrame
 */
import type { ReactNode } from "react";
import { ShareTopBar } from "@/components/layout/ShareTopBar";

export function GiftFrame({
  status,
  title,
  children,
}: {
  /** What kind of page it is, in the bar at the top. */
  readonly status: string;
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--background)]">
      <ShareTopBar status={status} />
      <main
        id="main-content"
        className="mx-auto w-full max-w-3xl flex-1 space-y-8 px-4 py-8 text-sm text-[var(--text-secondary)] md:px-6 md:py-10"
      >
        <h1 className="text-[28px] leading-9 font-semibold tracking-tight text-[var(--text-primary)]">
          {title}
        </h1>
        {children}
      </main>
    </div>
  );
}
