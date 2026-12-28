"use client";
/**
 * The card search of a dialog that puts a card on one of the player's lists: the field, the cards
 * found, and why none is listed.
 *
 * Collection context (ui), for the collection and for the wanted list. The search itself is
 * `useCollectionCardSearch`, which the dialog holds so that it can empty it.
 *
 * @module components/collection/CollectionCardSearch
 */
import type { Ref } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { useCollectionCardSearch } from "@/hooks/useCollectionCardSearch";
import { priceUsdOf } from "@/lib/scryfall/price";
import type { ScryfallCard } from "@/lib/scryfall/types";

type CardSearch = ReturnType<typeof useCollectionCardSearch>;

/**
 * Why the dialog lists no card: the search failed, with a way to send it
 * again, or it found none. Nothing in every other phase.
 */
function CardSearchNotice({
  phase,
  resultCount,
  onRetry,
}: {
  readonly phase: CardSearch["phase"];
  readonly resultCount: number;
  readonly onRetry: () => void;
}) {
  const t = useTranslations("collection.dialog");
  if (phase === "failed") {
    return (
      <div role="alert" className="mb-4 flex flex-wrap items-center gap-3">
        <p className="text-sm text-[var(--tone-danger)]">{t("searchFailed")}</p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onRetry}
          className="[@media(pointer:coarse)]:min-h-11"
        >
          {t("retrySearch")}
        </Button>
      </div>
    );
  }
  if (phase === "found" && resultCount === 0) {
    return (
      <output className="mb-4 block text-sm text-[var(--text-secondary)]">
        {t("noMatch")}
      </output>
    );
  }
  return null;
}

interface CollectionCardSearchProps {
  readonly search: CardSearch;
  readonly onSelect: (card: ScryfallCard) => void;
  /** The field, for a dialog that gives it focus. */
  readonly inputRef?: Ref<HTMLInputElement>;
}

/** The field and what it found. */
export function CollectionCardSearch({
  search,
  onSelect,
  inputRef,
}: CollectionCardSearchProps) {
  const t = useTranslations("collection.dialog");
  const format = useFormatter();

  /** The price column of a result row; empty when Scryfall has no usable price. */
  const listedPrice = (card: ScryfallCard): string => {
    const usd = priceUsdOf(card);
    return usd === null
      ? ""
      : format.number(usd, { style: "currency", currency: "USD" });
  };

  return (
    <>
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
        <Input
          ref={inputRef}
          type="text"
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
          value={search.query}
          onChange={(e) => search.type(e.target.value)}
          className="w-full pl-10"
        />
        {search.phase === "searching" && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-[var(--text-secondary)]" />
        )}
      </div>

      <CardSearchNotice
        phase={search.phase}
        resultCount={search.results.length}
        onRetry={search.retry}
      />

      {search.results.length > 0 && (
        <div className="border border-[var(--line)] rounded-lg overflow-hidden mb-4 max-h-48 overflow-y-auto">
          {search.results.map((card) => (
            <button
              type="button"
              key={card.id}
              onClick={() => onSelect(card)}
              className="w-full flex [@media(pointer:coarse)]:min-h-11 items-center gap-2 px-3 py-2 text-sm text-left hover:bg-[var(--surface-hover)] transition-colors"
            >
              <span className="flex-1 text-[var(--text-primary)] truncate">
                {card.name}
              </span>
              <span className="text-xs text-[var(--text-secondary)] shrink-0">
                {listedPrice(card)}
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
