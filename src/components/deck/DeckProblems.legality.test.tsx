/**
 * The server's legality verdict in the builder (I-42 slice 2, requirements 2.2 and 2.3), beside
 * the alert it takes the bans from. MSW stands in for `GET /api/decks/[id]/legality`; the check,
 * the policy that splits the problems, and the panel are the real ones.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, type JsonBodyType } from "msw";
import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aLegalityVerdict } from "@/test/builders/legality";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckProblems } from "./DeckProblems";

const NO_PROBLEMS = {
  bannedCards: [],
  colorIdentityViolations: [],
  commanderRuleIssues: [],
};

const DECK = aDeck({
  cards: [
    aDeckCard({ id: "r1", scryfallId: "s1", name: "Mana Crypt" }),
    aDeckCard({ id: "r2", scryfallId: "s2", name: "Lightning Bolt" }),
  ],
});

const server = setupMsw(
  http.get("/api/decks/:id/legality", () =>
    HttpResponse.json(aLegalityVerdict())
  )
);

function serverAnswers(body: JsonBodyType, status = 200): void {
  server.use(
    http.get("/api/decks/:id/legality", () =>
      HttpResponse.json(body, { status })
    )
  );
}

interface Scene {
  readonly deck?: Deck;
  readonly stats?: Partial<ComponentProps<typeof DeckProblems>["stats"]>;
  readonly locale?: TestLocale;
}

function renderProblems({ deck = DECK, stats = {}, locale }: Scene = {}) {
  return renderWithProviders(
    <DeckProblems
      deck={deck}
      stats={{ ...NO_PROBLEMS, ...stats }}
      isSaving={false}
    />,
    { locale }
  );
}

/** The panel's section, once `text` is in it. */
async function panelSaying(text: string | RegExp): Promise<HTMLElement> {
  await screen.findByText(text);
  return screen.getByRole("region", { name: "Card legality" });
}

