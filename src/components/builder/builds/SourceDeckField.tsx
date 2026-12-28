"use client";
/**
 * The choice of the deck a build takes its cards from (I-55 2.3): the player's others in the same
 * format.
 *
 * Deck building (ui), loaded with `BuildsDialog`. The decks are read once the player asks for a
 * build from another deck, not before.
 *
 * @module builder/builds/SourceDeckField
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { fieldShellClassName } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useOtherDecks, type OtherDeckSummary } from "@/hooks/useOtherDecks";
import { FIELD_LABEL } from "./field-label";

/** The deck that gets the build. */
export interface DeckOfTheBuild {
  readonly deckId: string;
  readonly format: string;
}

/** Props of {@link SourceDeckField}. */
export interface SourceDeckFieldProps {
  readonly deck: DeckOfTheBuild;
  readonly chosen: OtherDeckSummary | null;
  readonly onChoose: (deck: OtherDeckSummary | null) => void;
}

/** The field, or why no deck can be chosen. */
export function SourceDeckField({
  deck: { deckId, format },
  chosen,
  onChoose,
}: SourceDeckFieldProps) {
  const t = useTranslations("builder.builds.create");
  const id = useId();
  const { decks, missingCount, isLoading, isError, retry } =
    useOtherDecks(deckId);
  const offered = decks.filter((deck) => deck.format === format);

  if (isLoading) return <output className="block">{t("deckLoading")}</output>;
  if (isError) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <ErrorLine className="text-sm">{t("deckFailed")}</ErrorLine>
        <Button variant="secondary" onClick={retry}>
          {t("deckRetry")}
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-1">
      {offered.length === 0 ? (
        <p>{t("deckNone")}</p>
      ) : (
        <>
          <label htmlFor={`${id}-deck`} className={FIELD_LABEL}>
            {t("deck")}
          </label>
          <select
            id={`${id}-deck`}
            value={chosen?.id ?? ""}
            onChange={({ target }) =>
              onChoose(offered.find((deck) => deck.id === target.value) ?? null)
            }
            aria-describedby={`${id}-hint`}
            className={cn(
              fieldShellClassName,
              TOUCH_MIN_HEIGHT,
              "w-full min-w-0 px-2 py-1.5"
            )}
          >
            <option value="">{t("deckChoose")}</option>
            {offered.map((deck) => (
              <option key={deck.id} value={deck.id}>
                {deck.name}
              </option>
            ))}
          </select>
          <p id={`${id}-hint`} className="text-xs text-[var(--text-secondary)]">
            {t("deckHint")}
          </p>
        </>
      )}
      {missingCount > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <output className="text-xs">
            {t("deckMissing", { count: missingCount })}
          </output>
          <Button variant="secondary" onClick={retry}>
            {t("deckRetry")}
          </Button>
        </div>
      )}
    </div>
  );
}
