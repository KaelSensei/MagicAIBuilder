/**
 * I-06, AC-06-04 and AC-06-101: the add dialog says when the card was not
 * saved and keeps what the player chose, so pressing the button again retries
 * the same add. It also tells a card search that failed from one that found
 * nothing: both used to show an empty dialog.
 *
 * Sociable at the HTTP boundary: the real dialog, collection store, Scryfall
 * client and catalogs. MSW serves the routes; a request no handler serves
 * fails the test.
 */
import { act, configure, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { useToastStore } from "@/hooks/useToast";
import { useCollectionStore } from "@/lib/collection/store";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aCollectionCard } from "@/test/builders/collection";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { AddToCollectionDialog } from "./AddToCollectionDialog";

// A search waits 400 ms for a pause in the typing, most of the default second
// once the machine is busy.
configure({ asyncUtilTimeout: 3_000 });

const BOLT = aScryfallCard({ id: "bolt", name: "Lightning Bolt" });
const OPT = aScryfallCard({ id: "opt", name: "Opt" });

const refused = () => HttpResponse.json({ error: "Failed" }, { status: 500 });

/** A search answer from the shared cache. */
function hits(...cards: readonly ScryfallCard[]) {
  return HttpResponse.json({
    hit: true,
    data: {
      object: "list",
      total_cards: cards.length,
      has_more: false,
      data: cards,
    },
  });
}

/** The bodies `POST /api/collection` received, in order. */
const addBodies: unknown[] = [];

/** The save the server makes of any add, after `addBodies` has recorded it. */
const saveBolt = http.post("/api/collection", async ({ request }) => {
  addBodies.push(await request.json());
  return HttpResponse.json(
    aCollectionCard({ scryfallId: "bolt", name: "Lightning Bolt" }),
    { status: 201 }
  );
});

/** Refuses the next add only. A new handler each call: MSW marks one as used for good. */
const refuseOnce = () =>
  http.post(
    "/api/collection",
    async ({ request }) => {
      addBodies.push(await request.json());
      return refused();
    },
    { once: true }
  );

const server = setupMsw(
  http.get("/api/cache/search", () => hits(BOLT)),
  saveBolt
);

beforeEach(() => {
  addBodies.length = 0;
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
  useToastStore.setState({ toasts: [] });
});

const TEXT = {
  en: {
    trigger: "Add Card",
    search: "Search for a card…",
    submit: "Add to Collection",
  },
  fr: {
    trigger: "Ajouter une carte",
    search: "Rechercher une carte…",
    submit: "Ajouter à la collection",
  },
} as const;

/** Lets real time pass, with React's updates flushed. */
async function pause(ms: number): Promise<void> {
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));
}

/** Opens the dialog and types a card name into its search. */
async function searchFor(text: string, locale: TestLocale = "en") {
  const user = userEvent.setup();
  renderWithIntl(<AddToCollectionDialog />, { locale });
  await user.click(screen.getByRole("button", { name: TEXT[locale].trigger }));
  await user.type(
    screen.getByRole("textbox", { name: TEXT[locale].search }),
    text
  );
  return user;
}

/** Picks Lightning Bolt, two foil copies, lightly played, ready to submit. */
async function chooseTwoFoilBolts(locale: TestLocale = "en") {
  const user = await searchFor("bolt", locale);
  await user.click(
    await screen.findByRole("button", { name: /Lightning Bolt/ })
  );
  await user.click(screen.getByRole("button", { name: "+" }));
  await user.click(screen.getByRole("button", { name: "LP" }));
  await user.click(screen.getByRole("button", { name: "Non-Foil" }));
  return user;
}

const submit = () => screen.getByRole("button", { name: "Add to Collection" });

