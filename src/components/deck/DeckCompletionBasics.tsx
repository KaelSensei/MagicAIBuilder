"use client";
/**
 * The basic lands that fill the completion page's land slots: how many of each, why, and one button
 * per basic that adds that number (I-76 requirement 6.2).
 *
 * Deck building (ui). It words the split and computes none of it (`splitBasicLands`). The player is
 * assumed to own basic lands, and the page says so. Nothing is written before the click.
 *
 * @module deck/DeckCompletionBasics
 */
import { useTranslations } from "next-intl";
import type { CompletionProgress } from "@/hooks/useCompletionWrites";
import type {
  BasicLandCount,
  BasicLandSplit,
  ColourBasics,
} from "@/lib/deck/basic-land-split";
import { DeckCompletionBasicsButton } from "./DeckCompletionBasicsButton";

interface DeckCompletionBasicsProps {
  readonly deckId: string;
  readonly basicLands: BasicLandSplit;
  readonly progress: CompletionProgress;
}

/** The line that names the basics, the rule that split them, then each basic with its reason. */
export function DeckCompletionBasics({
  deckId,
  basicLands,
  progress,
}: DeckCompletionBasicsProps) {
  const t = useTranslations("deck.completion.basics");
  const { split, basics } = basicLands;
  // A colour that gets no basic still says why when the targets decided it.
  const shown: readonly (BasicLandCount | ColourBasics)[] = basics.filter(
    ({ count }) => count > 0 || split === "bySourceTargets"
  );
  const given = shown
    .filter(({ count }) => count > 0)
    .map(({ name, count }) => t("number", { name, count }))
    .join(", ");

  return (
    <div className="space-y-2">
      <p>{t("line", { basics: given })}</p>
      <p className="text-[var(--text-secondary)]">{t(`rule.${split}`)}</p>
      <p className="text-[var(--text-secondary)]">{t("assumed")}</p>
      <ul aria-label={t("title")} className="space-y-2">
        {shown.map((land) => (
          <li
            key={land.name}
            className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
          >
            {"target" in land && <Reason land={land} />}
            {land.count > 0 && (
              <DeckCompletionBasicsButton
                deckId={deckId}
                name={land.name}
                count={land.count}
                progress={progress}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Why a colour gets its number: its target and its sources, or why it has no target. */
function Reason({
  land: { colour, count, basis, target, sources, turnOneOnly },
}: {
  readonly land: ColourBasics;
}) {
  const t = useTranslations("deck.completion.basics");
  const colourName = useTranslations("deck.stats.color")(colour);
  if (basis !== "target") return <p>{t(basis, { colour: colourName })}</p>;
  return (
    <p>
      {t("reason", {
        colour: colourName,
        target,
        turnOne: turnOneOnly ? "yes" : "no",
        sources,
        count,
        after: sources + count,
      })}
    </p>
  );
}
