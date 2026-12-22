import { fireEvent, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import deckMessages from "@/messages/en/deck.json";
import { renderWithIntl } from "@/test/render-with-intl";
import { DeckListRefreshNotice } from "./DeckListRefreshNotice";

it("warns that cached decks may be stale and lets the player retry", () => {
  const retry = vi.fn();

  renderWithIntl(<DeckListRefreshNotice missingDeckCount={0} onRetry={retry} />);

  expect(screen.getByRole("alert")).toHaveTextContent(
    deckMessages.home.loadFailedDescription
  );
  fireEvent.click(screen.getByRole("button", { name: deckMessages.home.retry }));
  expect(retry).toHaveBeenCalledOnce();
});

it.each([
  {
    locale: "en",
    count: 1,
    says: "1 of your decks could not be loadedThis list is incomplete: the search, the filters and the sort leave it out.",
  },
  {
    locale: "fr",
    count: 13,
    says: "13 de vos decks n'ont pas pu être chargésCette liste est incomplète : la recherche, les filtres et le tri les ignorent.",
  },
] as const)(
  "says in $locale that $count of the player's decks are missing",
  ({ locale, count, says }) => {
    renderWithIntl(
      <DeckListRefreshNotice missingDeckCount={count} onRetry={vi.fn()} />,
      { locale }
    );

    expect(screen.getByRole("alert")).toHaveTextContent(says);
  }
);
