/**
 * I-06 AC-06-04: the collection page tells an ended session from a failure.
 * "Try again" cannot work once the session is over, so the page offers to sign
 * in and brings the player back to it.
 *
 * Sociable at the HTTP boundary: the real page, dialogs, collection store,
 * toasts and catalogs. MSW answers 401, as `requireAuth` does.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastContainer } from "@/components/ui/Toast";
import { useToastStore } from "@/hooks/useToast";
import { useCollectionStore } from "@/lib/collection/store";
import { aCollectionCard } from "@/test/builders/collection";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { noPanelDismissed } from "@/test/no-panel-dismissed";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { CollectionPageClient } from "./CollectionPageClient";

/** The address the page is open at, as Next.js answers it: with the language. */
const address = vi.hoisted(() => ({ path: "/en/collection" }));
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  usePathname: () => address.path,
}));

const PLAYER = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};
const BEARS = aCollectionCard({
  id: "owned-bears",
  scryfallId: "bears",
  name: "Grizzly Bears",
  quantity: 2,
});

const sessionEnded = () =>
  HttpResponse.json({ error: "Unauthorized" }, { status: 401 });
const failed = () => HttpResponse.json({ error: "Failed" }, { status: 500 });

const server = setupMsw(
  noPanelDismissed,
  http.get("/api/collection", () => HttpResponse.json([BEARS]))
);

function openPage(locale: TestLocale = "en") {
  address.path = `/${locale}/collection`;
  renderWithProviders(
    <>
      <CollectionPageClient />
      <ToastContainer />
    </>,
    { session: PLAYER, locale }
  );
  return userEvent.setup();
}

const NOTICE =
  "Your session has ended. Sign in again to see and change your collection.";
const NOT_SAVED =
  "The change to Grizzly Bears was not saved: your session has ended. Sign in again.";

beforeEach(() => {
  localStorage.clear();
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
  useToastStore.setState({ toasts: [] });
});

describe("the collection page once the session has ended", () => {
  it("offers to sign in, and not to try again, when the collection cannot be read", async () => {
    server.use(http.get("/api/collection", sessionEnded));
    openPage();

    const notice = await screen.findByRole("alert");

    expect(notice).toHaveTextContent(NOTICE);
    expect(
      within(notice).getByRole("link", { name: "Sign in" })
    ).toHaveAttribute(
      "href",
      expect.stringMatching(/\/auth\/signin\?callbackUrl=.*%2Fcollection$/)
    );
    expect(
      screen.queryByRole("button", { name: "Try again" })
    ).not.toBeInTheDocument();
  });

  it.each([
    ["Remove Grizzly Bears from collection"],
    ["Increase Grizzly Bears quantity"],
  ])("says so after %s, and keeps the card", async (control) => {
    server.use(
      http.delete("/api/collection/:id", sessionEnded),
      http.patch("/api/collection/:id", sessionEnded)
    );
    const user = openPage();

    await user.click(await screen.findByRole("button", { name: control }));

    expect(await screen.findByText(NOT_SAVED)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toBeVisible();
    expect(
      screen.getByRole("spinbutton", {
        name: "Quantity owned for Grizzly Bears",
      })
    ).toHaveValue(2);
  });

  it("says so in the add dialog, which keeps the chosen card", async () => {
    server.use(
      http.post("/api/collection", sessionEnded),
      // The shared cache answers a miss, and Scryfall the search.
      http.get("/api/cache/search", () => HttpResponse.json({ data: null })),
      http.get("https://api.scryfall.com/cards/search", () =>
        HttpResponse.json({
          object: "list",
          total_cards: 1,
          has_more: false,
          data: [aScryfallCard({ id: "opt", name: "Opt" })],
        })
      )
    );
    const user = openPage();
    await user.click(await screen.findByRole("button", { name: "Add Card" }));
    const dialog = within(screen.getByRole("dialog"));
    await user.type(dialog.getByRole("textbox"), "Opt");
    await user.click(await dialog.findByRole("button", { name: /^Opt/ }));

    await user.click(dialog.getByRole("button", { name: "Add to Collection" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "The change to Opt was not saved: your session has ended. Sign in again."
    );
  });

  it("goes back to Try again when a later request fails for another reason", async () => {
    server.use(
      http.delete("/api/collection/:id", sessionEnded, { once: true }),
      http.delete("/api/collection/:id", failed)
    );
    const user = openPage();
    const remove = await screen.findByRole("button", {
      name: "Remove Grizzly Bears from collection",
    });
    await user.click(remove);
    await screen.findByText(NOT_SAVED);

    await user.click(remove);

    expect(
      await screen.findByText(
        "Could not remove Grizzly Bears from your collection. Try again."
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
  });

  it("stops saying so once a change is saved again", async () => {
    server.use(
      http.patch("/api/collection/:id", sessionEnded, { once: true }),
      http.patch("/api/collection/:id", () =>
        HttpResponse.json({ merged: false, card: { ...BEARS, quantity: 3 } })
      )
    );
    const user = openPage();
    const increase = await screen.findByRole("button", {
      name: "Increase Grizzly Bears quantity",
    });
    await user.click(increase);
    await screen.findByText(NOTICE);

    // Signed in again in another tab.
    await user.click(increase);

    await waitFor(() =>
      expect(screen.queryByText(NOTICE)).not.toBeInTheDocument()
    );
  });

  it("says it in French", async () => {
    server.use(http.get("/api/collection", sessionEnded));
    openPage("fr");

    const notice = await screen.findByRole("alert");
    expect(notice).toHaveTextContent(
      "Votre session a expiré. Reconnectez-vous pour voir et modifier votre collection."
    );
    expect(
      within(notice).getByRole("link", { name: "Se connecter" })
    ).toHaveAttribute(
      "href",
      expect.stringMatching(/callbackUrl=%2Ffr%2Fcollection$/)
    );
  });
});
