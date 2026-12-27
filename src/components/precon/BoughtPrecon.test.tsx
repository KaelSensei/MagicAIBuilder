/**
 * "I bought this precon" on a precon's page (I-17): one press adds the box to
 * the collection, one press takes exactly that back.
 *
 * Sociable: the hook, the browser's requests, the collection store and the
 * route's own handler are real; the in-memory import store stands for
 * PostgreSQL, behind MSW.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { Session } from "next-auth";
import { beforeEach, describe, expect, it } from "vitest";
import { preconBoxHandler } from "@/app/api/collection/precon/handle-precon-box";
import { aNewCard } from "@/lib/collection/import/testing/import-store-contract";
import {
  inMemoryImportStore,
  type InMemoryImportStore,
} from "@/lib/collection/import/testing/in-memory-import-store";
import { useCollectionStore } from "@/lib/collection/store";
import { summaryOf } from "@/lib/precon/catalogue";
import { KEEN_ENGINEERING } from "@/lib/precon/foundations-commander/keen-engineering";
import { FOUNDATIONS_COMMANDER_PRECONS } from "@/lib/precon/foundations-commander/lists";
import { AppRouter } from "@/test/app-router";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { sampleCards } from "@/test/sample-cards";
import { BoughtPrecon } from "./BoughtPrecon";

const ME = "user-1";
const PLAYER: Session = {
  user: { id: ME, name: "Ada" },
  expires: "2099-01-01T00:00:00.000Z",
};
const BROODSTAR = "77c699c3-c534-4ffa-bcaf-63c221e49243";
const PRECON = FOUNDATIONS_COMMANDER_PRECONS.find(
  ({ id }) => id === KEEN_ENGINEERING.id
);

let collections: InMemoryImportStore;
/** The requests the route received. */
let sent: unknown[];

/** The route's answer, from its own handler. */
async function answerBox(request: Request): Promise<Response> {
  sent.push(await request.clone().json());
  return preconBoxHandler({
    requireAuth: async () => ({ session: { user: { id: ME } } }),
    store: collections.store,
    catalogue: FOUNDATIONS_COMMANDER_PRECONS,
    cards: {
      read: async (ids) => ({
        kind: "read",
        cards: sampleCards(KEEN_ENGINEERING).filter(({ id }) =>
          ids.includes(id)
        ),
      }),
    },
    admit: async () => ({ allowed: true }),
  })(request);
}

const storedRows = () =>
  collections.rowsOf(ME).map((row) => ({
    ...row,
    id: `${row.scryfallId}-${row.foil}`,
    createdAt: "2026-12-26T00:00:00.000Z",
    acquiredAt: null,
  }));

const server = setupMsw(
  http.get("*/api/collection", () => HttpResponse.json(storedRows())),
  http.post("*/api/collection/precon", ({ request }) => answerBox(request))
);

beforeEach(() => {
  collections = inMemoryImportStore();
  sent = [];
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
});

function renderAction(
  session: Session | null = PLAYER,
  locale: TestLocale = "en"
) {
  if (PRECON === undefined) throw new Error("fixture");
  renderWithProviders(
    <AppRouter path={`/${locale}/precons/${PRECON.id}`}>
      <BoughtPrecon summary={summaryOf(PRECON)} list={PRECON.cards} />
    </AppRouter>,
    { session, locale }
  );
}

const copies = () =>
  collections.rowsOf(ME).reduce((sum, { quantity }) => sum + quantity, 0);
const button = (name: string) => screen.findByRole("button", { name });
const press = async (name: string) => userEvent.click(await button(name));
const said = (text: string | RegExp) =>
  waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(text));

const BUY = "I bought this precon";
const UNDO = "Undo this add";
const ADDED = "100 cards added to your collection.";

