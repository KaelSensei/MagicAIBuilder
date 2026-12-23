/**
 * The library's colour identity and bracket fields, with the real catalogs.
 * The page test (`app/[locale]/decks/page.filters.test.tsx`) covers what the
 * filter lists.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { NO_TRAIT_FILTER } from "@/lib/deck/deck-trait-filter";
import { aDeck } from "@/test/builders/deck";
import { renderWithIntl } from "@/test/render";
import { DeckTraitFilterFields } from "./DeckTraitFilterFields";

/** The fields with their filter held in state, as the page holds it. */
function Harness() {
  const [filter, setFilter] = useState(NO_TRAIT_FILTER);
  return (
    <DeckTraitFilterFields
      decks={[aDeck({ commander: null })]}
      filter={filter}
      onChange={setFilter}
    />
  );
}

/** Presses a toggle by its name. */
async function press(name: string): Promise<void> {
  await userEvent.click(screen.getByRole("button", { name }));
}

/** The names of a group's pressed toggles. */
function pressedIn(group: string): readonly (string | null)[] {
  return within(screen.getByRole("group", { name: group }))
    .queryAllByRole("button", { pressed: true })
    .map((toggle) => toggle.textContent);
}

describe("DeckTraitFilterFields", () => {
  it("offers how colours match only beside a chosen colour", async () => {
    renderWithIntl(<Harness />);
    const matchGroup = () =>
      screen.queryByRole("group", { name: "How the colors match" });
    expect(matchGroup()).toBeNull();

    await press("Red");
    expect(matchGroup()).toBeInTheDocument();
    expect(pressedIn("How the colors match")).toEqual(["Exactly"]);

    await press("Colorless");
    expect(pressedIn("Color identity")).toEqual(["Colorless"]);
    expect(matchGroup()).toBeNull();
  });

  // I-117 requirement 6.1.
  it("gives every choice a 44 px target on a coarse pointer", async () => {
    renderWithIntl(<Harness />);
    await press("Red");

    const choices = screen.getAllByRole("button");

    expect(choices).toHaveLength(1 + 6 + 3 + 5 + 3);
    for (const choice of choices) {
      expect(choice).toHaveClass("[@media(pointer:coarse)]:min-h-11");
    }
  });
});