describe("DeckProblems: the server's legality verdict", () => {
  it("names each illegal card with its verdict, the list and the date of the card data", async () => {
    serverAnswers(
      aLegalityVerdict(
        { name: "Lightning Bolt", reason: "not_legal" },
        { name: "Mana Crypt", reason: "banned" }
      )
    );
    const user = userEvent.setup();
    renderProblems();

    const panel = await panelSaying("2 cards are not legal in Commander");
    await user.click(
      within(panel).getByRole("button", {
        name: "2 cards are not legal in Commander",
      })
    );

    expect(
      within(panel)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual([
      "Lightning BoltNot legal in Commander",
      "Mana CryptBanned in Commander Why? Ban list",
    ]);
    expect(
      within(panel).getByText(
        "Scryfall's Commander list, card data of Dec 22, 2026, 1:30 AM"
      )
    ).toBeInTheDocument();
  });

  it("explains the ban list once and the color identity once, beside the first card each concerns", async () => {
    serverAnswers(
      aLegalityVerdict(
        { name: "Lightning Bolt", reason: "banned" },
        { name: "Mana Crypt", reason: "banned" }
      )
    );
    const user = userEvent.setup();
    renderProblems({
      stats: { colorIdentityViolations: ["Lightning Bolt", "Mana Crypt"] },
    });

    await user.click(
      await screen.findByRole("button", {
        name: "2 cards are not legal in Commander",
      })
    );
    const [first, second] = screen.getAllByRole("listitem");

    expect(
      within(first)
        .getAllByRole("button")
        .map((button) => button.textContent)
    ).toEqual(["Why? Ban list", "Why? Color identity"]);
    expect(within(second).queryByRole("button")).toBeNull();
  });

  // Duel Commander rule 304.2: such a card "may be in the 99" (I-42 requirement 3.3).
  it.each([
    [
      "en",
      "Banned as a commander in Duel Commander: the card is still legal in the main deck",
    ],
    [
      "fr",
      "Bannie comme commandant en Duel Commander : elle reste légale dans le deck principal",
    ],
  ] as const)(
    "says in %s that a card banned as commander may stay in the deck list",
    async (locale, words) => {
      const user = userEvent.setup();
      serverAnswers({
        ...aLegalityVerdict({
          name: "Mana Crypt",
          reason: "banned_as_commander",
        }),
        format: "duel",
      });
      renderProblems({ locale });
      await user.click(
        await screen.findByRole("button", { name: /^1 .+Duel Commander$/ })
      );

      expect(screen.getByText(words)).toBeInTheDocument();
    }
  );

  it("says every card is legal, by which list and which card data", async () => {
    renderProblems();

    const panel = await panelSaying("Every card is legal in Commander.");

    expect(
      within(panel).getByText(
        "Scryfall's Commander list, card data of Dec 22, 2026, 1:30 AM"
      )
    ).toBeInTheDocument();
  });

  it("says the check did not run, never that the deck is legal, and checks again when asked", async () => {
    serverAnswers({ error: "Scryfall could not be reached" }, 502);
    const user = userEvent.setup();
    renderProblems({ stats: { bannedCards: ["Mana Crypt"] } });

    const panel = await panelSaying(
      "The legality check did not run. This deck may hold cards that are not legal in Commander."
    );
    expect(panel).not.toHaveTextContent("Every card is legal");
    // The browser's own ban list is all there is, so the alert keeps it.
    expect(screen.getByText("1 banned")).toBeInTheDocument();

    serverAnswers(aLegalityVerdict());
    await user.click(
      within(panel).getByRole("button", { name: "Check again" })
    );

    await panelSaying("Every card is legal in Commander.");
    expect(screen.queryByText("1 banned")).not.toBeInTheDocument();
  });

  it("lists a card the server and the browser both fault once, with everything held against it", async () => {
    serverAnswers(
      aLegalityVerdict(
        { name: "Lightning Bolt", reason: "unverified" },
        { name: "Mana Crypt", reason: "preview", releasesOn: "2027-01-15" }
      )
    );
    const user = userEvent.setup();
    renderProblems({
      stats: {
        bannedCards: ["Mana Crypt"],
        colorIdentityViolations: ["Lightning Bolt"],
        commanderRuleIssues: [
          {
            cardId: "r1",
            cardName: "Mana Crypt",
            rule: "colorless-identity-mana",
          },
        ],
      },
    });

    const panel = await panelSaying(
      "1 card is not legal in Commander, 1 card could not be checked"
    );
    await user.click(within(panel).getByRole("button"));

    const [bolt, crypt] = within(panel).getAllByRole("listitem");
    expect(bolt).toHaveTextContent(
      "Not checked: Scryfall has no data for this printing"
    );
    expect(bolt).toHaveTextContent(
      "Also outside your commander's color identity"
    );
    expect(crypt).toHaveTextContent(
      "Preview card, not legal in Commander before its release on Jan 15, 2027"
    );
    expect(crypt).toHaveTextContent(
      "Your commander's color identity has no colors"
    );
    expect(
      screen.queryByRole("button", { name: "Toggle deck warnings" })
    ).not.toBeInTheDocument();
  });

  it("does not call the deck legal while a change is checked, and still names the cards it keeps", async () => {
    serverAnswers(aLegalityVerdict({ name: "Mana Crypt", reason: "banned" }));
    const user = userEvent.setup();
    const { rerender } = renderProblems();
    const panel = await panelSaying("1 card is not legal in Commander");
    await user.click(within(panel).getByRole("button"));

    const [crypt] = DECK.cards;
    rerender(
      <DeckProblems
        deck={{ ...DECK, cards: [crypt] }}
        stats={NO_PROBLEMS}
        isSaving
      />
    );
    expect(
      within(panel).getByText("1 card is not legal in Commander")
    ).toBeInTheDocument();
    expect(
      within(panel).getByText("Checking your last change…")
    ).toBeInTheDocument();

    rerender(
      <DeckProblems
        deck={{ ...DECK, cards: DECK.cards.slice(1) }}
        stats={NO_PROBLEMS}
        isSaving
      />
    );
    expect(panel).toHaveTextContent(/^Checking card legality…$/);
  });

  it("says a format the server has no rules for is not checked", async () => {
    serverAnswers({ kind: "unsupported_format", format: "canlander" });
    renderProblems();

    const panel = await panelSaying(
      "Card legality is not checked for this deck's format."
    );
    expect(panel).not.toHaveTextContent("legal in");
  });

  it("leaves a guest deck to the alert, without asking the server", async () => {
    renderProblems({
      deck: { ...DECK, id: GUEST_DECK_ID },
      stats: { bannedCards: ["Mana Crypt"] },
    });

    expect(await screen.findByText("1 banned")).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Card legality" })
    ).not.toBeInTheDocument();
  });

  it("speaks French", async () => {
    serverAnswers(aLegalityVerdict({ name: "Mana Crypt", reason: "banned" }));
    const user = userEvent.setup();
    renderProblems({ locale: "fr" });

    await user.click(
      await screen.findByRole("button", {
        name: "1 carte n’est pas légale en Commander",
      })
    );

    const panel = screen.getByRole("region", { name: "Légalité des cartes" });
    expect(panel).toHaveTextContent("Bannie en Commander");
    expect(panel).toHaveTextContent(
      "Liste Commander de Scryfall, données des cartes du 22 déc. 2026, 01:30"
    );
  });

  it("leaves a dismissed alert away when the verdict takes a ban from it", async () => {
    serverAnswers(aLegalityVerdict({ name: "Mana Crypt", reason: "banned" }));
    const user = userEvent.setup();
    renderProblems({
      stats: {
        bannedCards: ["Mana Crypt"],
        colorIdentityViolations: ["Lightning Bolt"],
      },
    });
    await user.click(
      screen.getByRole("button", { name: "Dismiss deck warnings" })
    );

    await panelSaying("1 card is not legal in Commander");

    expect(screen.queryByText("1 color ID")).not.toBeInTheDocument();
  });

  it.each([
    ["an illegal card", "not_legal", "error"],
    ["a card no list could check", "unverified", "warn"],
  ] as const)("draws %s with its own icon", async (_card, reason, status) => {
    serverAnswers(aLegalityVerdict({ name: "Lightning Bolt", reason }));
    renderProblems();

    const summary = await screen.findByRole("button", { name: /^1 card/ });

    expect(summary.querySelector("[data-status]")).toHaveAttribute(
      "data-status",
      status
    );
  });
});