describe("an add the server did not save", () => {
  it("says so, keeps the choices, and sends the same add again on retry", async () => {
    server.use(refuseOnce());
    const user = await chooseTwoFoilBolts();

    await user.click(submit());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not add Lightning Bolt to your collection. Try again."
    );
    expect(
      screen.queryByRole("button", { name: "Added!" })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("Lightning Bolt");

    await user.click(submit());

    expect(
      await screen.findByRole("button", { name: "Added!" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(addBodies).toHaveLength(2);
    expect(addBodies[1]).toEqual(addBodies[0]);
    expect(addBodies[1]).toMatchObject({
      scryfallId: "bolt",
      quantity: 2,
      foil: true,
      condition: "LP",
    });
  });

  it("drops the message once the player picks another card", async () => {
    server.use(refuseOnce());
    const user = await chooseTwoFoilBolts();
    await user.click(submit());
    await screen.findByRole("alert");
    server.use(http.get("/api/cache/search", () => hits(OPT)));

    await user.clear(screen.getByRole("textbox"));
    await user.type(screen.getByRole("textbox"), "opt");
    await user.click(await screen.findByRole("button", { name: /^Opt/ }));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says so in a toast when the player has closed the dialog, and opens clean", async () => {
    const answer = Promise.withResolvers<Response>();
    server.use(http.post("/api/collection", () => answer.promise));
    const user = await chooseTwoFoilBolts();
    await user.click(submit());
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    answer.resolve(refused());

    await waitFor(() =>
      expect(useToastStore.getState().toasts).toEqual([
        expect.objectContaining({
          type: "error",
          message:
            "Could not add Lightning Bolt to your collection. Try again.",
        }),
      ])
    );
    await user.click(screen.getByRole("button", { name: "Add Card" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("an add the server saved", () => {
  it("says so in the player's language", async () => {
    const answer = Promise.withResolvers<Response>();
    server.use(http.post("/api/collection", () => answer.promise));
    const user = await searchFor("bolt", "fr");
    await user.click(
      await screen.findByRole("button", { name: /Lightning Bolt/ })
    );

    await user.click(screen.getByRole("button", { name: TEXT.fr.submit }));
    expect(
      screen.getByRole("button", { name: "Ajout en cours…" })
    ).toBeDisabled();

    answer.resolve(HttpResponse.json(aCollectionCard({ scryfallId: "bolt" })));
    expect(
      await screen.findByRole("button", { name: "Ajouté !" })
    ).toBeInTheDocument();
  });

  it("leaves a dialog closed meanwhile ready for the next card", async () => {
    const answer = Promise.withResolvers<Response>();
    server.use(http.post("/api/collection", () => answer.promise));
    const user = await chooseTwoFoilBolts();
    await user.click(submit());
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    answer.resolve(HttpResponse.json(aCollectionCard({ scryfallId: "bolt" })));
    await waitFor(() =>
      expect(useCollectionStore.getState().isSyncing).toBe(false)
    );
    // The store has answered; let the dialog read the outcome.
    await act(async () => {});
    await user.click(screen.getByRole("button", { name: "Add Card" }));

    expect(submit()).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Added!" })
    ).not.toBeInTheDocument();
  });

  it("leaves a card chosen after a close alone", async () => {
    const user = await chooseTwoFoilBolts();
    await user.click(submit());
    await screen.findByRole("button", { name: "Added!" });
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Add Card" }));
    await user.type(screen.getByRole("textbox"), "bolt");
    await user.click(
      await screen.findByRole("button", { name: /Lightning Bolt/ })
    );
    // Past the 1.2 s the first add shows "Added!" for.
    await pause(1_300);

    expect(screen.getByRole("textbox")).toHaveValue("Lightning Bolt");
  });

  it("empties the form for the next card", async () => {
    const user = await chooseTwoFoilBolts();
    await user.click(submit());
    await screen.findByRole("button", { name: "Added!" });

    await waitFor(() => expect(submit()).toBeDisabled(), { timeout: 2_000 });
    expect(screen.getByRole("textbox")).toHaveValue("");
  });
});

describe("the dialog's card search", () => {
  const SCRYFALL_SEARCH = "https://api.scryfall.com/cards/search";

  it("says it failed, and searches again on request", async () => {
    server.use(
      http.get("/api/cache/search", refused, { once: true }),
      http.get(SCRYFALL_SEARCH, refused)
    );
    const user = await searchFor("bolt");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The card search failed."
    );
    expect(
      screen.queryByText("No card matches this search.")
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Search again" }));

    expect(
      await screen.findByRole("button", { name: /Lightning Bolt/ })
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says that no card matches when it found none", async () => {
    server.use(http.get("/api/cache/search", () => hits()));

    await searchFor("zzzz");

    expect(
      await screen.findByText("No card matches this search.")
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("lists the first ten cards", async () => {
    const twelve = Array.from({ length: 12 }, (_, index) =>
      aScryfallCard({ id: `bolt-${index}`, name: `Bolt ${index}` })
    );
    server.use(http.get("/api/cache/search", () => hits(...twelve)));

    await searchFor("bolt");

    await screen.findByRole("button", { name: /^Bolt 0/ });
    expect(screen.getAllByRole("button", { name: /^Bolt \d/ })).toHaveLength(
      10
    );
  });

  it("waits for two letters", async () => {
    const searches: string[] = [];
    server.use(
      http.get("/api/cache/search", ({ request }) => {
        searches.push(request.url);
        return hits(BOLT);
      })
    );

    await searchFor("b");
    await pause(500);

    expect(searches).toEqual([]);
  });

  it.each([
    ["found another card", () => hits(OPT)],
    ["failed", refused],
  ] as const)(
    "ignores a search the player has typed over, when it %s",
    async (_, lateAnswer) => {
      const slowAnswer = Promise.withResolvers<Response>();
      server.use(
        http.get("/api/cache/search", () => slowAnswer.promise, { once: true }),
        http.get(SCRYFALL_SEARCH, refused)
      );
      const user = await searchFor("opt");
      await waitFor(() =>
        expect(document.querySelector(".animate-spin")).toBeInTheDocument()
      );
      await user.clear(screen.getByRole("textbox"));
      await user.type(screen.getByRole("textbox"), "bolt");
      await screen.findByRole("button", { name: /Lightning Bolt/ });

      slowAnswer.resolve(lateAnswer());
      await pause(100);

      expect(
        screen.getByRole("button", { name: /Lightning Bolt/ })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /^Opt/ })
      ).not.toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    }
  );
});
