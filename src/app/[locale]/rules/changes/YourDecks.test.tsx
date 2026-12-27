/**
 * The signed-in player's decks on `/rules/changes` (I-48 slice 4). The session and the database
 * are the two boundary fakes; the rules, the review and the view are real.
 */
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { renderWithProviders, type TestLocale } from "@/test/render";

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  findMany: vi.fn(),
  findDecks: vi.fn(),
  findUser: vi.fn(),
}));

vi.mock(import("@/lib/auth/config"), () => ({ auth: fake.auth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    deckCard: { findMany: fake.findMany },
    deck: { findMany: fake.findDecks },
    user: { findUnique: fake.findUser },
  });
});

import { YourDecks } from "./YourDecks";

function row(deckId: string, name: string, category = "other") {
  return { name, category, deck: { id: deckId, name: `Deck ${deckId}` } };
}

/** A whole stored deck of `cardNames`, as the bracket read returns it. */
function storedDeck(
  id: string,
  targetBracket: number,
  cardNames: readonly string[]
) {
  return {
    id,
    name: `Deck ${id}`,
    format: "commander",
    targetBracket,
    manualBracket: null,
    pairingType: "none",
    createdAt: new Date("2025-06-01T00:00:00Z"),
    updatedAt: new Date("2025-06-01T00:00:00Z"),
    cards: cardNames.map((name) => ({
      ...aDeckCard({ id: name, name }),
      deckId: id,
      isCommander: false,
      isPartner: false,
    })),
  };
}

async function renderYourDecks(locale: TestLocale = "en") {
  renderWithProviders(<>{await YourDecks()}</>, { locale });
}

beforeEach(() => {
  vi.resetAllMocks();
  fake.auth.mockResolvedValue({ user: { id: "player-1" } });
  fake.findUser.mockResolvedValue({ id: "player-1" });
  fake.findMany.mockResolvedValue([]);
  fake.findDecks.mockResolvedValue([]);
});

describe("YourDecks", () => {
  it("links each deck to look at again, with the reason", async () => {
    fake.findMany.mockResolvedValue([
      row("a", "Mana Drain"),
      row("b", "Mana Crypt"),
    ]);
    await renderYourDecks();

    const [first, second] = within(
      screen.getByRole("region", { name: "Your decks" })
    ).getAllByRole("listitem");
    expect(within(first).getByRole("link", { name: "Deck a" })).toHaveAttribute(
      "href",
      expect.stringContaining("/builder/a")
    );
    expect(first).toHaveTextContent(
      "December 14, 2026. New Game Changers (1): Mana Drain"
    );
    expect(second).toHaveTextContent("Banned: Mana Crypt");
  });

  it("reads only the player's own Commander decks, without their other zones", async () => {
    await renderYourDecks();

    expect(fake.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          deck: { userId: "player-1", format: "commander" },
          zone: "main",
          name: { in: expect.arrayContaining(["Mana Drain", "Mana Crypt"]) },
        },
      })
    );
  });

  it("says when no deck is concerned", async () => {
    await renderYourDecks();

    expect(
      screen.getByText(
        "None of your Commander decks holds a banned card or a card the announcement of December 14, 2026 moved."
      )
    ).toBeInTheDocument();
  });

  it("shows nothing to a signed-out visitor and reads no deck", async () => {
    fake.auth.mockResolvedValue(null);
    await renderYourDecks();

    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(fake.findMany).not.toHaveBeenCalled();
  });

  it("says the decks could not be checked when the session cannot be, and reads none", async () => {
    fake.findUser.mockRejectedValue(new Error("offline"));
    await renderYourDecks();

    expect(screen.getByRole("region", { name: "Your decks" })).toBeVisible();
    expect(fake.findMany).not.toHaveBeenCalled();
  });

  it("shows nothing to a session whose account is gone", async () => {
    fake.findUser.mockResolvedValue(null);
    await renderYourDecks();

    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("says the decks could not be checked when the read fails", async () => {
    fake.findMany.mockRejectedValue(new Error("offline"));
    await renderYourDecks();

    expect(
      screen.getByText(
        "Your decks could not be checked. Reload the page to try again."
      )
    ).toBeInTheDocument();
  });

  // One Game Changer puts a deck in bracket 3 at least (Wizards' bracket text of 2025-10-21).
  it("says how the announcement moved each deck's estimated bracket, and when it passes the target", async () => {
    fake.findMany.mockResolvedValue([
      row("a", "Mana Drain"),
      row("b", "Mana Drain"),
    ]);
    fake.findDecks.mockResolvedValue([
      storedDeck("a", 2, ["Mana Drain"]),
      storedDeck("b", 3, ["Mana Drain", "Rhystic Study"]),
    ]);
    const studied = await fake.findDecks();
    studied[1].cards[1].isGameChanger = true;
    await renderYourDecks();

    const [moved, unmoved] = screen.getAllByRole("listitem");
    expect(moved).toHaveTextContent(
      "Estimated bracket: 1 before this change, 3 now. Your target is 2."
    );
    expect(unmoved).toHaveTextContent(
      "Estimated bracket: 3, as before this change."
    );
    expect(unmoved).not.toHaveTextContent("Your target");
    expect(
      screen.getByText("These estimates do not check two-card combos.")
    ).toBeInTheDocument();
  });

  it("says it in French", async () => {
    fake.findMany.mockResolvedValue([row("a", "Mana Drain")]);
    fake.findDecks.mockResolvedValue([storedDeck("a", 2, ["Mana Drain"])]);
    await renderYourDecks("fr");

    expect(screen.getByRole("listitem")).toHaveTextContent(
      "Bracket estimé : 1 avant ce changement, 3 maintenant. Votre cible est 2."
    );
  });

  it("gives no estimate to a deck the newest announcement did not touch", async () => {
    fake.findMany.mockResolvedValue([row("a", "Mana Crypt")]);
    await renderYourDecks();

    expect(screen.getByRole("listitem")).not.toHaveTextContent("Estimated");
    expect(fake.findDecks).not.toHaveBeenCalled();
  });

  it("still lists the decks when their brackets cannot be read", async () => {
    fake.findMany.mockResolvedValue([row("a", "Mana Drain")]);
    fake.findDecks.mockRejectedValue(new Error("offline"));
    await renderYourDecks();

    const deck = screen.getByRole("listitem");
    expect(deck).toHaveTextContent("New Game Changers (1): Mana Drain");
    expect(deck).not.toHaveTextContent("Estimated");
  });
});
