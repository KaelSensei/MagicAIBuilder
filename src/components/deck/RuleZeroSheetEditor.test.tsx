/**
 * I-15 slices 1 and 2: the rule 0 form shows the declared fields, in English
 * and French, and offers no share. When given a calculated bracket, it shows
 * it beside the declared speed, labelled calculated, and never saves it.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RuleZeroSheetEditor } from "@/components/deck/RuleZeroSheetEditor";
import type { CalculatedBracketColumn } from "@/lib/rule-zero/calculated-column";
import type { RuleZeroSheetDraft } from "@/lib/rule-zero/sheet";
import { aDeck } from "@/test/builders/deck";
import { renderWithIntl } from "@/test/render-with-intl";

/** A deck without a theme: the sheet then counts none. */
const DECK = aDeck();

const DRAFT: RuleZeroSheetDraft = {
  speed: "optimized",
  winConditions: ["Combo", "Combat"],
  combos: { present: true, note: "Thoracle" },
  extraTurns: { present: false, note: "" },
  resourceDenial: { present: true, note: "Winter Orb" },
  proxyCount: 3,
  houseRules: "We stop at turn 8.",
};

/** A complete Bracket 4 estimate, as `calculatedBracketColumn` builds it. */
const BRACKET_4: CalculatedBracketColumn = {
  label: "calculated",
  auditHref: "#bracket-estimate",
  reading: {
    estimate: 4,
    methodVersion: 1,
    rulesVersionId: "wotc-brackets-2025-10-21",
    complete: true,
  },
};

