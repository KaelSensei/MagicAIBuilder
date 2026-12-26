/**
 * The "Why?" of a warning (I-27 slices 3 and 4): the rule behind it, explained in its place, with
 * its number and the edition it was read in. The surfaces are the real ones, with the real texts.
 */
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { logger } from "@/lib/logger";
import enTexts from "@/messages/en/rule-explanations.json";
import { renderWithIntl } from "@/test/render-with-intl";
import { BanlistAlert } from "./BanlistAlert";
import { BracketWarnings } from "./BracketWarnings";
import { GameChangersBadge } from "./GameChangersBadge";
import { RuleExplanation } from "./RuleExplanation";
import { WarningWhy, type ExplanationCode } from "./WarningWhy";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the Why? of a warning", () => {
  it("opens the explanation in place, with its rules and their edition, and closes it", async () => {
    const user = userEvent.setup();
    renderWithIntl(<WarningWhy warning="colorIdentity" format="commander" />);
    const why = screen.getByRole("button", { name: "Why? Color identity" });
    expect(why).toHaveAttribute("aria-expanded", "false");

    await user.tab();
    expect(why).toHaveFocus();
    await user.keyboard("{Enter}");

    const text = await screen.findByText(/^A card's color identity is/);
    expect(text).toBeVisible();
    expect(why).toHaveAttribute("aria-expanded", "true");
    expect(why).toHaveFocus();
    const panel = document.getElementById(
      why.getAttribute("aria-controls") ?? ""
    );
    expect(panel).toContainElement(text);
    expect(panel).toHaveTextContent("Comprehensive Rules of November 6, 2026");
    const link = screen.getByRole("link", { name: /^Rule 903\.4 / });
    expect(link).toHaveAttribute(
      "href",
      "/rules/comprehensive?rule=903.4#rule-903-4"
    );
    expect(link).toHaveAttribute("target", "_blank");

    await user.keyboard("{Enter}");
    expect(text).not.toBeVisible();
    expect(why).toHaveFocus();
  });

  it("speaks French on a French page", async () => {
    renderWithIntl(<WarningWhy warning="incompleteDeck" format="commander" />, {
      locale: "fr",
    });

    await userEvent.click(
      screen.getByRole("button", { name: "Pourquoi ? Taille du deck" })
    );

    expect(
      await screen.findByText(/^Un deck Commander contient exactement 100/)
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: /^Règle 903\.5a/ })
    ).toHaveAttribute(
      "href",
      "/fr/rules/comprehensive?rule=903.5a#rule-903-5a"
    );
    expect(
      screen.getByText(/Règles complètes du 6 novembre 2026/)
    ).toBeVisible();
  });

  it("dates the ban list and links to the announcement that changed it", async () => {
    renderWithIntl(<WarningWhy warning="banned" format="commander" />);

    await userEvent.click(
      screen.getByRole("button", { name: "Why? Ban list" })
    );

    expect(
      await screen.findByRole("link", {
        name: /^Wizards of the Coast's banned list, last changed on December 14, 2026/,
      })
    ).toHaveAttribute("href", "/rules/changes/2026-12-14");
  });

  it("dates Wizards' bracket text and links to it, in French", async () => {
    renderWithIntl(<WarningWhy warning="targetMismatch" format="commander" />, {
      locale: "fr",
    });

    await userEvent.click(
      screen.getByRole("button", { name: "Pourquoi ? Bracket cible" })
    );

    expect(await screen.findByText(/^Un bracket, de 1 à 5, dit/)).toBeVisible();
    const link = screen.getByRole("link", {
      name: "Wizards of the Coast, mise à jour bêta des Commander Brackets du 14 décembre 2026 (s’ouvre dans un nouvel onglet)",
    });
    expect(link).toHaveAttribute(
      "href",
      "https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-december-14-2026"
    );
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("offers nothing where no explanation was written", () => {
    const { container } = renderWithIntl(
      <WarningWhy warning="colorIdentity" format="duel" />
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("says so when the explanation cannot load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const { importCode, calls } = controlledImport<ExplanationCode>();
    renderWithIntl(
      <WarningWhy
        warning="copies"
        format="brawl"
        code={onDemandPart("RuleExplanation", importCode)}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: /^Why\?/ }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading the explanation…"
    );

    await act(async () => calls[0].reject(aChunkLoadError()));
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () =>
      calls[1].resolve({ RuleExplanation, texts: enTexts })
    );

    expect(
      screen.getByText(/^Every card in a Brawl deck must have/)
    ).toBeVisible();
  });
});

describe("the warnings that carry a Why?", () => {
  const names = (scope: HTMLElement) =>
    within(scope)
      .getAllByRole("button", { name: /^Why\?/ })
      .map((button) => button.textContent);

  it("are the banned cards and the off-color cards of the deck's alert", async () => {
    const { container } = renderWithIntl(
      <BanlistAlert
        bannedCards={["Black Lotus"]}
        colorViolations={["Lightning Bolt"]}
      />
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Toggle deck warnings" })
    );

    expect(names(container)).toEqual(["Why? Ban list", "Why? Color identity"]);
  });

  it("are the legality errors under the bracket, whose alert stays silent when one opens", async () => {
    renderWithIntl(
      <BracketWarnings
        mismatch={null}
        warnings={[
          { kind: "colorIdentity", names: ["Lightning Bolt"] },
          { kind: "incompleteDeck", count: 60, deckSize: 100 },
          { kind: "lowLands", count: 30, advised: { min: 33, max: 38 } },
        ]}
      />
    );

    const alert = screen.getByRole("alert");
    expect(names(alert)).toEqual(["Why? Color identity", "Why? Deck size"]);
    expect(names(document.body)).toHaveLength(2);

    await userEvent.click(
      within(alert).getByRole("button", { name: /Deck size/ })
    );
    const text = await within(alert).findByText(/^A Commander deck holds/);
    expect(text.closest("[aria-live]")).toHaveAttribute("aria-live", "off");
  });

  it("are the combos, the Game Changers and the target under the bracket, not the strategy advice", () => {
    renderWithIntl(
      <BracketWarnings
        mismatch={{ estimate: 4, target: 2 }}
        warnings={[
          { kind: "twoCardCombos", count: 1, bracket: 4 },
          { kind: "gameChangerFloor", count: 4, bracket: 4 },
          { kind: "lowLands", count: 30, advised: { min: 33, max: 38 } },
        ]}
      />
    );

    expect(names(document.body)).toEqual([
      "Why? Two-card combos",
      "Why? Game Changers",
      "Why? Target bracket",
    ]);
  });

  it("are the Game Changers counted beside the bracket, once the deck has one", async () => {
    const { rerender } = renderWithIntl(
      <GameChangersBadge count={0} targetBracket={2} />
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();

    rerender(
      <GameChangersBadge
        count={1}
        names={["Rhystic Study"]}
        targetBracket={2}
      />
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Why? Game Changers" })
    );

    expect(
      await screen.findByText(/Brackets 1 and 2 allow none, Bracket 3 up to 3/)
    ).toBeVisible();
  });
});
