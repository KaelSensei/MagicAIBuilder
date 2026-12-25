/**
 * I-06, AC-06-04 and AC-06-101: "Mark all owned" says how many cards the
 * server did not save, once for the whole run, and pressing it again sends
 * only those. They used to be skipped without a word. Once the session has
 * ended, it says to sign in instead.
 *
 * Sociable at the HTTP boundary: the real panel, collection store and
 * catalogs. MSW serves the collection route; a request no handler serves fails
 * the test.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { Session } from "next-auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastContainer } from "@/components/ui/Toast";
import { useToastStore } from "@/hooks/useToast";
import { useCollectionStore } from "@/lib/collection/store";
import type { AddToCollectionInput } from "@/lib/collection/types";
import { aDeckCard } from "@/test/builders/card";
import { aCollectionCard } from "@/test/builders/collection";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { CollectionStatsPanel } from "./CollectionStatsPanel";

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  usePathname: () => "/en/builder/deck-1",
}));

const PLAYER: Session = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};

/** Four missing copies: a Mind Stone, two Lightning Bolts and an Opt. */
const DECK = aDeck({
  cards: [
    aDeckCard({ id: "row-1", scryfallId: "mind-stone", name: "Mind Stone" }),
    aDeckCard({
      id: "row-2",
      scryfallId: "bolt",
      name: "Lightning Bolt",
      quantity: 2,
    }),
    aDeckCard({ id: "row-3", scryfallId: "opt", name: "Opt" }),
  ],
});

/** The printings `POST /api/collection` was asked to add, in order. */
const askedFor: string[] = [];
/** The printings the server refuses. */
const refusedPrintings = new Set<string>();
/** How many adds the server answers before the session has ended. */
const session = { endsAfter: Number.POSITIVE_INFINITY };

setupMsw(
  http.post<never, AddToCollectionInput>(
    "/api/collection",
    async ({ request }) => {
      const { scryfallId, name, quantity } = await request.json();
      askedFor.push(scryfallId);
      if (askedFor.length > session.endsAfter) {
        return HttpResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return refusedPrintings.has(scryfallId)
        ? HttpResponse.json({ error: "Failed" }, { status: 500 })
        : HttpResponse.json(
            aCollectionCard({ id: scryfallId, scryfallId, name, quantity }),
            { status: 201 }
          );
    }
  )
);

beforeEach(() => {
  // jsdom does not implement scrollTo; framer-motion calls it while measuring the panel's entry.
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  askedFor.length = 0;
  refusedPrintings.clear();
  session.endsAfter = Number.POSITIVE_INFINITY;
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
  useToastStore.setState({ toasts: [] });
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Opens the panel and presses its "Mark all owned". */
async function markAllOwned(locale: TestLocale, label: string) {
  const user = userEvent.setup();
  renderWithProviders(
    <>
      <CollectionStatsPanel deck={DECK} />
      <ToastContainer />
    </>,
    { session: PLAYER, locale }
  );
  await user.click(screen.getByRole("button", { name: /0\/4$/ }));
  await user.click(await screen.findByRole("button", { name: label }));
  return user;
}

/** The messages of the toasts raised, in order. */
function toastMessages(): readonly unknown[] {
  return useToastStore.getState().toasts.map((toast) => toast.message);
}

describe("Mark all owned, when the server refuses some cards", () => {
  it("says how many copies were not added, and sends only those again", async () => {
    refusedPrintings.add("bolt").add("opt");
    const user = await markAllOwned("en", "Mark all owned");

    await waitFor(() =>
      expect(toastMessages()).toEqual([
        "3 cards were not added to your collection. Use “Mark all owned” again to retry.",
      ])
    );
    expect(askedFor).toEqual(["mind-stone", "bolt", "opt"]);

    refusedPrintings.clear();
    await user.click(screen.getByRole("button", { name: "Mark all owned" }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /4\/4$/ })).toBeInTheDocument()
    );
    expect(askedFor.slice(3)).toEqual(["bolt", "opt"]);
    expect(toastMessages()).toHaveLength(1);
  });

  it("says it in the player's language, for a single card too", async () => {
    refusedPrintings.add("opt");
    await markAllOwned("fr", "Tout marquer comme possédé");

    await waitFor(() =>
      expect(toastMessages()).toEqual([
        "1 carte n’a pas été ajoutée à votre collection. Réessayez avec « Tout marquer comme possédé ».",
      ])
    );
  });
});

describe("Mark all owned, once the session has ended", () => {
  it("says to sign in, counts the copies not added, and stops asking", async () => {
    session.endsAfter = 1;
    await markAllOwned("en", "Mark all owned");

    expect(
      await screen.findByText(
        "3 cards were not added to your collection: your session has ended. Sign in again."
      )
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/auth/signin?callbackUrl=%2Fbuilder%2Fdeck-1"
    );
    expect(askedFor).toEqual(["mind-stone", "bolt"]);
  });

  it("sends the missing cards again once the player has signed in", async () => {
    session.endsAfter = 0;
    const user = await markAllOwned("en", "Mark all owned");
    await screen.findByRole("link", { name: "Sign in" });
    session.endsAfter = Number.POSITIVE_INFINITY;

    await user.click(screen.getByRole("button", { name: "Mark all owned" }));

    expect(
      await screen.findByRole("button", { name: /4\/4$/ })
    ).toBeInTheDocument();
  });

  it("speaks French", async () => {
    session.endsAfter = 2;
    await markAllOwned("fr", "Tout marquer comme possédé");

    expect(
      await screen.findByText(
        "1 carte n’a pas été ajoutée à votre collection : votre session a expiré. Reconnectez-vous."
      )
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Se connecter" })).toBeVisible();
  });
});
