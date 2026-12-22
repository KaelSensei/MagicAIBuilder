/**
 * I-06, AC-06-04 and AC-06-101: every write of the collection store tells its
 * caller whether the server saved it, and a write that was not saved leaves
 * the last confirmed state in the store.
 *
 * The store used to log a failure and resolve as if nothing had happened, so
 * the search results said "Added!" for a card the server had refused.
 *
 * Sociable at the HTTP boundary: the real store, MSW serving the collection
 * routes (ADR 0005, rule 4). A request no handler serves fails the test.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { aCollectionCard } from "@/test/builders/collection";
import { setupMsw } from "@/test/msw";
import { useCollectionStore } from "./store";
import type { AddToCollectionInput, CollectionCard } from "./types";

const ROW_URL = "/api/collection/:id";

const TWO_SOL_RINGS = aCollectionCard({
  id: "owned-sol",
  scryfallId: "sol-ring",
  name: "Sol Ring",
  quantity: 2,
  condition: "NM",
});

const server = setupMsw();

const store = () => useCollectionStore.getState();
const solRing = (): CollectionCard | undefined =>
  store().collectionCards["sol-ring"];

/** The answer of a row edit the server saved. */
function saved(overrides: Partial<CollectionCard>) {
  return HttpResponse.json({
    merged: false,
    card: { ...TWO_SOL_RINGS, ...overrides },
  });
}

function refused() {
  return HttpResponse.json({ error: "Failed" }, { status: 500 });
}

/** Answers the row edits in the order they arrive, one answer each. */
function answerEditsWith(...answers: readonly (() => Response)[]): void {
  server.use(
    ...answers.map((answer) => http.patch(ROW_URL, answer, { once: true }))
  );
}

beforeEach(() => {
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
  useCollectionStore.setState({
    collectionCards: { "sol-ring": TWO_SOL_RINGS },
  });
});

describe("adding a card", () => {
  const MIND_STONE = { scryfallId: "mind-stone", name: "Mind Stone" };

  it("is saved once the server has returned the row", async () => {
    server.use(
      http.post("/api/collection", () =>
        HttpResponse.json(aCollectionCard(MIND_STONE), { status: 201 })
      )
    );

    expect(await store().addToCollection(MIND_STONE)).toBe("saved");
    expect(store().collectionCards["mind-stone"]?.name).toBe("Mind Stone");
  });

  it.each([
    ["refuses it", refused],
    ["cannot be reached", () => HttpResponse.error()],
    ["answers with no row", () => HttpResponse.json({ ok: true })],
  ] as const)(
    "fails, and adds no row, when the server %s",
    async (_, answer) => {
      server.use(http.post("/api/collection", answer));

      expect(await store().addToCollection(MIND_STONE)).toBe("failed");
      expect(store().collectionCards).toEqual({ "sol-ring": TWO_SOL_RINGS });
      expect(store().isSyncing).toBe(false);
    }
  );
});

describe("what an add sends", () => {
  /** Adds the card and returns the body the server received. */
  async function bodySentFor(input: AddToCollectionInput): Promise<unknown> {
    const bodies: unknown[] = [];
    server.use(
      http.post("/api/collection", async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(aCollectionCard(), { status: 201 });
      })
    );
    await store().addToCollection(input);
    return bodies[0];
  }

  it("is every field the caller gave", async () => {
    const twoFoils = {
      scryfallId: "mind-stone",
      name: "Mind Stone",
      quantity: 2,
      foil: true,
      condition: "LP",
      price: 1.5,
      imageUri: "https://cards.scryfall.io/grid/mind-stone.webp",
    } as const;

    expect(await bodySentFor(twoFoils)).toEqual(twoFoils);
  });

  it("is one non-foil copy, with no condition, price or image, by default", async () => {
    const card = { scryfallId: "mind-stone", name: "Mind Stone" };

    expect(await bodySentFor(card)).toEqual({
      ...card,
      quantity: 1,
      foil: false,
      condition: null,
      price: null,
      imageUri: "",
    });
  });
});

describe("adding several cards", () => {
  const CARDS = ["Mind Stone", "Arcane Signet", "Opt"].map((name) => ({
    scryfallId: name,
    name,
  }));

  /** Saves every card but those named, which get `answer`. */
  function saveAllBut(names: readonly string[], answer: () => Response): void {
    server.use(
      http.post<never, { readonly name: string }>(
        "/api/collection",
        async ({ request }) => {
          const { name } = await request.json();
          return names.includes(name)
            ? answer()
            : HttpResponse.json(aCollectionCard({ scryfallId: name, name }));
        }
      )
    );
  }

  it("leaves nothing out when the server saves them all", async () => {
    saveAllBut([], refused);

    expect(await store().bulkAddToCollection(CARDS)).toEqual([]);
  });

  it.each([
    ["the server refuses", refused],
    ["got no answer", () => HttpResponse.error()],
  ] as const)(
    "names the one %s, and saves the ones after it",
    async (_, answer) => {
      saveAllBut(["Arcane Signet"], answer);

      expect(await store().bulkAddToCollection(CARDS)).toEqual([CARDS[1]]);
      expect(Object.keys(store().collectionCards)).toEqual([
        "sol-ring",
        "Mind Stone",
        "Opt",
      ]);
      expect(store().isSyncing).toBe(false);
    }
  );
});

