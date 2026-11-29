/**
 * The verdict panel (I-02 slice 3): passed, corrected and rejected are words,
 * the count or the rules sit at the top, and a rejection offers no deck.
 */
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DeckCorrection } from "@/app/api/ai/build/types";
import { renderWithIntl } from "@/test/render-with-intl";
import { BuildVerdictPanel } from "./BuildVerdictPanel";

const REMOVED: DeckCorrection = {
  action: "removed",
  name: "Mana Crypt",
  quantity: 1,
  reason: "banned",
};

describe("BuildVerdictPanel", () => {
  it("shows a passed deck as passed, with no corrections, in English and French", () => {
    const onOpenDeck = vi.fn();
    const { unmount } = renderWithIntl(
      <BuildVerdictPanel
        verdict={{ status: "passed", correctionCount: 0 }}
        onOpenDeck={onOpenDeck}
      />
    );
    expect(
      screen.getByRole("heading", {
        name: "Checked against card data: passed",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText("No corrections. The list was legal as generated.")
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open the deck" }));
    expect(onOpenDeck).toHaveBeenCalledOnce();
    unmount();

    renderWithIntl(
      <BuildVerdictPanel
        verdict={{ status: "passed", correctionCount: 0 }}
        onOpenDeck={vi.fn()}
      />,
      { locale: "fr" }
    );
    expect(
      screen.getByRole("heading", {
        name: "Vérifié avec les données des cartes : accepté",
      })
    ).toBeInTheDocument();
  });

  it("shows a corrected deck as corrected and counts the changes at the top", () => {
    renderWithIntl(
      <BuildVerdictPanel
        verdict={{
          status: "corrected",
          correctionCount: 1,
          corrections: [REMOVED],
        }}
        onOpenDeck={vi.fn()}
      />
    );
    expect(screen.getByText("Corrected")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Checked against card data: 1 correction",
      })
    ).toBeInTheDocument();
    expect(screen.queryByText("passed")).not.toBeInTheDocument();
  });

  it("shows a rejected deck's rules and offers no deck to open", () => {
    renderWithIntl(
      <BuildVerdictPanel
        verdict={{
          status: "rejected",
          rules: ["Island has an invalid quantity."],
        }}
      />
    );
    expect(
      screen.getByRole("heading", {
        name: "Checked against card data: rejected",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Island has an invalid quantity.")
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Open the deck" })
    ).not.toBeInTheDocument();
  });

  it("stays rejected when the check named no rule, and does not say the deck passed", () => {
    renderWithIntl(
      <BuildVerdictPanel verdict={{ status: "rejected", rules: [] }} />
    );
    expect(
      screen.getByRole("heading", {
        name: "Checked against card data: rejected",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText("The check rejected the deck and named no rule.")
    ).toBeInTheDocument();
    expect(screen.queryByText(/passed/i)).not.toBeInTheDocument();
  });
});
