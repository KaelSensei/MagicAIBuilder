"use client";
// Badge showing collection ownership status on a card
import { useTranslations } from "next-intl";
import { CheckCircle } from "lucide-react";
import { CopyAvailabilityNote } from "@/components/collection/CopyAvailabilityNote";
import { useCollectionStore } from "@/lib/collection/store";
import { cn } from "@/components/ui/utils";

interface CollectionBadgeProps {
  readonly scryfallId: string;
  readonly className?: string;
  readonly compact?: boolean;
}

export function CollectionBadge({ scryfallId, className, compact = false }: CollectionBadgeProps) {
  const t = useTranslations("collection");
  const getTotalOwned = useCollectionStore((s) => s.getTotalOwned);
  const total = getTotalOwned(scryfallId);

  if (total === 0) return null;

  if (compact) {
    return (
      <span
        className={cn(
          "relative inline-flex items-center gap-0.5 text-[0.6875rem] font-medium text-[var(--tone-success)] bg-[var(--tone-success-fill)] border border-[var(--tone-success-border)] rounded px-1 py-0.5",
          className
        )}
      >
        <CheckCircle className="w-2.5 h-2.5" />
        <span aria-hidden="true">{total}</span>
        <span className="sr-only">{t("quickAdd.owned", { count: total })}</span>
        <CopyAvailabilityNote scryfallId={scryfallId} />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-medium text-[var(--tone-success)] bg-[var(--tone-success-fill)] border border-[var(--tone-success-border)] rounded px-2 py-0.5",
        className
      )}
    >
      <CheckCircle className="w-3 h-3" />
      {t("ownership.inCollection", { count: total })}
      <CopyAvailabilityNote scryfallId={scryfallId} />
    </span>
  );
}