describe("removing a card", () => {
  it("is saved once the server has deleted the row", async () => {
    server.use(
      http.delete(ROW_URL, () => HttpResponse.json({ deleted: true }))
    );

    expect(await store().removeFromCollection("owned-sol")).toBe("saved");
    expect(solRing()).toBeUndefined();
  });

  it("fails, and keeps the row, when the server refuses it", async () => {
    server.use(http.delete(ROW_URL, refused));

    expect(await store().removeFromCollection("owned-sol")).toBe("failed");
    expect(solRing()).toEqual(TWO_SOL_RINGS);
  });

  // A removal whose answer was lost, or one made in another tab: a retry would
  // otherwise be refused until the page is loaded again.
  it("is saved when the server no longer holds the row", async () => {
    server.use(
      http.delete(ROW_URL, () =>
        HttpResponse.json({ error: "Card not found" }, { status: 404 })
      )
    );

    expect(await store().removeFromCollection("owned-sol")).toBe("saved");
    expect(solRing()).toBeUndefined();
  });
});

describe("changing a card's condition or printing", () => {
  const ALPHA = {
    scryfallId: "sol-ring-alpha",
    name: "Sol Ring",
    imageUri: "",
    price: null,
  };

  it("is saved once the server has returned the row", async () => {
    answerEditsWith(
      () => saved({ condition: "LP" }),
      () => saved({ scryfallId: "sol-ring-alpha" })
    );

    expect(await store().updateCondition("owned-sol", "LP")).toBe("saved");
    expect(solRing()?.condition).toBe("LP");
    expect(await store().swapPrinting("owned-sol", ALPHA)).toBe("saved");
    expect(Object.keys(store().collectionCards)).toEqual(["sol-ring-alpha"]);
  });

  it("fails, and keeps the row as it was, when the server refuses it", async () => {
    server.use(http.patch(ROW_URL, refused));

    expect(await store().updateCondition("owned-sol", "LP")).toBe("failed");
    expect(await store().swapPrinting("owned-sol", ALPHA)).toBe("failed");
    expect(store().collectionCards).toEqual({ "sol-ring": TWO_SOL_RINGS });
  });
});

describe("changing a card's quantity", () => {
  it("is saved once the server has returned the row", async () => {
    answerEditsWith(() => saved({ quantity: 3 }));

    expect(await store().updateQuantity("owned-sol", 3)).toBe("saved");
    expect(solRing()?.quantity).toBe(3);
  });

  it("fails, and shows the saved quantity again, when the server refuses it", async () => {
    server.use(http.patch(ROW_URL, refused));

    expect(await store().updateQuantity("owned-sol", 3)).toBe("failed");
    expect(solRing()?.quantity).toBe(2);
  });

  // The second edit used to roll back to the first one's number, which the
  // server had refused too.
  it("shows the last saved quantity when two quick edits are both refused, and fails once", async () => {
    server.use(http.patch(ROW_URL, refused));

    const outcomes = await Promise.all([
      store().updateQuantity("owned-sol", 3),
      store().updateQuantity("owned-sol", 4),
    ]);

    expect(solRing()?.quantity).toBe(2);
    expect(outcomes).toEqual(["replaced", "failed"]);
    expect(store().isSyncing).toBe(false);
  });

  it("shows the first edit's quantity when only the second one is refused", async () => {
    answerEditsWith(() => saved({ quantity: 3 }), refused);

    const outcomes = await Promise.all([
      store().updateQuantity("owned-sol", 3),
      store().updateQuantity("owned-sol", 4),
    ]);

    expect(outcomes).toEqual(["replaced", "failed"]);
    expect(solRing()?.quantity).toBe(3);
  });

  it("leaves the row out when the server deleted it before it refused the next edit", async () => {
    answerEditsWith(() => HttpResponse.json({ deleted: true }), refused);

    await Promise.all([
      store().updateQuantity("owned-sol", 0),
      store().updateQuantity("owned-sol", 1),
    ]);

    expect(solRing()).toBeUndefined();
  });

  it("counts as being saved until the server has answered", async () => {
    answerEditsWith(() => saved({ quantity: 3 }));

    const changing = store().updateQuantity("owned-sol", 3);

    expect(store().isSyncing).toBe(true);
    await changing;
    expect(store().isSyncing).toBe(false);
  });

  it("starts again from the saved quantity after a refused edit", async () => {
    answerEditsWith(() => saved({ quantity: 5 }), refused);

    await store().updateQuantity("owned-sol", 5);
    await store().updateQuantity("owned-sol", 6);

    expect(solRing()?.quantity).toBe(5);
  });

  // I-06 UX: "One failure does not undo the other field's success."
  it("keeps a condition saved while the refused quantity was on its way", async () => {
    const quantityAnswer = Promise.withResolvers<Response>();
    server.use(
      http.patch<never, { readonly quantity?: number }>(
        ROW_URL,
        async ({ request }) => {
          const { quantity } = await request.json();
          return quantity === undefined
            ? saved({ condition: "LP" })
            : quantityAnswer.promise;
        }
      )
    );
    const changing = store().updateQuantity("owned-sol", 3);
    await store().updateCondition("owned-sol", "LP");

    quantityAnswer.resolve(refused());

    const outcome = await changing;
    expect(solRing()).toMatchObject({ quantity: 2, condition: "LP" });
    expect(outcome).toBe("failed");
  });

  it("does not bring back a row removed while the refused quantity was on its way", async () => {
    const quantityAnswer = Promise.withResolvers<Response>();
    server.use(
      http.patch(ROW_URL, () => quantityAnswer.promise),
      http.delete(ROW_URL, () => HttpResponse.json({ deleted: true }))
    );
    const changing = store().updateQuantity("owned-sol", 3);
    await store().removeFromCollection("owned-sol");

    quantityAnswer.resolve(refused());

    // Nothing left to report: the player no longer holds the card.
    expect(await changing).toBe("replaced");
    expect(solRing()).toBeUndefined();
  });
});