describe("RuleZeroSheetEditor", () => {
  it("shows the declared fields and says the sheet does not balance the game", () => {
    renderWithIntl(
      <RuleZeroSheetEditor
        initial={DRAFT}
        deck={DECK}
        empty={false}
        saving={false}
        problem={null}
        saved={false}
        onSave={vi.fn()}
      />
    );

    expect(
      screen.getByRole("combobox", { name: "Intended speed" })
    ).toHaveValue("optimized");
    expect(
      screen.getByRole("textbox", { name: "How the deck wins" })
    ).toHaveValue("Combo\nCombat");
    expect(screen.getByRole("textbox", { name: "House rules" })).toHaveValue(
      "We stop at turn 8."
    );
    expect(screen.getByRole("textbox", { name: "Proxy count" })).toHaveValue(
      "3"
    );
    expect(
      screen.getByText(
        "This sheet records what you declared. It does not guarantee a balanced game."
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /share/i })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/bracket/i)).not.toBeInTheDocument();
  });

  it("names each presence note after its topic, with a colon and no dash", () => {
    renderWithIntl(
      <RuleZeroSheetEditor
        initial={DRAFT}
        deck={DECK}
        empty={false}
        saving={false}
        problem={null}
        saved={false}
        onSave={vi.fn()}
      />
    );

    expect(
      screen.getByRole("textbox", {
        name: "Combos: What you want the table to know",
      })
    ).toHaveValue("Thoracle");
  });

  it("uses the French catalogue", () => {
    renderWithIntl(
      <RuleZeroSheetEditor
        initial={DRAFT}
        deck={DECK}
        empty={false}
        saving={false}
        problem={null}
        saved={false}
        onSave={vi.fn()}
      />,
      { locale: "fr" }
    );

    expect(
      screen.getByRole("heading", { name: "Feuille de règle 0" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Cette feuille enregistre ce que vous avez déclaré. Elle ne garantit pas une partie équilibrée."
      )
    ).toBeInTheDocument();
  });

  it("saves the fields the player declared and refuses a proxy count that is not a number", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    renderWithIntl(
      <RuleZeroSheetEditor
        initial={DRAFT}
        deck={DECK}
        empty={false}
        saving={false}
        problem={null}
        saved={false}
        onSave={onSave}
      />
    );

    await user.clear(screen.getByRole("textbox", { name: "House rules" }));
    await user.type(
      screen.getByRole("textbox", { name: "House rules" }),
      "No stax."
    );
    await user.click(screen.getByRole("button", { name: "Save sheet" }));

    expect(onSave).toHaveBeenCalledWith({ ...DRAFT, houseRules: "No stax." });

    await user.clear(screen.getByRole("textbox", { name: "Proxy count" }));
    await user.type(
      screen.getByRole("textbox", { name: "Proxy count" }),
      "many"
    );
    await user.click(screen.getByRole("button", { name: "Save sheet" }));

    expect(onSave).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent(
      "The sheet could not be saved. Check the declared fields."
    );
  });

  it("shows the calculated bracket beside the declared speed and does not save it", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    renderWithIntl(
      <RuleZeroSheetEditor
        initial={DRAFT}
        deck={DECK}
        empty={false}
        saving={false}
        problem={null}
        saved={false}
        calculated={BRACKET_4}
        onSave={onSave}
      />
    );

    expect(screen.getByText("Declared")).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Intended speed" })
    ).toHaveValue("optimized");
    const calculatedColumn = screen.getByRole("complementary", {
      name: "Calculated bracket",
    });
    expect(calculatedColumn).toHaveTextContent("Bracket 4");
    expect(calculatedColumn).toHaveTextContent("Method version 1");
    expect(
      screen.getByRole("link", { name: "How this estimate was reached" })
    ).toHaveAttribute("href", "#bracket-estimate");

    await user.click(screen.getByRole("button", { name: "Save sheet" }));
    expect(onSave).toHaveBeenCalledWith(DRAFT);
  });

  it("names the calculated bracket in French, as the French catalogue names a bracket, and says it was made without combo data", () => {
    renderWithIntl(
      <RuleZeroSheetEditor
        initial={DRAFT}
        deck={DECK}
        empty={false}
        saving={false}
        problem={null}
        saved={false}
        calculated={{
          ...BRACKET_4,
          reading: {
            ...BRACKET_4.reading,
            complete: false,
            reason: "comboDataUnavailable",
          },
        }}
        onSave={vi.fn()}
      />,
      { locale: "fr" }
    );

    expect(screen.getByText("Déclaré")).toBeInTheDocument();
    const column = screen.getByRole("complementary", {
      name: "Bracket calculé",
    });
    expect(column).toHaveTextContent("Bracket 4");
    expect(column).toHaveTextContent(
      "Combos à deux cartes : non vérifiés. L'estimation a été faite sans les données de combos."
    );
    expect(
      screen.queryByRole("button", { name: /copier/i })
    ).not.toBeInTheDocument();
  });

  // Review of #1999 (2026-11-29): `sm:grid-cols-2` split the sheet from 640 px
  // of screen width, but on desktop the builder's side panel is 280 px wide
  // (`src/app/[locale]/builder/[deckId]/page.tsx`), so each half got about
  // 105 px and the rules version spilled out of the column. jsdom computes no
  // layout, so the Tailwind classes are the rule here: the split reads the
  // form's own width (a container query), and the rules line wraps.
  it("splits the declared and calculated halves on the sheet's own width, so the 280 px builder panel stacks them", () => {
    renderWithIntl(
      <RuleZeroSheetEditor
        initial={DRAFT}
        deck={DECK}
        empty={false}
        saving={false}
        problem={null}
        saved={false}
        calculated={BRACKET_4}
        onSave={vi.fn()}
      />
    );

    const column = screen.getByRole("complementary", {
      name: "Calculated bracket",
    });
    expect(screen.getByRole("form", { name: "Rule 0 sheet" })).toHaveClass(
      "@container"
    );
    expect(column.parentElement).toHaveClass("@md:grid-cols-2");
    expect(column.parentElement).not.toHaveClass("sm:grid-cols-2");
    expect(
      within(column).getByText("Rules wotc-brackets-2025-10-21")
    ).toHaveClass("break-words");
  });

  it("names the calculated column by its visible label, not by a second copy of it", () => {
    renderWithIntl(
      <RuleZeroSheetEditor
        initial={DRAFT}
        deck={DECK}
        empty={false}
        saving={false}
        problem={null}
        saved={false}
        calculated={BRACKET_4}
        onSave={vi.fn()}
      />
    );

    const column = screen.getByRole("complementary", {
      name: "Calculated bracket",
    });
    expect(column).not.toHaveAttribute("aria-label");
    expect(column).toHaveAttribute(
      "aria-labelledby",
      within(column).getByText("Calculated bracket").id
    );
  });

  // jsdom computes no layout, so the Tailwind classes are the rule here too:
  // without them the grid puts the theme under the declared fields where the
  // sheet has two halves (`e2e/saved-theme.spec.ts` measures it at 700 px).
  it("puts the owner's theme under the calculated bracket, beside the declared fields, on a wide sheet", () => {
    renderWithIntl(
      <RuleZeroSheetEditor
        initial={DRAFT}
        deck={aDeck({
          theme: {
            handles: [{ kind: "creatureType", value: "Dragon" }],
            match: "any",
          },
        })}
        empty={false}
        saving={false}
        problem={null}
        saved={false}
        calculated={BRACKET_4}
        onSave={vi.fn()}
      />
    );

    const bracket = screen.getByRole("complementary", {
      name: "Calculated bracket",
    });
    const theme = screen.getByRole("complementary", { name: "Your theme" });
    expect(bracket.nextElementSibling).toBe(theme);
    expect(bracket.parentElement).toHaveClass("@md:grid-rows-[auto_1fr]");
    expect(bracket.previousElementSibling).toHaveClass("@md:row-span-2");
  });
});
