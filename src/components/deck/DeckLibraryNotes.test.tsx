/**
 * The notes under My Decks (I-64 requirement 4.5): the words of a mark were in
 * a hover title, which touch and keyboard never show.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { aDeck } from "@/test/builders/deck";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { DeckLibraryNotes } from "./DeckLibraryNotes";

const AIMED = aDeck({ targetBracket: 3, manualBracket: null });

/** The notes shown for these decks, in order. */
function notesOn(decks: readonly Deck[], locale: TestLocale = "en") {
  renderWithIntl(<DeckLibraryNotes decks={decks} />, { locale });
  return screen.queryAllByRole("paragraph").map((note) => note.textContent);
}

describe("the notes under My Decks", () => {
  it("say once what a B tag is, however many decks have one", () => {
    expect(notesOn([AIMED, AIMED])).toEqual([
      "B1–B5: the bracket the deck aims for.",
    ]);
  });

  it("say what the ⚙ is when a bracket was set by hand, and nothing of a target no deck shows", () => {
    expect(notesOn([aDeck({ targetBracket: 2, manualBracket: 4 })])).toEqual([
      "⚙: a bracket set by hand, shown in place of the target.",
    ]);
  });

  it("say how the builds' brackets are estimated once a deck shows one", () => {
    const withBuilds = aDeck({
      targetBracket: 3,
      builds: { count: 2, brackets: { lowest: 2, highest: 4 } },
    });

    expect(notesOn([AIMED, withBuilds], "fr")).toEqual([
      "B1–B5 : le bracket que vise le deck.",
      "Brackets estimés des configurations : la configuration principale est comptée. Les combos ne sont pas vérifiés pour ces estimations.",
    ]);
  });

  it("are absent when no deck has a mark", () => {
    const { container } = renderWithIntl(
      <DeckLibraryNotes decks={[aDeck({ format: "modern" })]} />
    );

    expect(container).toBeEmptyDOMElement();
  });
});
