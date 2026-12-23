import {
  act,
  cleanup,
  isInaccessible,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QuickAddCollectionButton } from "./QuickAddCollectionButton";
import { http, HttpResponse } from "msw";
import { useToastStore } from "@/hooks/useToast";
import { useCollectionStore } from "@/lib/collection/store";
import type {
  AddToCollectionInput,
  CollectionWriteOutcome,
} from "@/lib/collection/types";
import { aCollectionCard } from "@/test/builders/collection";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";

const server = setupMsw();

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
const addToCollection = vi.fn<
  (input: AddToCollectionInput) => Promise<CollectionWriteOutcome>
>(
  () =>
    new Promise((resolve) => {
      settleAdd = () => resolve("saved");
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

// I-04 accessibility (WCAG 2.2 SC 1.1.1, 1.3.1): once a card is owned, the
// badge was a check icon and a bare count, named only by a `title`, so a screen
// reader heard "2" on each owned tile of the grid, with no word of what it counts
// nor which card it belongs to.
describe("QuickAddCollectionButton owned state", () => {
  function renderOwned(locale?: "fr") {
    useCollectionStore.setState({
      collectionCards: {
        "sol-ring": aCollectionCard({
          id: "plain",
          scryfallId: "sol-ring",
          quantity: 1,
        }),
      },
      collectionCardsFoil: {
        "sol-ring": aCollectionCard({
          id: "foil",
          scryfallId: "sol-ring",
          quantity: 1,
          foil: true,
        }),
      },
    });
    renderWithProviders(
      <QuickAddCollectionButton
        card={aScryfallCard({ id: "sol-ring", name: "Sol Ring" })}
      />,
      { session: SIGNED_IN, locale }
    );
  }

  it("tells a screen reader how many copies of which card you own", () => {
    renderOwned();

    expect(
      screen.getByText("You own 2 copies of Sol Ring")
    ).toBeInTheDocument();
  });

  it("keeps the bare count from a screen reader", () => {
    renderOwned();

    expect(isInaccessible(screen.getByText("2"))).toBe(true);
  });

  it("reads in French on a French page", () => {
    renderOwned("fr");

    expect(
      screen.getByText("Vous possédez 2 exemplaires de la carte Sol Ring")
    ).toBeInTheDocument();
  });
});

// I-06 AC-06-04: the button said "Added!" for a card the server had refused.
describe("QuickAddCollectionButton when the card is not saved", () => {
  it("says so instead of Added!, and adds the card on the next press", async () => {
    useToastStore.setState({ toasts: [] });
    useCollectionStore.setState({ addToCollection: realAddToCollection });
    const solRing = { scryfallId: "sol-ring", name: "Sol Ring" };
    server.use(
      http.post(
        "/api/collection",
        () => HttpResponse.json({ error: "Failed" }, { status: 500 }),
        { once: true }
      ),
      http.post("/api/collection", () =>
        HttpResponse.json(aCollectionCard(solRing), { status: 201 })
      )
    );
    const user = userEvent.setup();
    renderWithProviders(
      <QuickAddCollectionButton
        card={aScryfallCard({ id: "sol-ring", name: "Sol Ring" })}
      />,
      { session: SIGNED_IN }
    );

    await user.click(screen.getByRole("button", { name: "Own Sol Ring" }));

    await waitFor(() =>
      expect(useToastStore.getState().toasts).toEqual([
        expect.objectContaining({
          type: "error",
          message: "Could not add Sol Ring to your collection. Try again.",
        }),
      ])
    );
    expect(screen.queryByText("Added!")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Own Sol Ring" }));

    expect(await screen.findByText("Added!")).toBeInTheDocument();
    expect(useToastStore.getState().toasts).toHaveLength(1);
  });
});

// I-04 accessibility (WCAG 2.2 SC 2.4.3, https://www.w3.org/TR/WCAG22/#focus-order,
// read 2026-12-23): the button leaves once the card is owned, and the focus fell
// to the top of the page with it.
describe("QuickAddCollectionButton focus", () => {
  async function pressOwn(): Promise<void> {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <QuickAddCollectionButton card={aScryfallCard({ name: "Sol Ring" })} />
        <button type="button">Next</button>
      </>,
      { session: SIGNED_IN }
    );
    await user.tab();
    await user.keyboard("[Enter]");
  }

  it("goes to the badge that takes the button's place", async () => {
    await pressOwn();

    await act(async () => settleAdd());

    expect(screen.getByText("Added!")).toHaveFocus();
  });

  it("stays where the player went while the card was being saved", async () => {
    await pressOwn();
    await userEvent.tab();

    await act(async () => settleAdd());

    expect(screen.getByText("Added!")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toHaveFocus();
  });
});

describe("QuickAddCollectionButton target size", () => {
  // WCAG 2.2 SC 2.5.8 (I-04 accessibility bundle 5): the 10 px label and its
  // padding made a button about 21 px tall, over the card image's own button.
  it("is a target at least 24 px tall", () => {
    renderWithProviders(<QuickAddCollectionButton card={aScryfallCard()} />, {
      session: SIGNED_IN,
    });

    expect(screen.getByRole("button", { name: "Own Card" })).toHaveClass(
      "min-h-6"
    );
  });
});
