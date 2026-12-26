/**
 * What breaks under another format, each with the rule behind it when it is explained there
 * (I-27 slice 3). The ban lists do not load here: the network is not part of these cases.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DeckFormat } from "@/lib/deck/formats";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { FormatSwitchPreview } from "./FormatSwitchPreview";

function renderSwitchTo(target: DeckFormat) {
  renderWithProviders(
    <FormatSwitchPreview
      deck={aDeck({
        format: "modern",
        cards: [aDeckCard({ name: "Lightning Bolt", quantity: 4 })],
      })}
      target={target}
      onConfirm={() => undefined}
      onCancel={() => undefined}
    />
  );
}

beforeEach(() => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    Response.json({ object: "error" }, { status: 404 })
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("FormatSwitchPreview", () => {
  it("explains the size and the single copy by the rules of the format switched to", async () => {
    renderSwitchTo("brawl");
    expect(
      screen
        .getAllByRole("button", { name: /^Why\?/ })
        .map((button) => button.textContent)
    ).toEqual(["Why? Deck size", "Why? One copy of each card"]);

    await userEvent.click(
      screen.getByRole("button", { name: "Why? One copy of each card" })
    );

    expect(
      await screen.findByText(/^Every card in a Brawl deck must have/)
    ).toBeVisible();
  });

  it("offers no Why? for Duel Commander, whose rules are not explained yet", () => {
    renderSwitchTo("duel");

    expect(
      screen.getByText(/More copies than Duel Commander/)
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Why\?/ })).toBeNull();
  });
});
