"use client";

/**
 * "1 of 3 free, 2 in other decks" on a search result and on a deck row
 * (I-16 slice 6).
 *
 * Collection context, ui. The counts come from the commitment index. Nothing
 * is shown when the index has no row, or when the player owns none: a missing
 * printing is not reported as zero.
 *
 * @module collection/CopyAvailabilityNote
 */
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { copyAvailability } from "@/lib/collection/copy-availability";
import { useCopyCommitmentStore } from "@/lib/collection/copy-commitment-store";
import { useDeckStore } from "@/lib/deck/store";

interface CopyAvailabilityNoteProps {
  readonly scryfallId: string;
}

/** The free and committed line for one printing. */
export function CopyAvailabilityNote({ scryfallId }: CopyAvailabilityNoteProps) {
  const t = useTranslations("collection.ownership");
  const activeDeckId = useDeckStore((state) => state.activeDeckId);
  const printing = useCopyCommitmentStore((state) => state.byId.get(scryfallId));
  const load = useCopyCommitmentStore((state) => state.load);

  useEffect(() => {
    void load();
  }, [load]);

  const availability = copyAvailability(printing, activeDeckId);
  if (availability.kind !== "counted" || availability.owned === 0) return null;

  return (
    <span className="text-[0.6875rem] leading-none text-[var(--text-secondary)]">
      {t("freeCommitted", {
        free: availability.free,
        owned: availability.owned,
        inOtherDecks: availability.inOtherDecks,
      })}
    </span>
  );
}
