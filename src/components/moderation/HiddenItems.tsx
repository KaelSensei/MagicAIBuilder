"use client";
/**
 * The content hidden now, with the reasons of each decision and the way to
 * restore it (I-38 requirement 3.1).
 *
 * Community context (ui, moderation). Below the queue on `/moderation/reports`;
 * reads `decision-client.ts`.
 *
 * @module components/moderation/HiddenItems
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { fetchHiddenItems } from "@/lib/community/moderation/decision-client";
import type { HiddenItem } from "@/lib/community/moderation/decision-contract";
import { DecisionDialog } from "./DecisionDialog";

/** The cache key of the list; the queue refreshes it once it hid an item. */
export const HIDDEN_ITEMS_KEY = ["moderation", "hidden-items"] as const;

/** One hidden item: what it is and says, why it is hidden, and the restore. */
function HiddenItemRow({
  hidden,
  onRestore,
}: {
  readonly hidden: HiddenItem;
  readonly onRestore: () => void;
}) {
  const t = useTranslations("deck.moderation");
  const tReport = useTranslations("deck.report.categories");
  const format = useFormatter();
  const { target, item, reasons, isOwn } = hidden;
  return (
    <li className="grid gap-4 py-5 md:grid-cols-[1fr_auto] md:items-start">
      <div className="min-w-0 space-y-2">
        <p className="text-xs font-medium">{t(`kinds.${target.type}`)}</p>
        <p className="font-semibold wrap-anywhere">{item.name}</p>
        <p className="text-xs text-[var(--text-secondary)]">
          {t("author", { author: item.authorLabel ?? t("unknown") })}
        </p>
        {item.text === null ? null : (
          <blockquote className="border-l-2 border-[var(--line)] pl-3 text-sm whitespace-pre-wrap wrap-anywhere">
            {item.text}
          </blockquote>
        )}
        {reasons === null ? (
          <p className="text-sm">{t("noReasons")}</p>
        ) : (
          <>
            <p className="text-xs text-[var(--text-secondary)]">
              {tReport(reasons.ground)}
              {" · "}
              {format.dateTime(new Date(reasons.decidedAt), {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
            <p className="text-sm whitespace-pre-wrap wrap-anywhere">
              {reasons.facts}
            </p>
          </>
        )}
      </div>
      {isOwn ? (
        <p className="max-w-xs text-sm text-[var(--text-secondary)]">
          {t("ownContent")}
        </p>
      ) : (
        <Button variant="secondary" onClick={onRestore}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {t("restore")}
        </Button>
      )}
    </li>
  );
}

/** The list and its heading. */
export function HiddenItems() {
  const t = useTranslations("deck.moderation");
  const [restoring, setRestoring] = useState<HiddenItem | null>(null);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: HIDDEN_ITEMS_KEY,
    queryFn: fetchHiddenItems,
  });
  const items = data?.items ?? [];

  return (
    <section aria-labelledby="hidden-items-heading" className="mt-12">
      <h2 id="hidden-items-heading" className="text-lg font-semibold">
        {t("hiddenTitle")}
      </h2>
      <p className="mt-1 mb-4 text-sm text-[var(--text-secondary)]">
        {t("hiddenDescription")}
      </p>
      {isPending ? <p className="text-sm">{t("hiddenLoading")}</p> : null}
      {isError ? (
        <div role="alert" className="flex items-center gap-3 text-sm">
          <p className="text-[var(--tone-danger)]">{t("hiddenFailed")}</p>
          <Button variant="secondary" onClick={() => void refetch()}>
            {t("retry")}
          </Button>
        </div>
      ) : null}
      {data && items.length === 0 ? (
        <p className="text-sm text-[var(--text-secondary)]">
          {t("hiddenEmpty")}
        </p>
      ) : null}
      <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)] empty:hidden">
        {items.map((hidden) => (
          <HiddenItemRow
            key={`${hidden.target.type}:${hidden.target.id}`}
            hidden={hidden}
            onRestore={() => setRestoring(hidden)}
          />
        ))}
      </ul>
      {restoring === null ? null : (
        <DecisionDialog
          pending={{
            action: "restore",
            target: restoring.target,
            item: restoring.item,
            reportIds: [],
          }}
          onClose={() => setRestoring(null)}
          onDecided={() => {
            setRestoring(null);
            void refetch();
          }}
        />
      )}
    </section>
  );
}
