/**
 * Adding a card to the collection from the deck builder once the session has
 * ended (I-06 AC-06-04): "Own" on a search result and "Add to my collection" on
 * a deck row. Trying again cannot work, so the message says to sign in, with a
 * link that comes back to the page.
 *
 * Sociable at the HTTP boundary: the real buttons, collection store, toasts and
 * catalogs. MSW answers 401, as `requireAuth` does.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CardRowMoreMenu } from "@/components/card/CardRowMoreMenu";
import { ToastContainer } from "@/components/ui/Toast";
import { useToastStore } from "@/hooks/useToast";
import { useCollectionStore } from "@/lib/collection/store";
import { useDeckStore } from "@/lib/deck/store";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { QuickAddCollectionButton } from "./QuickAddCollectionButton";

/** The address the page is open at, as Next.js answers it: with the language. */
const address = vi.hoisted(() => ({ path: "/en/builder/deck-1" }));
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  usePathname: () => address.path,
}));

const PLAYER = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};

const server = setupMsw(
  http.post("/api/collection", () =>
    HttpResponse.json({ error: "Unauthorized" }, { status: 401 })
  )
);

function openIn(locale: TestLocale, control: ReactElement) {
  address.path = `/${locale}/builder/deck-1`;
  renderWithProviders(
    <>
      {control}
      <ToastContainer />
    </>,
    { session: PLAYER, locale }
  );
  return userEvent.setup();
}

const SEARCH_RESULT = (
  <QuickAddCollectionButton
    card={aScryfallCard({ id: "sol-ring", name: "Sol Ring" })}
  />
);
const DECK_ROW = (
  <CardRowMoreMenu card={aDeckCard({ id: "ring-row", name: "Sol Ring" })} />
);

/** The message on screen, and the link it holds. */
async function signInLinkOf(message: string, link: string) {
  const text = await screen.findByText(message);
  const toast = text.parentElement;
  if (!toast) throw new Error("The message is in no toast");
  return within(toast).getByRole("link", { name: link });
}

beforeEach(() => {
  useToastStore.setState({ toasts: [] });
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
  const deck = aDeck({ id: "deck-1" });
  useDeckStore.setState({ decks: { [deck.id]: deck }, activeDeckId: deck.id });
});

describe("adding to the collection once the session has ended", () => {
  it("says to sign in after Own on a search result, and comes back to the page", async () => {
    const user = openIn("en", SEARCH_RESULT);

    await user.click(screen.getByRole("button", { name: "Own Sol Ring" }));

    expect(
      await signInLinkOf(
        "The change to Sol Ring was not saved: your session has ended. Sign in again.",
        "Sign in"
      )
    ).toHaveAttribute("href", "/auth/signin?callbackUrl=%2Fbuilder%2Fdeck-1");
  });

  it("speaks French, and comes back to the French page", async () => {
    const user = openIn("fr", SEARCH_RESULT);

    await user.click(screen.getByRole("button", { name: "J’ai Sol Ring" }));

    expect(
      await signInLinkOf(
        "Le changement sur Sol Ring n’a pas été enregistré : votre session a expiré. Reconnectez-vous.",
        "Se connecter"
      )
    ).toHaveAttribute(
      "href",
      "/fr/auth/signin?callbackUrl=%2Ffr%2Fbuilder%2Fdeck-1"
    );
  });

  it("says to sign in after Add to my collection on a deck row, with no retry", async () => {
    const user = openIn("en", DECK_ROW);
    await user.click(
      screen.getByRole("button", { name: "More actions for Sol Ring" })
    );

    await user.click(
      await screen.findByRole("menuitem", { name: "Add to my collection" })
    );

    expect(
      await signInLinkOf(
        "The change to Sol Ring was not saved: your session has ended. Sign in again.",
        "Sign in"
      )
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Retry/ })).toBeNull();
  });

  it("offers no sign-in for an ordinary failure", async () => {
    server.use(
      http.post("/api/collection", () =>
        HttpResponse.json({ error: "Failed" }, { status: 500 })
      )
    );
    const user = openIn("en", SEARCH_RESULT);

    await user.click(screen.getByRole("button", { name: "Own Sol Ring" }));

    expect(
      await screen.findByText(
        "Could not add Sol Ring to your collection. Try again."
      )
    ).toBeVisible();
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
  });
});
