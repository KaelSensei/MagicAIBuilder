/**
 * Deleting a deck from the `/decks` page, driven as a player would.
 *
 * The real page, deck cards, deck store and deck API client run; MSW serves
 * `GET /api/decks` and `DELETE /api/decks/:id` and records each delete the
 * page sent (`setupMsw`). Only the framework's router is replaced; the
 * signed-in session comes from `renderWithProviders`.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";
import { useToastStore } from "@/hooks/useToast";
import { useDeckStore } from "@/lib/deck/store";
import { logger } from "@/lib/logger";
import { emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";

// next-intl's router builds on these exports; only the router itself is replaced.
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  useRouter: () => ({
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

import DecksPage from "./page";

const GOBLINS = emptyApiDeck("deck-goblins", "Goblins");

const PLAYER = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};

/** The deck ids `DELETE /api/decks/:id` received, in order. */
let deletions: string[] = [];

const server = setupMsw(
  // The footer asks whether release notes are new for the player (I-52).
  http.get("/api/user/whats-new-seen", () =>
    HttpResponse.json({ newVersions: [] })
  ),
  http.get("*/api/decks/rules-changes", () =>
    HttpResponse.json({ announcedOn: "2026-02-09", deckCount: 0 })
  ),
  http.get("/api/decks", () =>
    HttpResponse.json({ decks: [GOBLINS], total: 1, page: 0, limit: 20 })
  ),
  http.get("/api/deck-folders", () => HttpResponse.json({ folders: [] })),
  http.delete("/api/decks/:id", ({ params }) => {
    deletions.push(String(params.id));
    return HttpResponse.json({ success: true });
  })
);

// The store is reset before each test, not after: resetting it while the page
// is still mounted would re-render the page and send requests after the test.
beforeEach(() => {
  deletions = [];
  useToastStore.setState({ toasts: [] });
  useDeckStore.setState({ decks: {}, activeDeckId: null, undoStack: [] });
});

/** The text of every toast on screen, in order. */
function toastTexts(): readonly string[] {
  return useToastStore
    .getState()
    .toasts.map((toast) =>
      typeof toast.message === "string" ? toast.message : toast.message.key
    );
}

/** Answers the next `DELETE /api/decks/:id` with `status` and the route's `error` text. */
function refuseDeletion(status: number, error: string): void {
  server.use(
    http.delete("/api/decks/:id", ({ params }) => {
      deletions.push(String(params.id));
      return HttpResponse.json({ error }, { status });
    })
  );
}

/** Opens the library as the signed-in owner of {@link GOBLINS} and returns its delete button. */
async function openLibrary(locale: TestLocale = "en"): Promise<HTMLElement> {
  renderWithProviders(<DecksPage />, { locale, session: PLAYER });
  const name = locale === "fr" ? "Supprimer Goblins" : "Delete Goblins";
  return screen.findByRole("button", { name });
}

/** Presses the deck's delete button and answers the dialog's question with Delete. */
async function deleteGoblins(
  user: UserEvent,
  remove: HTMLElement,
  locale: TestLocale = "en"
): Promise<HTMLElement> {
  const french = locale === "fr";
  await user.click(remove);
  const dialog = screen.getByRole("dialog", {
    name: french ? "Supprimer Goblins ?" : "Delete Goblins?",
  });
  await user.click(
    within(dialog).getByRole("button", {
      name: french ? "Supprimer" : "Delete",
    })
  );
  return dialog;
}

/*
 * A failed delete was an unhandled rejection: the spinner stopped, the deck
 * stayed, and the player was told nothing (I-01).
 */