describe("I bought this precon", () => {
  it("adds the box, says so, and shows it as owned without a reload", async () => {
    renderAction();

    await press(BUY);

    await said(ADDED);
    expect(copies()).toBe(100);
    expect(useCollectionStore.getState().getTotalOwned(BROODSTAR)).toBe(1);
    expect(sent).toEqual([
      { action: "add", precon: KEEN_ENGINEERING.id, version: 1, before: [] },
    ]);
  });

  it("says before the press that every card is added as non-foil", async () => {
    renderAction();

    expect(await button(BUY)).toHaveAccessibleDescription(
      "Adds its 100 cards to your collection, in the box's printings and as non-foil: the list does not say which cards are foil."
    );
  });

  it("adds the box once on a double press", async () => {
    renderAction();

    await userEvent.dblClick(await button(BUY));

    await said(ADDED);
    expect(copies()).toBe(100);
    expect(sent).toHaveLength(1);
  });

  it("undoes the add: the cards owned before stay, and the focus returns to the action", async () => {
    const held = aNewCard({ scryfallId: BROODSTAR, quantity: 3 });
    await collections.seedCard(ME, held);
    renderAction();
    await press(BUY);
    await said(ADDED);

    await press(UNDO);

    await said("100 cards taken back out of your collection.");
    expect(collections.rowsOf(ME)).toEqual([held]);
    expect(useCollectionStore.getState().getTotalOwned(BROODSTAR)).toBe(3);
    expect(screen.queryByRole("button", { name: UNDO })).toBeNull();
    expect(await button(BUY)).toHaveFocus();
  });

  it("undoes against the collection as it is now, and counts what it took", async () => {
    renderAction();
    await press(BUY);
    await said(ADDED);
    // In another tab, the player added two Broodstars, and gave the commander away.
    await collections.setCountElsewhere(ME, {
      scryfallId: BROODSTAR,
      foil: false,
      quantity: 3,
    });
    await collections.store.atomically(ME, (rows) =>
      rows.remove([{ scryfallId: KEEN_ENGINEERING.commander[0], foil: false }])
    );

    await press(UNDO);

    await said("99 cards taken back out of your collection.");
    expect(collections.rowsOf(ME)).toMatchObject([
      { scryfallId: BROODSTAR, quantity: 2 },
    ]);
  });

  it("asks before a second box, and adds it on purpose", async () => {
    renderAction();
    await press(BUY);
    await said(ADDED);

    await press(BUY);
    const question = await screen.findByRole("group", {
      name: "Add a second box?",
    });
    expect(question).toHaveTextContent(
      "Your collection already holds the 100 cards of Keen Engineering, in these printings."
    );
    expect(copies()).toBe(100);
    await userEvent.click(
      within(question).getByRole("button", { name: "Add another box" })
    );

    await waitFor(() => expect(copies()).toBe(200));
    await said(ADDED);
    await press(UNDO);
    await waitFor(() => expect(copies()).toBe(100));
  });

  it("changes nothing when the second box is refused, and keeps the undo of the first", async () => {
    renderAction();
    await press(BUY);
    await said(ADDED);
    await press(BUY);

    await userEvent.click(await button("Cancel"));

    expect(copies()).toBe(100);
    expect(await button(UNDO)).toBeVisible();
  });

  it("says the box is added when the answer was lost after the write", async () => {
    server.use(
      http.post("*/api/collection/precon", async ({ request }) => {
        await answerBox(request);
        return HttpResponse.error();
      })
    );
    renderAction();

    await press(BUY);

    await said(ADDED);
    expect(copies()).toBe(100);
    expect(await button(UNDO)).toBeVisible();
  });

  it("says nothing was added when the write failed, and offers no undo", async () => {
    server.use(
      http.post("*/api/collection/precon", () =>
        HttpResponse.json({ error: "x" }, { status: 500 })
      )
    );
    renderAction();

    await press(BUY);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The box was not added. Nothing changed. Try again in a moment."
    );
    expect(screen.queryByRole("button", { name: UNDO })).toBeNull();
  });

  it("says it does not know when neither the answer nor the collection came back", async () => {
    server.use(
      http.post("*/api/collection/precon", async ({ request }) => {
        await answerBox(request);
        server.use(http.get("*/api/collection", () => HttpResponse.error()));
        return HttpResponse.error();
      })
    );
    renderAction();

    await press(BUY);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not check whether your collection changed. Look at it before you try again."
    );
  });

  it("keeps the undo when taking back failed", async () => {
    renderAction();
    await press(BUY);
    await said(ADDED);
    server.use(
      http.post("*/api/collection/precon", () =>
        HttpResponse.json({ error: "x" }, { status: 500 })
      )
    );

    await press(UNDO);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The box was not taken back. Nothing changed. Try again in a moment."
    );
    expect(copies()).toBe(100);
    expect(await button(UNDO)).toBeVisible();
  });

  it("leads a guest to sign in and back to this page, and sends nothing", async () => {
    renderAction(null);

    const link = await screen.findByRole("link", {
      name: "Sign in to add this precon",
    });

    expect(link).toHaveAttribute(
      "href",
      expect.stringContaining(
        `/auth/signin?${new URLSearchParams({ callbackUrl: "/precons/fdc-keen-engineering" })}`
      )
    );
    expect(link).toHaveAccessibleDescription(
      "Did you buy this precon? A collection needs an account. You come back to this page once signed in."
    );
    expect(screen.queryByRole("button", { name: BUY })).toBeNull();
  });

  it("offers to sign in again when the session has ended", async () => {
    server.use(
      http.get("*/api/collection", () =>
        HttpResponse.json({ error: "Unauthorized" }, { status: 401 })
      )
    );
    renderAction();

    await press(BUY);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your session has ended. Nothing changed."
    );
    expect(screen.getByRole("link", { name: "Sign in" })).toBeVisible();
  });

  it("speaks French", async () => {
    renderAction(PLAYER, "fr");

    await press("J’ai acheté ce precon");

    await said("100 cartes ajoutées à votre collection.");
    expect(await button("Annuler cet ajout")).toBeVisible();
  });
});
