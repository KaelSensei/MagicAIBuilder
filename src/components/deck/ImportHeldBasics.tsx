"use client";
/**
 * The basic lands an import adds to those the deck already holds, shown in the
 * import's preview: nothing else stops the same list from being imported twice,
 * since basic lands have no copy limit (CR 100.2a, CR 903.5b).
 *
 * @module components/deck/ImportHeldBasics
 */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ImportNote } from "@/components/deck/ImportNote";
import type { DeckImportPlan } from "@/components/deck/deck-import";
import { basicsAddedAgain } from "@/lib/deck/import-held-basics";
import { useDeckStore } from "@/lib/deck/store";
import { cardsFromZoneSource } from "@/lib/deck/zone-source";

/**
 * Names each basic land with the copies held, added and reached, or renders
 * nothing when the deck holds none of them. It warns; it does not block.
 *
 * The deck is read once, as the preview opens: read live, the figures would
 * climb while the import runs under them.
 *
 * @param plan - what the previewed import adds
 */
export function ImportHeldBasics({ plan }: { readonly plan: DeckImportPlan }) {
  const t = useTranslations("deck.import.heldBasics");
  const deck = useDeckStore((s) =>
    s.activeDeckId ? s.decks[s.activeDeckId] : undefined
  );
  const [rows] = useState(() => (deck ? cardsFromZoneSource(deck) : []));
  const basics = basicsAddedAgain(rows, plan.lines);
  if (basics.length === 0) return null;

  return (
    <ImportNote>
      <p>{t("title")}</p>
      <ul className="list-inside list-disc">
        {basics.map(({ name, zone, held, added, total }) => (
          <li key={`${zone}/${name}`}>
            {t("line", { name, zone, held, added, total })}
          </li>
        ))}
      </ul>
    </ImportNote>
  );
}