describe("a deck delete that fails", () => {
  let logError: MockInstance<typeof logger.error>;

  beforeEach(() => {
    logError = vi.spyOn(logger, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    logError.mockRestore();
  });

  it("says so in French, keeps the deck listed and stops the spinner when the server fails", async () => {
    refuseDeletion(500, "Failed to delete deck");
    const user = userEvent.setup();
    const remove = await openLibrary("fr");

    const dialog = await deleteGoblins(user, remove, "fr");

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Impossible de supprimer le deck. Réessayez."
    );
    expect(dialog).not.toHaveTextContent("HTTP 500");
    await waitFor(() => expect(remove).toBeEnabled());
    expect(remove).toBeInTheDocument();
    expect(useDeckStore.getState().decks[GOBLINS.id]).toBeDefined();
  });

  it("keeps the raw error, with its status, in the log once", async () => {
    refuseDeletion(500, "Failed to delete deck");
    const user = userEvent.setup();

    await deleteGoblins(user, await openLibrary());

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(logError).toHaveBeenCalledOnce();
    expect(logError).toHaveBeenCalledWith(
      "Unexpected error",
      "deleteDeck",
      expect.objectContaining({
        message: "[deleteDeck] HTTP 500: Failed to delete deck",
      })
    );
  });

  it("says so in English, without the browser's text, when the network fails", async () => {
    server.use(http.delete("/api/decks/:id", () => HttpResponse.error()));
    const user = userEvent.setup();
    const remove = await openLibrary();

    const dialog = await deleteGoblins(user, remove);

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Could not delete the deck. Please try again."
    );
    await waitFor(() => expect(remove).toBeEnabled());
    expect(useDeckStore.getState().decks[GOBLINS.id]).toBeDefined();
  });

  it("asks the player to sign in again when the session has ended", async () => {
    refuseDeletion(401, "Unauthorized");
    const user = userEvent.setup();
    const remove = await openLibrary("fr");

    const dialog = await deleteGoblins(user, remove, "fr");

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Votre session a expiré. Reconnectez-vous pour supprimer un deck."
    );
    expect(remove).toBeInTheDocument();
  });

  it("reads as any other failure when the deck belongs to another account", async () => {
    refuseDeletion(403, "Forbidden");
    const user = userEvent.setup();
    const remove = await openLibrary();

    const dialog = await deleteGoblins(user, remove);

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Could not delete the deck. Please try again."
    );
    expect(remove).toBeInTheDocument();
  });

  it("is told once, in the dialog, and works at the second press", async () => {
    server.use(
      http.delete(
        "/api/decks/:id",
        () => HttpResponse.json({ error: "Down" }, { status: 503 }),
        { once: true }
      )
    );
    const user = userEvent.setup();
    const remove = await openLibrary();
    const dialog = await deleteGoblins(user, remove);
    await within(dialog).findByRole("alert");
    expect(toastTexts()).toEqual([]);

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(remove).not.toBeInTheDocument());
    expect(deletions).toEqual([GOBLINS.id]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is forgotten once the player closes the dialog", async () => {
    refuseDeletion(500, "Failed to delete deck");
    const user = userEvent.setup();
    const remove = await openLibrary();
    const dialog = await deleteGoblins(user, remove);
    await within(dialog).findByRole("alert");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(remove).toHaveFocus());

    await user.click(remove);

    expect(
      screen.getByRole("dialog", { name: "Delete Goblins?" })
    ).toHaveTextContent("This cannot be undone.");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("a deck delete that the player confirms", () => {
  it("takes the deck off the list and raises no toast", async () => {
    const user = userEvent.setup();
    const remove = await openLibrary();

    await deleteGoblins(user, remove);

    await waitFor(() => expect(remove).not.toBeInTheDocument());
    expect(deletions).toEqual([GOBLINS.id]);
    expect(useDeckStore.getState().decks[GOBLINS.id]).toBeUndefined();
    expect(toastTexts()).toEqual([]);
    // The deck's buttons left with it: focus stays on the page, at its title.
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "My Decks" })).toHaveFocus()
    );
  });
});

/*
 * A deck deleted from another tab or device answered 404, which read as a
 * failure: the deck stayed listed though it no longer existed (I-01).
 */
describe("a deck already deleted elsewhere", () => {
  it("leaves the list, and the player is told it was already gone", async () => {
    refuseDeletion(404, "Deck not found");
    const user = userEvent.setup();
    const remove = await openLibrary("fr");

    await deleteGoblins(user, remove, "fr");

    await waitFor(() => expect(remove).not.toBeInTheDocument());
    expect(useDeckStore.getState().decks[GOBLINS.id]).toBeUndefined();
    expect(useToastStore.getState().toasts).toEqual([
      expect.objectContaining({
        type: "info",
        message: "Ce deck avait déjà été supprimé.",
      }),
    ]);
  });
});

describe("a deck delete that the player cancels", () => {
  it("sends no request and keeps the deck listed", async () => {
    const user = userEvent.setup();
    const remove = await openLibrary();

    await user.click(remove);
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(deletions).toEqual([]);
    expect(remove).toBeInTheDocument();
    expect(toastTexts()).toEqual([]);
  });
});

/**
 * The library says that the Commander rules changed (I-48 slice 5). It lives here because this is
 * the file that mounts the whole page, its store and its real messages.
 */
it("tells the player above the decks that the Commander rules changed", async () => {
  server.use(
    http.get("*/api/decks/rules-changes", () =>
      HttpResponse.json({ announcedOn: "2026-02-09", deckCount: 1 })
    )
  );
  const deckButton = await openLibrary();

  const notice = await screen.findByRole("region", {
    name: "The Commander rules changed on February 9, 2026",
  });
  expect(
    notice.compareDocumentPosition(deckButton) &
      Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
});
