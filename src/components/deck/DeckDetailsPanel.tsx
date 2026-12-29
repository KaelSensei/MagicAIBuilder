"use client";
/**
 * The builder's "Deck details" section: the deck-level settings a player sets
 * once and revisits.
 *
 * Under the heading, `DeckDatesLine` (I-92) shows when the deck was created
 * and last updated, read from the store's deck, so an edit moves the update.
 *
 * Context: deck building (ui), mounted at the top of the builder's analysis
 * sidebar. It composes one small editor per setting; each saves through an
 * optimistic deck store action that restores the previous value on a failed
 * save. These actions were tested but had no reachable UI until owner decision
 * OD-01 (2026-11-10) brought them back.
 *
 * The format picker (I-42 slice 1) reads the whole deck: before a switch is
 * saved it lists what the cards would break under the new format.
 *
 * Under the target bracket, `BracketPathList` (I-77 slice 4) lists what
 * stands between the deck's estimated bracket and that target. The panel
 * computes that assessment once and also hands it to the Rule 0 sheet, whose
 * calculated column (I-15 slice 2) shows the same estimate.
 *
 * The Theme panel (I-102 slices 2 and 3) closes the section: it counts the
 * cards on the player's theme and saves the theme with the deck. The Rule 0
 * sheet shows the saved one, with its count (I-102 slice 5).
 *
 * Not responsible for: the manual bracket override, which lives in
 * `BracketIndicator`.
 *
 * @module deck/DeckDetailsPanel
 */
import { useId, lazy, Suspense } from "react";
import { useTranslations } from "next-intl";
import { getFormatConfig } from "@/lib/deck/formats";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { calculatedBracketColumn } from "@/lib/rule-zero/calculated-column";
import { BracketPathList } from "./BracketPathList";
import { DeckBudgetInput } from "./DeckBudgetInput";
import { DeckDatesLine } from "./DeckDatesLine";
import { DeckDescriptionEditor } from "./DeckDescriptionEditor";
import { DeckFormatPicker } from "./DeckFormatPicker";
import { DeckTagsEditor } from "./DeckTagsEditor";
import { DeckTargetBracketPicker } from "./DeckTargetBracketPicker";
import { RuleZeroSheetSection } from "./RuleZeroSheetSection";
import { ThemePanel } from "./ThemePanel";
import { useDeckBracketAssessment } from "./use-deck-bracket-assessment";

/** In a chunk of its own: the builder's first load has no room for it. */
const OutdatedTargetNotice = lazy(() =>
  import("./OutdatedTargetNotice").then((module) => ({
    default: module.OutdatedTargetNotice,
  }))
);

interface DeckDetailsPanelProps {
  /**
   * The store's active deck, as the store holds it: a failed save then shows
   * the restored value. It must be the active deck because `setTargetBracket`,
   * `setBudget` and `setFormat` write to the active deck rather than to a deck
   * id.
   */
  readonly deck: Deck;
}

/** Shows and edits the details of one deck. */
export function DeckDetailsPanel({ deck }: DeckDetailsPanelProps) {
  const t = useTranslations("builder.details");
  const headingId = useId();
  const setTargetBracket = useDeckStore((state) => state.setTargetBracket);
  const setBudget = useDeckStore((state) => state.setBudget);
  const assessment = useDeckBracketAssessment(deck);

  return (
    <section
      aria-labelledby={headingId}
      className="border-[var(--line)]"
    >
      <h2
        id={headingId}
        className="px-3 pt-4 pb-1 text-sm font-medium text-[var(--text-primary)]"
      >
        {t("title")}
      </h2>
      <DeckDatesLine
        createdAt={deck.createdAt}
        updatedAt={deck.updatedAt}
        className="px-3 pt-2"
      />
      <DeckFormatPicker deck={deck} />
      <DeckDescriptionEditor deckId={deck.id} description={deck.description} />
      <DeckTagsEditor deckId={deck.id} tags={deck.tags} />
      {/* Brackets are a Commander scale; the other formats have none. */}
      {getFormatConfig(deck.format).hasBracketScoring && (
        <>
          <Suspense>
            <OutdatedTargetNotice key={deck.id} deck={deck} />
          </Suspense>
          <DeckTargetBracketPicker
            value={deck.targetBracket}
            onChange={(bracket) => void setTargetBracket(bracket)}
          />
          <BracketPathList deck={deck} assessment={assessment} />
        </>
      )}
      <DeckBudgetInput
        value={deck.budget}
        onCommit={(budget) => void setBudget(budget)}
      />
      {/* The talk before a game of a commander format. A sheet filled in before a
          change of format stays saved. */}
      {getFormatConfig(deck.format).hasCommander && (
        <RuleZeroSheetSection
          deck={deck}
          calculated={calculatedBracketColumn(assessment)}
        />
      )}
      <ThemePanel deck={deck} />
    </section>
  );
}
