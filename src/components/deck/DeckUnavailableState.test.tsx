import { fireEvent, screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/render-with-intl";
import { describe, expect, it, vi } from "vitest";
import React, { act } from "react";
import { useBuilderPanelsPreferencesStore } from "@/lib/ui/builder-panels-preferences";
import { DeckUnavailableState } from "./DeckUnavailableState";

vi.mock(import("@/i18n/navigation"), () => import("@/test/i18n-navigation-stub"));

function show(loadError: string | null, onRetry = vi.fn()) {
  renderWithIntl(
    <DeckUnavailableState isLoading={false} loadError={loadError} onRetry={onRetry} />
  );
  return onRetry;
}

describe("DeckUnavailableState", () => {
  it("shows an accessible editor-shaped skeleton while a deck loads", () => {
    const { container } = renderWithIntl(
      <DeckUnavailableState isLoading loadError={null} onRetry={vi.fn()} />
    );

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Loading deck");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(container.querySelectorAll("aside")).toHaveLength(2);
    expect(container.querySelector("main")).toBeInTheDocument();
  });

  // I-117 requirement 3.4: nothing moves on a tablet when the deck arrives.
  it("draws the deck and the panel the player keeps beside it on a tablet", () => {
    const { container } = renderWithIntl(
      <DeckUnavailableState isLoading loadError={null} onRetry={vi.fn()} />
    );
    const hidden = () =>
      [...container.querySelectorAll("aside")].map((panel) =>
        panel.classList.contains("md:max-lg:hidden")
      );
    expect(hidden()).toEqual([false, true]);

    act(() => useBuilderPanelsPreferencesStore.getState().showBeside("stats"));

    expect(hidden()).toEqual([true, false]);
  });

  it("announces the loading skeleton in French", () => {
    renderWithIntl(
      <DeckUnavailableState isLoading loadError={null} onRetry={vi.fn()} />,
      { locale: "fr" }
    );

    expect(screen.getByRole("status")).toHaveTextContent("Chargement du deck");
  });

  it("distinguishes a failed load from a missing deck and offers retry", () => {
    const retry = show("Network timeout");

    expect(screen.getByText("Could not load your decks")).toBeInTheDocument();
    expect(screen.queryByText("Deck not found")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("shows the missing-deck state without a retry action after a successful load", () => {
    show(null);

    expect(screen.getByText("Deck not found")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });

  it("offers retry for an individual deck failure without calling it a list failure", () => {
    const retry = vi.fn();
    renderWithIntl(
      <DeckUnavailableState isLoading={false} loadError="offline" errorSource="deck" onRetry={retry} />
    );

    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.queryByText("Could not load your decks")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  // I-24 bundle 6 (WCAG 1.3.1, 2.4.1): the builder shows this in place of the deck, so it holds
  // the page's one main landmark in every state.
  it.each([
    { state: "loading", isLoading: true, loadError: null, text: "Loading deck…" },
    { state: "missing", isLoading: false, loadError: null, text: "Deck not found" },
    {
      state: "failed",
      isLoading: false,
      loadError: "offline",
      text: "Could not load your decks",
    },
  ])(
    "holds the $state message in the page's main landmark",
    ({ isLoading, loadError, text }) => {
      renderWithIntl(
        <DeckUnavailableState
          isLoading={isLoading}
          loadError={loadError}
          onRetry={vi.fn()}
        />
      );

      const main = screen.getByRole("main");

      expect(main).toHaveAttribute("id", "main-content");
      expect(main).toContainElement(screen.getByText(text));
    }
  );
});
