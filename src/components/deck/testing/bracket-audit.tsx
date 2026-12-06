/**
 * The harness the bracket audit's tests share (I-77 slice 2): render the
 * builder's badge for a fixture deck as the builder feeds it, open the audit
 * as a player opens it, and read a value of the audit by its label.
 *
 * Sociable: the deck goes through `computeDeckStats`, `explainBracket` and
 * `scoreBracket`; nothing is mocked.
 *
 * @module deck/testing/bracket-audit
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { scoreBracket } from "@/lib/deck/bracket";
import type { ComboData } from "@/lib/deck/explain-bracket";
import { computeDeckStats } from "@/lib/deck/stats";
import { assessed, NO_COMBO } from "@/lib/deck/testing/bracket-assessments";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { BracketIndicator } from "@/components/deck/BracketIndicator";
import { bracketAuditDialogCode } from "@/components/deck/BracketAuditDialogSlot";

/** The result line of the Core list, whose heuristic 1.6 reads 2 over a floor of 1. */
export const HEURISTIC_DECIDES =
  "Estimate = the higher of the floor (1) and the heuristic (2) = 2. The heuristic part decided.";

/** What the badge is rendered for. */
export interface BadgeCase {
  readonly deck: Deck;
  readonly comboData?: ComboData;
  readonly locale?: TestLocale;
}

/** Renders the builder's badge for this deck, fed as the builder feeds it. */
export function renderBadge({
  deck,
  comboData = NO_COMBO,
  locale,
}: BadgeCase): void {
  renderWithProviders(
    <BracketIndicator
      score={scoreBracket(deck, computeDeckStats(deck))}
      assessment={assessed(deck, comboData)}
      comboData={comboData}
      targetBracket={deck.targetBracket}
      manualBracket={deck.manualBracket}
    />,
    { locale }
  );
}

/**
 * Loads the audit dialog's code, which `BracketAuditDialogSlot` loads on
 * demand (I-71 slice 7), so the audit opens at once on a press. Run it in the
 * `beforeAll` of a file that opens the audit: otherwise the file's first test
 * pays for loading the chunk inside `findByRole`'s one-second wait, which a
 * loaded full run can overrun.
 */
export async function loadAuditDialog(): Promise<void> {
  await bracketAuditDialogCode.load();
}

/** Opens the audit from the badge, as a pointer does, and returns the dialog. */
export async function openAudit(
  trigger = "How is this estimated?",
  title = "Bracket estimate audit"
): Promise<HTMLElement> {
  await userEvent.click(screen.getByRole("button", { name: trigger }));
  return screen.findByRole("dialog", { name: title });
}

/** The `dd` a `dt` labelled `label` describes inside `scope`. */
export function definitionOf(scope: HTMLElement, label: string): HTMLElement {
  const term = within(scope)
    .getAllByRole("term")
    .find((element) => element.textContent === label);
  const definition = term?.nextElementSibling;
  if (!(definition instanceof HTMLElement)) {
    throw new Error(`no "${label}" in the audit`);
  }
  return definition;
}

/** The card names listed in a value, in order. */
export function namesIn(definition: HTMLElement): readonly (string | null)[] {
  return within(definition)
    .getAllByRole("listitem")
    .map((item) => item.textContent);
}

/** A Commander deck of these cards. */
export function aDeckOf(
  deckCards: readonly DeckCard[],
  overrides: Partial<Deck> = {}
): Deck {
  return aDeck({ cards: [...deckCards], ...overrides });
}
