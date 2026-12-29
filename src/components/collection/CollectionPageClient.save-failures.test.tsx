/**
 * I-06, AC-06-04 and AC-06-101: the collection page says which change was not
 * saved, and shows the last saved state with the control still there to try
 * again. A refused removal, quantity or printing used to change nothing on
 * screen, or to jump back, without a word.
 *
 * Sociable at the HTTP boundary: the real page, printing selector, collection
 * store, Scryfall client, toasts and catalogs. MSW serves the routes; a
 * request no handler serves fails the test.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { ToastContainer } from "@/components/ui/Toast";
import { useToastStore } from "@/hooks/useToast";
import { useCollectionStore } from "@/lib/collection/store";
import { aCollectionCard } from "@/test/builders/collection";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { noPanelDismissed } from "@/test/no-panel-dismissed";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { CollectionPageClient } from "./CollectionPageClient";

const PLAYER = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};

const OWNED_BEARS = aCollectionCard({
  id: "owned-bears",
  scryfallId: "bears-alpha",
  name: "Grizzly Bears",
  quantity: 2,
});

const ALPHA = aScryfallCard({
  id: "bears-alpha",
  name: "Grizzly Bears",
  set_name: "Alpha",
});
const BETA = aScryfallCard({ ...ALPHA, id: "bears-beta", set_name: "Beta" });

const refused = () => HttpResponse.json({ error: "Failed" }, { status: 500 });

const server = setupMsw(
  noPanelDismissed,
  http.get("/api/collection", () => HttpResponse.json([OWNED_BEARS])),
  http.get("/api/cache/cards", () => HttpResponse.json({ data: ALPHA })),
  http.get("https://api.scryfall.com/cards/search", () =>
    HttpResponse.json({
      object: "list",
      total_cards: 2,
      has_more: false,
      data: [ALPHA, BETA],
    })
  )
);

beforeEach(() => {
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
  useToastStore.setState({ toasts: [] });
});

/** The page with the player's two Grizzly Bears listed, and the app's toasts. */
async function openCollection(locale: TestLocale = "en") {
  const user = userEvent.setup();
  renderWithProviders(
    <>
      <CollectionPageClient />
      <ToastContainer />
    </>,
    { session: PLAYER, locale }
  );
  await screen.findByText("Grizzly Bears");
  return user;
}

function quantityShown(): HTMLElement {
  return screen.getByRole("spinbutton", {
    name: "Quantity owned for Grizzly Bears",
  });
}

describe("a change to the collection that was not saved", () => {
  it("says the card was not removed, and keeps its row", async () => {
    server.use(http.delete("/api/collection/:id", refused));
    const user = await openCollection();
    const remove = screen.getByRole("button", {
      name: "Remove Grizzly Bears from collection",
    });

    await user.click(remove);

    expect(
      await screen.findByText(
        "Could not remove Grizzly Bears from your collection. Try again."
      )
    ).toBeInTheDocument();
    expect(remove).toBeInTheDocument();
    expect(quantityShown()).toHaveValue(2);
  });

  it("says the quantity was not saved, and shows the last saved one", async () => {
    server.use(http.patch("/api/collection/:id", refused));
    const user = await openCollection();

    await user.click(
      screen.getByRole("button", { name: "Increase Grizzly Bears quantity" })
    );

    expect(
      await screen.findByText(
        "The new quantity of Grizzly Bears was not saved. Try again."
      )
    ).toBeInTheDocument();
    expect(quantityShown()).toHaveValue(2);
  });

  it("says the printing was not changed once the selector has closed", async () => {
    server.use(http.patch("/api/collection/:id", refused));
    const user = await openCollection();
    await user.click(
      screen.getByRole("button", { name: "Change art for Grizzly Bears" })
    );

    await user.click(
      await screen.findByRole("button", { name: "Grizzly Bears — Beta" })
    );

    expect(
      await screen.findByText(
        "The printing of Grizzly Bears was not changed. Try again."
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(Object.keys(useCollectionStore.getState().collectionCards)).toEqual([
      "bears-alpha",
    ]);
  });

  it("says it in the player's language, and to a screen reader at once", async () => {
    server.use(http.delete("/api/collection/:id", refused));
    const user = await openCollection("fr");

    await user.click(
      screen.getByRole("button", {
        name: "Retirer Grizzly Bears de la collection",
      })
    );

    const message = await screen.findByText(
      "Impossible de retirer Grizzly Bears de votre collection. Réessayez."
    );
    expect(message.closest("[aria-live]")).toHaveAttribute(
      "aria-live",
      "assertive"
    );
  });
});

describe("a change to the collection that was saved", () => {
  it("raises no message", async () => {
    server.use(
      http.patch("/api/collection/:id", () =>
        HttpResponse.json({
          merged: false,
          card: { ...OWNED_BEARS, quantity: 3 },
        })
      ),
      http.delete("/api/collection/:id", () =>
        HttpResponse.json({ deleted: true })
      )
    );
    const user = await openCollection();

    await user.click(
      screen.getByRole("button", { name: "Increase Grizzly Bears quantity" })
    );
    expect(quantityShown()).toHaveValue(3);
    await user.click(
      screen.getByRole("button", {
        name: "Remove Grizzly Bears from collection",
      })
    );

    expect(
      await screen.findByText("Your collection is empty.")
    ).toBeInTheDocument();
    expect(useToastStore.getState().toasts).toEqual([]);
  });

  it("raises no message for a new printing either", async () => {
    server.use(
      http.patch("/api/collection/:id", () =>
        HttpResponse.json({
          merged: false,
          card: { ...OWNED_BEARS, scryfallId: "bears-beta" },
        })
      )
    );
    const user = await openCollection();
    await user.click(
      screen.getByRole("button", { name: "Change art for Grizzly Bears" })
    );

    await user.click(
      await screen.findByRole("button", { name: "Grizzly Bears — Beta" })
    );

    await waitFor(() =>
      expect(
        Object.keys(useCollectionStore.getState().collectionCards)
      ).toEqual(["bears-beta"])
    );
    expect(useCollectionStore.getState().isSyncing).toBe(false);
    expect(useToastStore.getState().toasts).toEqual([]);
  });
});

describe("the printings of an owned card that cannot be loaded", () => {
  it("says so, and Change art opens them once they can", async () => {
    server.use(
      http.get("/api/cache/cards", refused, { once: true }),
      http.get("https://api.scryfall.com/cards/bears-alpha", refused)
    );
    const user = await openCollection();
    const changeArt = screen.getByRole("button", {
      name: "Change art for Grizzly Bears",
    });

    await user.click(changeArt);
    expect(
      await screen.findByText(
        "Could not load the printings of Grizzly Bears. Try again."
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(changeArt);
    const selector = await screen.findByRole("dialog");
    expect(
      await within(selector).findByRole("button", {
        name: "Grizzly Bears — Beta",
      })
    ).toBeInTheDocument();
  });
});
