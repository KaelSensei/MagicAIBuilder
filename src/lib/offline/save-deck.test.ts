/**
 * Saving one deck on the device (I-19 slices 2 and 5): what the player is told
 * before, what is kept when anything fails, and that one deck is saved at most.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { DeckApiError } from "@/lib/db/deck-api-answer";
import { offlineDeckOf, pictureUrlsOf } from "./offline-deck";
import {
  createDeckSaver,
  PAGE_BYTES,
  PICTURE_BYTES,
  type SaveProgress,
  type SavePlan,
} from "./save-deck";
import { NOON, OfflineDevice } from "./testing/offline-device";
import { anApiDeck } from "./testing/offline-copy-builder";

const PICTURES = [...pictureUrlsOf(offlineDeckOf(anApiDeck()))];
const FIRST = PICTURES[0] ?? "";

let device: OfflineDevice;

const saver = () => createDeckSaver(device.saveDeckDeps());

async function planOf(deckId = "deck-1"): Promise<SavePlan> {
  const answer = await saver().plan(deckId);
  if (answer.kind !== "planned") throw new Error(`refused: ${answer.reason}`);
  return answer.plan;
}

interface SaveOptions {
  readonly signal?: AbortSignal;
  readonly onProgress?: (progress: SaveProgress) => void;
}

async function save({
  signal = new AbortController().signal,
  onProgress = () => undefined,
}: SaveOptions = {}) {
  return saver().save(await planOf(), { locale: "en", signal, onProgress });
}

/** The device holds this copy and nothing half-written. */
function expectOnly(copyId: string | null): void {
  expect(device.copies.ids()).toEqual(copyId === null ? [] : [copyId]);
  expect(device.leases.current()?.copyId ?? null).toBe(copyId);
  expect(device.leases.ticket()).toBeNull();
  expect(device.isWorkerRunning).toBe(copyId !== null);
}

beforeEach(() => {
  window.localStorage.clear();
  device = new OfflineDevice();
});

describe("before the download", () => {
  it("counts the pictures and estimates the size, and writes nothing", async () => {
    const plan = await planOf();

    expect(plan.deck.name).toBe("Goblin Night");
    expect(plan.pictures).toEqual(PICTURES);
    expect(plan.picturesToFetch).toBe(4);
    expect(plan.estimatedBytes).toBe(4 * PICTURE_BYTES + PAGE_BYTES);
    expect(plan.readableUntil).toBe(NOON + 7 * 24 * 60 * 60 * 1000);
    expect(plan.current).toBeNull();
    expectOnly(null);
  });

  it("counts only the pictures the device lacks when the deck is saved already", async () => {
    device.failingPictures.add(FIRST);
    await save();

    const plan = await planOf();

    expect(plan.picturesToFetch).toBe(1);
    expect(plan.estimatedBytes).toBe(PICTURE_BYTES + PAGE_BYTES);
    expect(plan.current).toMatchObject({ copyId: "copy-1", savedAt: NOON });
  });

  it("does not name a deck that another account left on the device", async () => {
    await save();
    device.session = OfflineDevice.signedIn("player-b");

    expect((await planOf()).current).toBeNull();
    expectOnly(null);
  });

  it.each([
    ["signedOut", () => (device.session = { kind: "signedOut" })],
    ["network", () => (device.session = { kind: "unknown" })],
    ["unsupported", () => (device.isSupported = false)],
    ["network", () => (device.deck = new TypeError("Failed to fetch"))],
    ["network", () => (device.deck = new DeckApiError("fetchDeck", 500))],
    ["signedOut", () => (device.deck = new DeckApiError("fetchDeck", 401))],
    ["deckGone", () => (device.deck = new DeckApiError("fetchDeck", 404))],
    ["deckGone", () => (device.deck = new DeckApiError("fetchDeck", 403))],
  ])("refuses with the reason %s", async (reason, change) => {
    change();

    expect(await saver().plan("deck-1")).toEqual({ kind: "refused", reason });
  });
});

describe("a download that ends", () => {
  it("saves the deck, its pictures and the page, under the account and today's date", async () => {
    const answer = await save();

    const pictureBytes = PICTURES.reduce((sum, url) => sum + url.length, 0);
    expect(answer).toMatchObject({
      kind: "saved",
      copy: {
        copyId: "copy-1",
        accountId: "player-a",
        savedAt: NOON,
        locale: "en",
        missingPictures: 0,
        bytes: pictureBytes + 10,
        deck: { name: "Goblin Night" },
      },
    });
    expect(device.leases.current()).toMatchObject({
      accountId: "player-a",
      deckId: "deck-1",
      confirmedAt: NOON,
    });
    expect(device.copies.pathsOf("copy-1")).toEqual([
      "/_next/static/a.js",
      "/offline/en",
    ]);
    expectOnly("copy-1");
  });

  it("tells how many pictures are done, from none to all", async () => {
    const seen: SaveProgress[] = [];
    await save({ onProgress: (progress) => seen.push(progress) });

    expect(seen).toEqual(
      [0, 1, 2, 3, 4].map((done) => ({ done, total: PICTURES.length }))
    );
  });

  it("asks for at most six pictures at once", async () => {
    let running = 0;
    let most = 0;
    device.deck = anApiDeck({
      cards: Array.from({ length: 20 }, (_unused, index) => ({
        ...anApiDeck().cards[2],
        id: `row-${index}`,
        imageUri: `https://cards.scryfall.io/grid/front/${index}.webp`,
      })),
    });
    device.onPicture = async () => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((resolve) => setTimeout(resolve, 1));
      running -= 1;
    };

    await save();

    expect(device.picturesAsked).toHaveLength(20);
    expect(most).toBe(6);
  });

  it("saves the deck without the pictures that failed, and counts them", async () => {
    device.failingPictures.add(FIRST);

    expect(await save()).toMatchObject({
      kind: "saved",
      copy: { missingPictures: 1 },
    });
    expect(await device.copies.picture("copy-1", FIRST)).toBeNull();
  });

  it("saves a deck that has no picture at all", async () => {
    device.deck = anApiDeck({ cards: [] });

    expect(await save()).toMatchObject({
      kind: "saved",
      copy: { missingPictures: 0 },
    });
  });

  it("refreshes the contents and the date, and fetches again only what was missing", async () => {
    device.failingPictures.add(FIRST);
    await save();
    device.failingPictures.clear();
    device.picturesAsked.length = 0;
    device.time = NOON + 1_000;
    device.deck = anApiDeck({ name: "Goblin Night, tuned" });

    expect(await save()).toMatchObject({
      kind: "saved",
      copy: {
        savedAt: NOON + 1_000,
        missingPictures: 0,
        deck: { name: "Goblin Night, tuned" },
      },
    });
    expect(device.picturesAsked).toEqual([FIRST]);
    expectOnly("copy-2");
  });

  it("replaces another deck: one is saved at a time", async () => {
    await save();
    device.deck = anApiDeck({ id: "deck-2", name: "Elves" });

    await saver().save(await planOf("deck-2"), {
      locale: "en",
      signal: new AbortController().signal,
      onProgress: () => undefined,
    });

    expect(device.leases.current()?.deckId).toBe("deck-2");
    expectOnly("copy-2");
  });
});

