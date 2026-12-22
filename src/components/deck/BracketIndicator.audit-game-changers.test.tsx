/**
 * The bracket audit groups the deck's Game Changers under the category Wizards gives each one
 * (#2127, I-48 slice 14), in the words of the Game Changers page.
 *
 * Sociable, through the shared harness: only `GET /api/rules/commander` is served by MSW, from the
 * real route handler, so the test breaks when the route stops sending what the audit reads.
 */
import { waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/rules/commander/route";
import { drannithMagistrate } from "@/lib/deck/testing/bracket-decks";
import type { DeckCard } from "@/lib/deck/types";
import { COMMANDER_ANNOUNCEMENTS } from "@/modules/format-rules";
import { setupMsw } from "@/test/msw";
import type { TestLocale } from "@/test/render";
import {
  aDeckOf,
  definitionOf,
  loadAuditDialog,
  namesIn,
  openAudit,
  renderBadge,
} from "./testing/bracket-audit";

const server = setupMsw();
/** Requests for the rules answered in the current test. */
let answered = 0;

/** Serves the rules with this answer and counts the requests. */
function serveRules(answer: () => Response) {
  server.use(
    http.get("*/api/rules/commander", () => {
      answered += 1;
      return answer();
    })
  );
}

/** A card the card data marks as a Game Changer. */
function aGameChanger(name: string): DeckCard {
  return { ...drannithMagistrate(), id: name, scryfallId: name, name };
}

/** Opens the audit of a deck of these cards and returns its Game Changers row. */
async function gameChangersRow(
  cards: readonly DeckCard[],
  locale: TestLocale = "en"
): Promise<HTMLElement> {
  renderBadge({ deck: aDeckOf(cards), locale });
  const audit = await (locale === "fr"
    ? openAudit(
        "Comment cette estimation est-elle obtenue ?",
        "Audit de l'estimation du bracket"
      )
    : openAudit());
  return within(audit).getByRole("listitem", { name: "Game Changers" });
}

beforeAll(loadAuditDialog);
beforeEach(() => {
  answered = 0;
  serveRules(GET);
});

describe("the bracket audit: the category of each Game Changer", () => {
  it("lists the deck's Game Changers under Wizards' categories, in Wizards' order", async () => {
    const row = await gameChangersRow([
      aGameChanger("Mana Vault"),
      aGameChanger("Cyclonic Rift"),
      aGameChanger("Demonic Tutor"),
      aGameChanger("Drannith Magistrate"),
    ]);

    const disruption = await within(row).findByRole("listitem", {
      name: "Disruption (2)",
    });
    expect(namesIn(disruption)).toEqual([
      "Cyclonic Rift",
      "Drannith Magistrate",
    ]);
    const headings = within(row)
      .getAllByRole("heading", { level: 5 })
      .map((heading) => heading.textContent);
    expect(headings).toEqual([
      "Disruption (2)",
      "Tutors (1)",
      "Permanent fast mana (1)",
    ]);
  });

  it("still lists a card Wizards' categories do not hold, under Other", async () => {
    const row = await gameChangersRow([
      aGameChanger("Cyclonic Rift"),
      aGameChanger("A Card Added Tomorrow"),
    ]);

    const other = await within(row).findByRole("listitem", {
      name: "Other (1)",
    });
    expect(namesIn(other)).toEqual(["A Card Added Tomorrow"]);
  });

  it("names the categories in French", async () => {
    const row = await gameChangersRow([aGameChanger("Mana Vault")], "fr");

    expect(
      await within(row).findByRole("listitem", {
        name: "Mana rapide permanent (1)",
      })
    ).toHaveTextContent("Mana Vault");
  });

  it("keeps the plain list when the rules cannot be read", async () => {
    serveRules(() => HttpResponse.json({}, { status: 500 }));
    const row = await gameChangersRow([aGameChanger("Cyclonic Rift")]);

    await waitFor(() => expect(answered).toBe(1));
    expect(namesIn(definitionOf(row, "Cards"))).toEqual(["Cyclonic Rift"]);
    expect(within(row).queryByRole("heading", { level: 5 })).toBeNull();
  });

  it("keeps the plain list for an answer the browser cached before it held the categories", async () => {
    serveRules(() => HttpResponse.json({ ...COMMANDER_ANNOUNCEMENTS.at(-1) }));
    const row = await gameChangersRow([aGameChanger("Cyclonic Rift")]);

    await waitFor(() => expect(answered).toBe(1));
    expect(namesIn(definitionOf(row, "Cards"))).toEqual(["Cyclonic Rift"]);
  });

  it("asks for nothing when the deck plays no Game Changer", async () => {
    const row = await gameChangersRow([
      { ...drannithMagistrate(), name: "Opt", isGameChanger: false },
    ]);

    expect(definitionOf(row, "Cards")).toHaveTextContent("None");
    expect(answered).toBe(0);
  });
});
