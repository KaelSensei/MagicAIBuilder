"use client";
/**
 * The offer to put the open deck in the format its source site lists, made in the preview of an
 * import from an address (I-42 requirement 3.6). It says that the two formats differ, so no card
 * list joins a deck of another format without the player knowing.
 *
 * Deck building (ui), in the import dialog's chunk. Not responsible for saving the format
 * (`ImportFromUrlTab`) or for which sites name one (`lib/import/url-import.ts`).
 *
 * @module components/deck/ImportFormatOffer
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import type { DeckFormat } from "@/lib/deck/formats";

interface ImportFormatOfferProps {
  /** The site's name, as the panel shows it. */
  readonly source: string;
  /** The format the site lists the deck in. */
  readonly listed: DeckFormat;
  /** The open deck's format. */
  readonly current: DeckFormat;
  /** Whether the import changes the deck's format first. */
  readonly accepted: boolean;
  readonly disabled: boolean;
  readonly onChange: (accepted: boolean) => void;
}

/** A sentence on the two formats, and the box that accepts the site's. */
export function ImportFormatOffer({
  source,
  listed,
  current,
  accepted,
  disabled,
  onChange,
}: ImportFormatOfferProps) {
  const t = useTranslations("deck.import.url.sourceFormat");
  const formatName = useTranslations("deck.format.name");
  const reasonId = useId();
  return (
    <div className="space-y-1 border-t border-[var(--accent)]/40 pt-2">
      <p id={reasonId}>
        {t("listed", {
          source,
          listed: formatName(listed),
          current: formatName(current),
        })}
      </p>
      <label className="flex min-h-6 items-center gap-2 font-medium">
        <input
          type="checkbox"
          checked={accepted}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          aria-describedby={reasonId}
          className="h-4 w-4 shrink-0 accent-[var(--accent)]"
        />
        {t("accept", { listed: formatName(listed) })}
      </label>
    </div>
  );
}
