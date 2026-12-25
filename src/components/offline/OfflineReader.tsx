"use client";
/**
 * The offline page's content (I-19 slice 3): the deck saved on this device, or
 * why there is none to read.
 *
 * It loads no code on demand: only what the page's HTML names is saved with it
 * (`offline/page-files`). Its links are plain anchors, which load a whole page
 * and so reach the live site as soon as there is a connection.
 *
 * @module components/offline/OfflineReader
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { DECK_PAGE_CLASS } from "@/components/deck/deck-showcase-layout";
import { useSavedDeck, type SavedDeckView } from "@/hooks/useSavedDeck";
import { browserSavedCopy } from "@/lib/offline/browser-copy";
import type { SavedCopy } from "@/lib/offline/saved-copy";
import { OfflineDeckView } from "./OfflineDeckView";
import { OfflineLinks } from "./OfflineLinks";

/** The states that show a sentence in place of a deck. */
type ClosedView = Exclude<SavedDeckView, { readonly kind: "opening" | "open" }>;

/** The message names of a closed state: its title, then what to do. */
function closedTexts(view: ClosedView) {
  switch (view.kind) {
    case "none":
      return { title: "noneTitle", body: "none" } as const;
    case "withdrawn":
      return { title: "withdrawnTitle", body: view.reason } as const;
    case "clockBehind":
      return { title: "clockTitle", body: "clock" } as const;
    case "lost":
      return { title: "lostTitle", body: "lost" } as const;
    default: {
      const unreachable: never = view;
      return unreachable;
    }
  }
}

/** Why no deck is shown. It never names the deck that was there. */
function ClosedDeck({ view }: { readonly view: ClosedView }) {
  const t = useTranslations("offline.page.states");
  const { title, body } = closedTexts(view);
  return (
    <>
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-balance text-[var(--text-primary)]">
        {t(title)}
      </h1>
      <p className="mt-3 max-w-prose text-[var(--text-secondary)]">{t(body)}</p>
      <OfflineLinks />
    </>
  );
}

/**
 * The page.
 *
 * @param props.savedCopy - the use case; this device's when left out
 */
export function OfflineReader({
  savedCopy,
}: {
  readonly savedCopy?: SavedCopy;
}) {
  const t = useTranslations("offline.page");
  const [usedCopy] = useState(() => savedCopy ?? browserSavedCopy());
  const { view, remove } = useSavedDeck(usedCopy);

  return (
    <main
      id="main-content"
      className={`${DECK_PAGE_CLASS} safe-pt-8 text-[var(--text-primary)]`}
    >
      {view.kind === "opening" ? (
        <output className="flex items-center gap-2 text-[var(--text-secondary)]">
          <Loader2
            className="h-4 w-4 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          {t("opening")}
        </output>
      ) : null}
      {view.kind === "open" ? (
        <OfflineDeckView {...view} onDelete={remove} />
      ) : null}
      {view.kind === "opening" || view.kind === "open" ? null : (
        <ClosedDeck view={view} />
      )}
    </main>
  );
}
