"use client";
/**
 * The embed dialog as a deck's owner opens it, from the builder's share menu or
 * the deck's page (I-36 slice 3): the code for a public deck, or why a private
 * one has none yet.
 *
 * Community context (ui), loaded on demand. It asks the server whether the deck
 * is public: the page read the deck when it opened, and the owner may have
 * turned its visibility switch since.
 *
 * @module components/deck/OwnerEmbedDialog
 */
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { fetchDeck } from "@/lib/db/deck-api";
import { EmbedDialogWindow } from "./EmbedDeckDialog";
import { EmbedSnippetPanel } from "./EmbedSnippetPanel";

interface OwnerEmbedDialogProps {
  readonly deckId: string;
  readonly onClose: () => void;
  /** Where focus goes on close when the menu that held the opener has closed. */
  readonly returnFocusFallback?: () => HTMLElement | null;
}

/** The body: loading, failed, private, or the code. */
function OwnerEmbedBody({ deckId }: { readonly deckId: string }) {
  const t = useTranslations("deck.embed");
  const tLoad = useTranslations("common.onDemand");
  const deck = useQuery({
    queryKey: ["deck-embed", deckId],
    queryFn: () => fetchDeck(deckId),
    // Read again at each opening: the switch may have moved in between.
    gcTime: 0,
  });

  if (deck.isPending) {
    return (
      <output className="text-sm text-[var(--text-secondary)]">
        {tLoad("loading")}
      </output>
    );
  }
  if (deck.isError) {
    return <OnDemandFailure onRetry={() => void deck.refetch()} />;
  }
  return deck.data.isPublic ? (
    <EmbedSnippetPanel deckId={deckId} deckName={deck.data.name} />
  ) : (
    <p className="text-sm text-[var(--text-secondary)]">{t("privateDeck")}</p>
  );
}

/** The dialog, open for as long as it is mounted. */
export function OwnerEmbedDialog({
  deckId,
  onClose,
  returnFocusFallback,
}: OwnerEmbedDialogProps) {
  return (
    <EmbedDialogWindow
      onClose={onClose}
      returnFocusFallback={returnFocusFallback}
    >
      <OwnerEmbedBody deckId={deckId} />
    </EmbedDialogWindow>
  );
}
