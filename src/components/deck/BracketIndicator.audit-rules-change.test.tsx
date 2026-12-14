/**
 * The bracket audit names the deck's cards the newest Commander announcement moved (I-48 slice 5,
 * the notice in the editor).
 *
 * Sociable, through the shared harness, with the deck open in the store as in the builder; only
 * `GET /api/rules/commander` is served by MSW, with the real announcement. The
 * newest announcement is the one of 2026-12-14, which made Mana Drain a Game Changer.
 */
import { waitFor, within } from "@testing-library/react";
import { http, HttpResponse, type JsonBodyType } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import { aCreature } from "@/lib/deck/testing/bracket-decks";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { COMMANDER_ANNOUNCEMENTS } from "@/modules/format-rules";
import { setupMsw } from "@/test/msw";
import type { TestLocale } from "@/test/render";
import {
  aDeckOf,
  loadAuditDialog,
  openAudit,
  renderBadge,
} from "./testing/bracket-audit";

const server = setupMsw();
/** Requests for the rules answered in the current test. */
let answered = 0;

/** Serves the rules, or a failure, and counts the answers. */
function serveRules(
  status = 200,
  body: JsonBodyType = { ...COMMANDER_ANNOUNCEMENTS.at(-1) }
) {
  server.use(
    http.get("*/api/rules/commander", () => {
      answered += 1;
      return HttpResponse.json(body, { status });
    })
  );
}

const TITLE = "What the newest announcement changed in this deck";

function card(name: string, overrides: Partial<DeckCard> = {}): DeckCard {
  return { ...aCreature(1, 1), id: name, name, ...overrides };
}

async function auditOf(deck: Deck, locale?: TestLocale) {
  useDeckStore.setState({
    decks: { [deck.id]: deck },
    activeDeckId: deck.id,
  });
  renderBadge({ deck, locale });
  return within(
    await (locale === "fr"
      ? openAudit(
          "Comment cette estimation est-elle obtenue ?",
          "Audit de l'estimation du bracket"
        )
      : openAudit())
  );
}

beforeAll(loadAuditDialog);
beforeEach(() => {
  useDeckStore.setState({ decks: {}, activeDeckId: null });
  answered = 0;
  serveRules();
});

describe("the bracket audit — the newest Commander announcement", () => {
  it("names the cards it moved, its day, and links to every change", async () => {
    const audit = await auditOf(aDeckOf([card("Mana Drain"), card("Opt")]));

    expect(await audit.findByRole("region", { name: TITLE })).toHaveTextContent(
      "December 14, 2026 — New Game Changers (1): Mana Drain"
    );
    expect(
      audit.getByRole("link", { name: "Every Commander rules change" })
    ).toHaveAttribute("href", expect.stringMatching(/\/rules\/changes$/));
  });

  it("says nothing for a deck it did not touch, an older change included", async () => {
    // Rhystic Study was already a Game Changer; Expropriate left the list in October 2025.
    const audit = await auditOf(
      aDeckOf([card("Rhystic Study"), card("Expropriate")])
    );

    await waitFor(() => expect(answered).toBe(1));
    expect(audit.queryByRole("region", { name: TITLE })).toBeNull();
  });

  it("leaves out a card that is only under consideration", async () => {
    const audit = await auditOf(
      aDeckOf([card("Mana Drain", { zone: "maybeboard", isMaybeboard: true })])
    );

    await waitFor(() => expect(answered).toBe(1));
    expect(audit.queryByRole("region", { name: TITLE })).toBeNull();
  });

  it("reads each list for the cards it concerns: the companion apart from the deck", async () => {
    serveRules(200, {
      date: "2026-02-09",
      changes: [
        { list: "bannedAsCompanion", added: ["Opt", "Lutri"], removed: [] },
        { list: "gameChangers", added: ["Lutri"], removed: ["Opt"] },
      ],
    });
    const audit = await auditOf(
      aDeckOf([card("Opt"), card("Lutri", { category: "companion" })])
    );

    const region = await audit.findByRole("region", { name: TITLE });
    expect(region).toHaveTextContent(/companion.*: Lutri/i);
    expect(region).toHaveTextContent(/Game Changers.*: Opt/);
    expect(region.textContent?.match(/Lutri/g)).toHaveLength(1);
    expect(region.textContent?.match(/Opt/g)).toHaveLength(1);
  });

  it("says nothing, and keeps the audit, when the rules cannot be read", async () => {
    serveRules(500);
    const audit = await auditOf(aDeckOf([card("Mana Drain")]));

    await waitFor(() => expect(answered).toBe(1));
    expect(audit.queryByRole("region", { name: TITLE })).toBeNull();
    expect(audit.getByText(/^Estimate = /)).toBeInTheDocument();
  });

  it("reads in French", async () => {
    const audit = await auditOf(aDeckOf([card("Mana Drain")]), "fr");

    expect(
      await audit.findByRole("region", {
        name: "Ce que la dernière annonce a changé dans ce deck",
      })
    ).toHaveTextContent("14 décembre 2026");
  });
});
