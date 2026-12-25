/**
 * The app providers as a composition root: signing in runs the bootstrap
 * request once, and its collection lands in the collection store so no
 * signed-in page fetches it again (master plan P1-38, audit arch 1.11).
 *
 * Sociable: the real Auth.js `SessionProvider` reads the session from MSW.
 * The one module replaced is `@/i18n/navigation`: next-intl's navigation
 * imports `next/navigation` without an extension, which Vitest cannot load
 * outside a bundler, so every component test uses the shared typed stub
 * (`src/test/i18n-navigation-stub.tsx`). Inlining next-intl in the Vitest
 * config would remove this seam. `next/navigation`'s `usePathname` gets the
 * page address Next's app router would give it, since no router runs in jsdom;
 * the onboarding provider reads it.
 */
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import { Suspense } from "react";
import { http, HttpResponse } from "msw";
import { setupMsw } from "@/test/msw";
import {
  hydrateWithIntl,
  renderToStringWithIntl,
} from "@/test/hydrate-with-intl";
import { holdBackPart, showHeldPart } from "@/test/held-back-html";
import { renderWithIntl } from "@/test/render-with-intl";
import { emptyApiDeck } from "@/test/in-memory-deck-api";
import { preferReducedMotion } from "@/test/reduced-motion";
import { useCollectionStore } from "@/lib/collection/store";
import { useDeckStore } from "@/lib/deck/store";
import { OPEN_DECK_STORAGE_KEY } from "@/lib/deck/open-deck-memory";
import { motion } from "@/components/ui/motion";
import { Providers } from "./providers";

// The reduced-motion test below watches an entry, which `vitest.setup.ts` settles for every other file.
vi.unmock(import("framer-motion"));

// eslint-disable-next-line no-restricted-syntax -- the one seam left; the header says why and what removes it
vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  usePathname: () => "/decks",
}));

const SOL_RING_ID = "scry-sol-ring";

/** What GET /api/auth/session answers for a signed-in player. */
const SIGNED_IN_SESSION = {
  user: { id: "user-1" },
  expires: "2099-01-01T00:00:00.000Z",
};

/** What GET /api/user/init answers for a player who owns two Sol Rings. */
const BOOTSTRAP_PAYLOAD = {
  onboardingDone: true,
  collection: [
    {
      id: "row-1",
      scryfallId: SOL_RING_ID,
      name: "Sol Ring",
      quantity: 2,
      foil: false,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ],
};

const REMEMBERED_DECK_ID = "deck-remembered";

/** Puts in browser storage what an earlier page load remembered. */
function rememberOpenDeck(accountId: string, deckId: string): void {
  localStorage.setItem(
    OPEN_DECK_STORAGE_KEY,
    JSON.stringify({ accountId, deckId })
  );
}

describe("Providers", () => {
  const server = setupMsw(
    http.get("/api/auth/session", () => HttpResponse.json(SIGNED_IN_SESSION)),
    http.get("/api/user/init", () => HttpResponse.json(BOOTSTRAP_PAYLOAD))
  );

  beforeEach(() => {
    useCollectionStore.setState({
      collectionCards: {},
      collectionCardsFoil: {},
    });
  });

  it("fills the collection store from the sign-in bootstrap payload", async () => {
    renderWithIntl(
      <Providers>
        <p>page</p>
      </Providers>
    );

    await waitFor(() => {
      expect(useCollectionStore.getState().getTotalOwned(SOL_RING_ID)).toBe(2);
    });
  });

  describe("the open deck across a full page load (I-37, #1851)", () => {
    beforeEach(() => {
      localStorage.clear();
      useDeckStore.setState({ decks: {}, activeDeckId: null });
    });

    afterEach(() => {
      localStorage.clear();
    });

    it("opens again the deck the signed-in player had open", async () => {
      rememberOpenDeck(SIGNED_IN_SESSION.user.id, REMEMBERED_DECK_ID);
      server.use(
        http.get(`/api/decks/${REMEMBERED_DECK_ID}`, () =>
          HttpResponse.json(emptyApiDeck(REMEMBERED_DECK_ID, "Remembered"))
        )
      );

      renderWithIntl(
        <Providers>
          <p>page</p>
        </Providers>
      );

      await waitFor(() => {
        expect(useDeckStore.getState().activeDeckId).toBe(REMEMBERED_DECK_ID);
      });
    });

    it("forgets the open deck once the session says nobody is signed in", async () => {
      rememberOpenDeck(SIGNED_IN_SESSION.user.id, REMEMBERED_DECK_ID);
      server.use(http.get("/api/auth/session", () => HttpResponse.json({})));

      renderWithIntl(
        <Providers>
          <p>page</p>
        </Providers>
      );

      await waitFor(() => {
        expect(localStorage.getItem(OPEN_DECK_STORAGE_KEY)).toBeNull();
      });
      expect(useDeckStore.getState().activeDeckId).toBeNull();
    });
  });

  /**
   * I-71 slice 7. The browser has the page's HTML but still shows its loading
   * screen: whatever reaches the whole page in that moment (the session, the
   * bootstrap, the animation library) must not make React throw the HTML away.
   */
  it("keeps the page the server sent when the session arrives before it shows", async () => {
    const page = (
      <Providers>
        <Suspense fallback={<p>Loading</p>}>
          <h1>My Decks</h1>
        </Suspense>
      </Providers>
    );
    const { html, held } = holdBackPart(
      renderToStringWithIntl(page),
      "<h1>My Decks</h1>",
      "<p>Loading</p>"
    );
    const { container, mismatches, unmount } = await hydrateWithIntl(
      html,
      page
    );
    onTestFinished(unmount);
    // Long enough for the session and the library: both answer from memory.
    await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
    expect(screen.getByText("Loading")).toBeInTheDocument();

    await act(async () => showHeldPart(container, held));

    expect(screen.getByRole("heading", { name: "My Decks" })).toBe(held);
    expect(mismatches).toEqual([]);
    await waitFor(() => {
      expect(useCollectionStore.getState().getTotalOwned(SOL_RING_ID)).toBe(2);
    });
    expect(screen.getByRole("heading", { name: "My Decks" })).toBe(held);
  });

  /**
   * I-24 bundle 6 (WCAG 2.3.3): framer-motion ignores the device's setting
   * unless it is told to follow it. The one long slide stands in for every
   * panel, dialog and toast of the app.
   */
  it("moves things at once for a player whose device asks for less motion", async () => {
    preferReducedMotion();
    let panels = 0;
    const pageWithANewPanel = () => (
      <Providers>
        <motion.div
          key={(panels += 1)}
          initial={{ opacity: 0, x: 48 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 60 }}
        >
          panel
        </motion.div>
      </Providers>
    );
    const { rerender } = renderWithIntl(pageWithANewPanel());
    const panel = () => screen.getByText("panel");

    // An entry plays only once the animation library has arrived: until one fades in.
    await waitFor(() => {
      rerender(pageWithANewPanel());
      expect(Number(panel().style.opacity)).toBeLessThan(1);
    });

    await waitFor(() => {
      expect(panel().style.transform).toBe("none");
    });
    expect(Number(panel().style.opacity)).toBeLessThan(1);
  });
});
