import { act, cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QuickAddCollectionButton } from "./QuickAddCollectionButton";
import { useCollectionStore } from "@/lib/collection/store";
import type { AddToCollectionInput } from "@/lib/collection/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { renderWithProviders } from "@/test/render";

const SIGNED_IN = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};

// The store's real action posts to /api/collection. The button's own job ends at
// the input it hands over, so that handover is what these tests observe. The
// promise stays pending until the test settles it inside `act`, as the store
// would once its POST answered.
const realAddToCollection = useCollectionStore.getState().addToCollection;
let settleAdd: () => void = () => {};
const addToCollection = vi.fn<(input: AddToCollectionInput) => Promise<void>>(
  () =>
    new Promise<void>((resolve) => {
      settleAdd = resolve;
    })
);

beforeEach(() => {
  addToCollection.mockClear();
  useCollectionStore.setState({
    collectionCards: {},
    collectionCardsFoil: {},
    addToCollection,
  });
});

afterEach(() => {
  // Unmount before the store changes, or the subscription re-renders the
  // button outside act.
  cleanup();
  useCollectionStore.setState({ addToCollection: realAddToCollection });
});

async function clickAdd(usd: string | null | undefined) {
  const user = userEvent.setup();
  renderWithProviders(
    <QuickAddCollectionButton
      card={aScryfallCard({ name: "Sol Ring", prices: { usd } })}
    />,
    { session: SIGNED_IN }
  );
  await user.click(screen.getByRole("button", { name: "Own Sol Ring" }));
  await act(async () => settleAdd());
  expect(screen.getByText("Added!")).toBeInTheDocument();
}

describe("QuickAddCollectionButton price", () => {
  it("adds the card with Scryfall's USD price as a number", async () => {
    await clickAdd("1.25");

    expect(addToCollection).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Sol Ring", quantity: 1, price: 1.25 })
    );
  });

  it("adds the card without a price when Scryfall has none", async () => {
    await clickAdd(null);

    expect(addToCollection).toHaveBeenCalledWith(
      expect.objectContaining({ price: null })
    );
  });

  it("adds the card without a price, not NaN, when Scryfall's price string is not a number", async () => {
    await clickAdd("N/A");

    expect(addToCollection).toHaveBeenCalledWith(
      expect.objectContaining({ price: null })
    );
  });
});

// I-04 AC-04-07 and AC-04-08: the label was the fixed English word "Own" on
// every page, French included, and every tile of a result grid gave a screen
// reader the same name, so it could not tell which card each button adds.
describe("QuickAddCollectionButton name", () => {
  it("names the card it adds", () => {
    renderWithProviders(
      <QuickAddCollectionButton card={aScryfallCard({ name: "Sol Ring" })} />,
      { session: SIGNED_IN }
    );

    expect(
      screen.getByRole("button", { name: "Own Sol Ring" })
    ).toHaveTextContent("Own");
  });

  it("reads in French on a French page", () => {
    renderWithProviders(
      <QuickAddCollectionButton card={aScryfallCard({ name: "Sol Ring" })} />,
      { session: SIGNED_IN, locale: "fr" }
    );

    expect(
      screen.getByRole("button", { name: "J’ai Sol Ring" })
    ).toHaveTextContent("J’ai");
  });
});

describe("QuickAddCollectionButton target size", () => {
  // WCAG 2.2 SC 2.5.8 (I-04 accessibility bundle 5): the 10 px label and its
  // padding made a button about 21 px tall, over the card image's own button.
  it("is a target at least 24 px tall", () => {
    renderWithProviders(<QuickAddCollectionButton card={aScryfallCard()} />, {
      session: SIGNED_IN,
    });

    expect(screen.getByRole("button", { name: "Own Card" })).toHaveClass("min-h-6");
  });
});
