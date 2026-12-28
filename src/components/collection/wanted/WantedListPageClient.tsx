"use client";
/**
 * The wanted list page: the cards a player would like to have, which nobody else sees (I-56 slice 1).
 *
 * Collection context, page UI. Not built yet: sharing, gifts and trades, which the two choices of
 * each card wait for.
 *
 * @module components/collection/wanted/WantedListPageClient
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, Plus } from "lucide-react";
import { EmptyState } from "@/components/help/EmptyState";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { useWantedList } from "@/hooks/useWantedList";
import type { WantedRefusal } from "@/lib/collection/wanted/wanted-list-requests";
import { AddWantedCardDialog } from "./AddWantedCardDialog";
import { WantedCards } from "./WantedCards";

/** Why the list is not shown, and the way to ask again. */
function UnreadNotice({
  why,
  onRetry,
}: {
  readonly why: WantedRefusal;
  readonly onRetry: () => void;
}) {
  const t = useTranslations("collection.wanted");
  if (why === "notReady") return <p>{t("notReady")}</p>;
  return (
    <div className="space-y-3">
      <ErrorLine className="text-sm">
        {t(why === "signedOut" ? "signedOut" : "failed")}
      </ErrorLine>
      <Button variant="secondary" onClick={onRetry}>
        {t("retry")}
      </Button>
    </div>
  );
}

export function WantedListPageClient() {
  const t = useTranslations("collection.wanted");
  const { view, unread, retry, more, loadMore, writes } = useWantedList();
  const [isAdding, setIsAdding] = useState(false);
  const [said, setSaid] = useState("");
  const addButton = (
    <Button onClick={() => setIsAdding(true)}>
      <Plus className="size-4" aria-hidden="true" />
      {t("add")}
    </Button>
  );

  const list = () => {
    if (!view) {
      return unread ? (
        <UnreadNotice why={unread} onRetry={retry} />
      ) : (
        <output className="block">{t("loading")}</output>
      );
    }
    if (view.entries.length === 0) {
      return <EmptyState help="cards-you-own">{t("empty")}</EmptyState>;
    }
    return <WantedCards view={view} writes={writes} onSay={setSaid} />;
  };

  return (
    <main
      id="main-content"
      className="flex-1 overflow-y-auto px-4 pt-6 pb-20 text-sm text-[var(--text-secondary)] sm:px-8"
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="space-y-3">
          <ButtonLink href="/collection" variant="ghost" className="-ml-3.5">
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t("back")}
          </ButtonLink>
          <h1 className="text-[28px] leading-9 font-semibold tracking-tight text-[var(--text-primary)]">
            {t("title")}
          </h1>
          <p className="max-w-prose">{t("intro")}</p>
          {view && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>{t("count", { count: view.total })}</p>
              {addButton}
            </div>
          )}
        </header>
        <output className="sr-only">{said}</output>
        {list()}
        {view?.next != null && (
          <div className="space-y-2">
            <Button
              variant="secondary"
              aria-disabled={more === "loading"}
              onClick={() => void loadMore()}
            >
              {t(more === "loading" ? "loadingMore" : "more")}
            </Button>
            {more === "failed" && (
              <ErrorLine className="text-sm">{t("moreFailed")}</ErrorLine>
            )}
          </div>
        )}
      </div>
      <AddWantedCardDialog
        open={isAdding}
        onClose={() => setIsAdding(false)}
        onAdd={writes.add}
      />
    </main>
  );
}
