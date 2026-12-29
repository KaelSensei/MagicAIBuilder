"use client";
/**
 * The pairs of the player's decks that are nearly the same, each with the way to make one a build
 * of the other (I-55 2.4).
 *
 * Deck building (ui), loaded on demand by `SimilarDecksButton`. Each opening is one search, asked by
 * the player. Nothing here deletes a deck: the one whose cards became a build stays.
 *
 * @module deck/similar-decks/SimilarDecksDialog
 */
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { failureKind } from "@/components/builder/builds/request-failure";
import { Button } from "@/components/ui/Button";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Modal } from "@/components/ui/Modal";
import { fetchNearDuplicates } from "@/lib/db/deck-build-api";
import type { NearDuplicates } from "@/lib/deck/builds/find-near-duplicates";
import { NEAR_DUPLICATE_PERCENT } from "@/lib/deck/builds/near-duplicates";
import { SimilarPair } from "./SimilarPair";

/** Props of {@link SimilarDecksDialog}. */
export interface SimilarDecksDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onCreated: () => void;
}

/** The dialog. */
export function SimilarDecksDialog({
  open,
  onClose,
  onCreated,
}: SimilarDecksDialogProps) {
  const t = useTranslations("deck.similar");
  const search = useQuery({
    queryKey: ["decks", "near-duplicates"],
    queryFn: fetchNearDuplicates,
    enabled: open,
    // The player's press is what asks: neither the clock nor the window's focus does.
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("title")}
      maxWidth="max-w-xl"
      className={MODAL_PHONE_SHEET}
    >
      <div className="space-y-4 px-5 py-4 text-sm text-[var(--text-primary)]">
        <p>{t("explanation")}</p>
        <p className="text-xs text-[var(--text-secondary)]">
          {t("rule", { percent: NEAR_DUPLICATE_PERCENT })}
        </p>
        {search.isPending && <output className="block">{t("loading")}</output>}
        {search.isError && (
          <SearchFailure
            error={search.error}
            onRetry={() => void search.refetch()}
          />
        )}
        {search.data && <Pairs found={search.data} onCreated={onCreated} />}
      </div>
    </Modal>
  );
}

function SearchFailure({
  error,
  onRetry,
}: {
  readonly error: Error;
  readonly onRetry: () => void;
}) {
  const t = useTranslations();
  const kind = failureKind(error);
  return (
    <div className="space-y-2">
      <ErrorLine className="text-sm">
        {kind === "other"
          ? t("deck.similar.failed")
          : t(`builder.builds.dialog.${kind}`)}
      </ErrorLine>
      <Button variant="secondary" onClick={onRetry}>
        {t("deck.similar.retry")}
      </Button>
    </div>
  );
}

function Pairs({
  found: { pairs, pairCount, decksCompared },
  onCreated,
}: {
  readonly found: NearDuplicates;
  readonly onCreated: () => void;
}) {
  const t = useTranslations("deck.similar");
  return (
    <>
      <output className="block font-medium">
        {pairCount === 0 ? t("none") : t("count", { count: pairCount })}
      </output>
      {pairCount > pairs.length && (
        <p>{t("closest", { shown: pairs.length })}</p>
      )}
      {decksCompared !== null && (
        <p>{t("partial", { limit: decksCompared })}</p>
      )}
      {pairs.length > 0 && (
        <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)]">
          {pairs.map((pair) => (
            <li key={pair.decks.map(({ id }) => id).join(" ")} className="py-3">
              <SimilarPair pair={pair} onCreated={onCreated} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