describe("a download that does not end", () => {
  const failures: readonly (readonly [string, string, () => void])[] = [
    [
      "network",
      "the page cannot be fetched",
      () => (device.pageFailure = new TypeError("Failed to fetch")),
    ],
    [
      "network",
      "no picture at all can be fetched",
      () => {
        device.deck = anApiDeck({
          cards: [{ ...anApiDeck().cards[0], imageUri: `${FIRST}2` }],
        });
        device.failingPictures.add(`${FIRST}2`);
      },
    ],
    [
      "unsupported",
      "the worker cannot start",
      () => (device.workerFailure = new Error("insecure")),
    ],
    ["storageFull", "the device is full", () => device.copies.fillAfter(3)],
    [
      "signedOut",
      "the account signs out on the site",
      () => (device.session = { kind: "signedOut" }),
    ],
    [
      "signedOut",
      "another account signed in",
      () => (device.session = OfflineDevice.signedIn("player-b")),
    ],
  ];

  it.each(failures)(
    "answers %s when %s, and leaves nothing behind",
    async (reason, _when, fail) => {
      const plan = await planOf();
      fail();
      const latest = device.deck instanceof Error ? anApiDeck() : device.deck;
      const deck = offlineDeckOf(latest);

      expect(
        await saver().save(
          { ...plan, deck, pictures: [...pictureUrlsOf(deck)] },
          {
            locale: "en",
            signal: new AbortController().signal,
            onProgress: () => undefined,
          }
        )
      ).toEqual({ kind: "refused", reason });
      expectOnly(null);
    }
  );

  it("keeps the former copy whole when a refresh fails", async () => {
    await save();
    device.copies.fillAfter(1);

    expect(await save()).toEqual({ kind: "refused", reason: "storageFull" });
    expectOnly("copy-1");
    expect((await device.copies.read("copy-1"))?.deck.name).toBe(
      "Goblin Night"
    );
  });

  it("stops at once when the player cancels, and keeps the former copy", async () => {
    await save();
    device.deck = anApiDeck({
      cards: anApiDeck().cards.map((card) => ({
        ...card,
        imageUri: card.imageUri && `${card.imageUri}?new`,
      })),
    });
    const stop = new AbortController();
    device.onPicture = () => stop.abort();

    expect(await save({ signal: stop.signal })).toEqual({
      kind: "refused",
      reason: "cancelled",
    });
    expectOnly("copy-1");
  });

  it("can still be cancelled once every picture is there", async () => {
    const stop = new AbortController();

    expect(
      await save({
        signal: stop.signal,
        onProgress: ({ done, total }) => {
          if (done === total) stop.abort();
        },
      })
    ).toEqual({ kind: "refused", reason: "cancelled" });
    expectOnly(null);
  });

  it("leaves the worker and the ticket to a later download in another tab", async () => {
    const later = {
      id: "other-tab",
      accountId: "player-a",
      startedAt: device.time,
    };
    device.onPicture = () => void device.leases.openTicket(later);

    expect(await save()).toMatchObject({ kind: "refused" });
    expect(device.leases.ticket()).toEqual(later);
    expect(device.isWorkerRunning).toBe(true);
    expect(device.copies.ids()).toEqual([]);
  });

  it("puts no copy in place when the account signs out in another tab during the download", async () => {
    device.onPicture = () => window.localStorage.clear();

    expect(await save()).toEqual({ kind: "refused", reason: "signedOut" });
    expectOnly(null);
  });

  it("is refused before it starts when the browser keeps no record", async () => {
    const plan = await planOf();
    const deps = device.saveDeckDeps();
    const blocked = createDeckSaver({
      ...deps,
      leases: { ...deps.leases, openTicket: () => false },
    });

    expect(
      await blocked.save(plan, {
        locale: "en",
        signal: new AbortController().signal,
        onProgress: () => undefined,
      })
    ).toEqual({ kind: "refused", reason: "unsupported" });
    expectOnly(null);
  });
});

it("deletes the saved deck on request", async () => {
  await save();

  await saver().remove();

  expectOnly(null);
});
