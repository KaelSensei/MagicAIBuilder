/**
 * The signed-in player's decks on `/rules/changes` (I-48 slice 4). The session and the database
 * are the two boundary fakes; the rules, the review and the view are real.
 */
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";

const fake = vi.hoisted(() => ({ auth: vi.fn(), findMany: vi.fn() }));

vi.mock(import("@/lib/auth/config"), () => ({ auth: fake.auth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    deckCard: { findMany: fake.findMany },
  });
});

import { YourDecks } from "./YourDecks";

function row(deckId: string, name: string, category = "other") {
  return { name, category, deck: { id: deckId, name: `Deck ${deckId}` } };
}

async function renderYourDecks() {
  renderWithProviders(<>{await YourDecks()}</>);
}

beforeEach(() => {
  vi.resetAllMocks();
  fake.auth.mockResolvedValue({ user: { id: "player-1" } });
  fake.findMany.mockResolvedValue([]);
});

describe("YourDecks", () => {
  it("links each deck to look at again, with the reason", async () => {
    fake.findMany.mockResolvedValue([
      row("a", "Farewell"),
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
      "February 9, 2026 — New Game Changers (1): Farewell"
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
          name: { in: expect.arrayContaining(["Farewell", "Mana Crypt"]) },
        },
      })
    );
  });

  it("says when no deck is concerned", async () => {
    await renderYourDecks();

    expect(
      screen.getByText(
        "None of your Commander decks holds a banned card or a card the announcement of February 9, 2026 moved."
      )
    ).toBeInTheDocument();
  });

  it("shows nothing to a signed-out visitor and reads no deck", async () => {
    fake.auth.mockResolvedValue(null);
    await renderYourDecks();

    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(fake.findMany).not.toHaveBeenCalled();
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
});
