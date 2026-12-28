"use client";
/**
 * The swap kit of a deck: what to carry to a game night to play several of its builds, what to swap
 * for each, and what to swap between two of them (I-55 7.4, 7.5).
 *
 * Deck building (ui), loaded on demand by `SwapKitSlot`. The owner's page only: nothing of it is on
 * the public or the share page.
 *
 * @module builder/builds/SwapKitDialog
 */
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { LocalizedDeckTextProvider } from "@/components/card/LocalizedDeckTextContext";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { swapSheet } from "@/lib/deck/builds/swap-sheet";
import { useDeckStore } from "@/lib/deck/store";
import { BuildsLoadFailure } from "./BuildsLoadFailure";
import { MoveMainFrame } from "./MoveMainDialog";
import { SwapKitSection } from "./SwapKitSection";
import { SwitchListSection } from "./SwitchListSection";
import { useSwapLists, type SwapLists } from "./use-swap-lists";
import { useSwapWords } from "./use-swap-words";

/** Props of {@link SwapKitDialog}. */
export interface SwapKitDialogProps {
  readonly deckId: string;
  /** The build on screen, null for the main build. */
  readonly shownSlug: string | null;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** The dialog; it starts with every build chosen. */
export function SwapKitDialog({ open, onClose, ...props }: SwapKitDialogProps) {
  const t = useTranslations("builder.builds.swap");
  return (
    <MoveMainFrame open={open} onClose={onClose} title={t("title")}>
      <SwapKitContent {...props} />
    </MoveMainFrame>
  );
}

type OfDeck = Omit<SwapKitDialogProps, "open" | "onClose">;

function SwapKitContent({ deckId, shownSlug }: OfDeck) {
  const t = useTranslations("builder.builds.swap");
  const { lists, query } = useSwapLists(deckId);
  return (
    <div className="space-y-5 pb-4">
      <p className="text-[var(--text-secondary)]">{t("explanation")}</p>
      {query.isError && <BuildsLoadFailure of={query} />}
      {!lists && !query.isError && (
        <output className="block">{t("loading")}</output>
      )}
      {lists && (
        <SwapKitLists deckId={deckId} shownSlug={shownSlug} lists={lists} />
      )}
    </div>
  );
}

function SwapKitLists({
  deckId,
  shownSlug,
  lists: { main, builds, unsaved },
}: OfDeck & { readonly lists: SwapLists }) {
  const t = useTranslations("builder.builds.swap");
  const deckName = useDeckStore((state) => state.decks[deckId]?.name ?? "");
  const { listed } = useSwapWords();
  const swapped = useMemo(
    () => builds.filter(({ assembledSeparately }) => !assembledSeparately),
    [builds]
  );
  const separate = builds.filter(
    ({ assembledSeparately }) => assembledSeparately
  );
  // A card that two builds do not share, one of them does not share with the main build.
  const names = useMemo(
    () => [
      ...new Set(
        swapped.flatMap(({ cards }) =>
          swapSheet(main.cards, cards).lines.map(({ name }) => name)
        )
      ),
    ],
    [main, swapped]
  );
  const parts = { deckName, main, builds: swapped };
  return (
    <LocalizedDeckTextProvider names={names}>
      {unsaved.length > 0 && (
        <p className="flex items-start gap-2 font-medium">
          <StatusIcon status="warn" className="h-4 w-4 shrink-0" />
          {t("unsaved", { names: listed(unsaved) })}
        </p>
      )}
      {separate.length > 0 && (
        <p>
          {t("separate", {
            count: separate.length,
            names: listed(separate.map(({ name }) => name)),
          })}
        </p>
      )}
      {swapped.length > 0 && (
        <>
          <SwapKitSection {...parts} />
          <SwitchListSection {...parts} shownSlug={shownSlug} />
        </>
      )}
    </LocalizedDeckTextProvider>
  );
}
