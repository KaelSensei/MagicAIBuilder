/**
 * How the browser asks for the player's printing rule (I-57 slice 5): few
 * requests, and an answer for every caller, whatever the server does.
 */
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { setupMsw } from "@/test/msw";

const Names = z.object({ deckId: z.string(), names: z.array(z.string()) });
const DECK = "deck-1";

let asked: string[][] = [];
let respond: (
  names: readonly string[],
  deckId: string
) => Response | Promise<Response>;

const columnsOf = (name: string) => ({
  scryfallId: `${name} by rule`,
  imageUri: "",
  artCropUri: "",
  price: null,
  printingSource: "rule",
});
const ruled = (names: readonly string[]) =>
  HttpResponse.json({
    hasRule: true,
    printings: names.map((name) => ({ name, columns: columnsOf(name) })),
  });
const noRule = () => HttpResponse.json({ hasRule: false, printings: [] });

setupMsw(
  http.post("/api/printings/resolve", async ({ request }) => {
    const { deckId, names } = Names.parse(await request.json());
    asked.push(names);
    return respond(names, deckId);
  })
);

/** A fresh client: the module remembers when it last asked. */
const freshClient = () => import("./ask-printing-rule");

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  asked = [];
  respond = ruled;
});
afterEach(() => vi.useRealTimers());

/** Lets the clock and the network run until `answer` is in. */
async function arrived<Value>(answer: Promise<Value>): Promise<Value> {
  let isIn = false;
  void answer.finally(() => (isIn = true));
  while (!isIn) {
    await vi.advanceTimersByTimeAsync(100);
    // The network's own turn: MSW answers outside the faked clock.
    await new Promise((resolve) => setImmediate(resolve));
  }
  return answer;
}

describe("cards added one by one", () => {
  it("are asked about at once, then together, three seconds later at the earliest", async () => {
    const { printingByRule, ASK_SPACING_MS } = await freshClient();
    const startedAt = Date.now();

    const first = await arrived(printingByRule(DECK, "Sol Ring"));
    expect(Date.now() - startedAt).toBeLessThan(ASK_SPACING_MS);

    const [second, third] = await arrived(
      Promise.all([
        printingByRule(DECK, "Lotus Petal"),
        printingByRule(DECK, "Dark Ritual"),
      ])
    );

    expect(first?.scryfallId).toBe("Sol Ring by rule");
    expect(second?.scryfallId).toBe("Lotus Petal by rule");
    expect(third?.scryfallId).toBe("Dark Ritual by rule");
    expect(asked).toEqual([["Sol Ring"], ["Lotus Petal", "Dark Ritual"]]);
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(ASK_SPACING_MS);
  });

  it("wait for the request already running", async () => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    respond = async (names) => {
      await held;
      return ruled(names);
    };
    const { printingByRule } = await freshClient();

    const first = printingByRule(DECK, "Sol Ring");
    await vi.waitFor(() => expect(asked).toHaveLength(1));
    const second = printingByRule(DECK, "Lotus Petal");
    await vi.advanceTimersByTimeAsync(5_000);
    expect(asked).toHaveLength(1);

    release();
    await arrived(Promise.all([first, second]));
    expect(asked).toEqual([["Sol Ring"], ["Lotus Petal"]]);
  });

  it("go on after a request that failed", async () => {
    const { printingByRule } = await freshClient();
    respond = () => HttpResponse.error();
    expect(await arrived(printingByRule(DECK, "Sol Ring"))).toBeUndefined();

    respond = ruled;
    expect(await arrived(printingByRule(DECK, "Sol Ring"))).toBeDefined();
  });

  it("are given up after the deadline of a server that never answers", async () => {
    respond = () => new Promise(() => undefined);
    const { printingByRule } = await freshClient();

    expect(await arrived(printingByRule(DECK, "Sol Ring"))).toBeUndefined();
  });
});

/** No printing chosen, and no word that the player has a rule. */
const NOTHING = { hasRule: false, byName: new Map() };

describe("a list", () => {
  it("says that the player has a rule when it chose for none of the cards", async () => {
    respond = () => HttpResponse.json({ hasRule: true, printings: [] });
    const { printingsByRule } = await freshClient();

    expect(await arrived(printingsByRule(DECK, ["Sol Ring"]))).toEqual({
      hasRule: true,
      byName: new Map(),
    });
  });

  it("is asked about a hundred names at a time, each name once", async () => {
    const { printingsByRule } = await freshClient();
    const names = Array.from({ length: 130 }, (_, index) => `Card ${index}`);

    const printings = await arrived(
      printingsByRule(DECK, [...names, "Card 0"])
    );

    expect(asked.map((request) => request.length)).toEqual([100, 30]);
    expect(printings.hasRule).toBe(true);
    expect(printings.byName.size).toBe(130);
  });

  it("stops at the first request without an answer", async () => {
    respond = () => new HttpResponse(null, { status: 429 });
    const { printingsByRule } = await freshClient();
    const names = Array.from({ length: 130 }, (_, index) => `Card ${index}`);

    expect(await arrived(printingsByRule(DECK, names))).toEqual(NOTHING);
    expect(asked).toHaveLength(1);
  });

  it("reads an answer of another shape as none", async () => {
    respond = () =>
      HttpResponse.json({ hasRule: true, printings: [{ name: "Sol Ring" }] });
    const { printingsByRule } = await freshClient();

    expect(await arrived(printingsByRule(DECK, ["Sol Ring"]))).toEqual(NOTHING);
  });
});

// Slice 10: a deck may follow a rule of its own.
describe("two decks", () => {
  const OTHER = "deck-2";

  it("never share a request: each card gets the answer of its own deck", async () => {
    respond = (names, deckId) =>
      HttpResponse.json({
        hasRule: true,
        printings: names.map((name) => ({
          name,
          columns: { ...columnsOf(name), scryfallId: `${name} of ${deckId}` },
        })),
      });
    const { printingByRule } = await freshClient();

    const [here, there] = await arrived(
      Promise.all([
        printingByRule(DECK, "Sol Ring"),
        printingByRule(OTHER, "Sol Ring"),
      ])
    );

    expect(here?.scryfallId).toBe("Sol Ring of deck-1");
    expect(there?.scryfallId).toBe("Sol Ring of deck-2");
  });

  it("never share the memory that there is no rule", async () => {
    respond = (names, deckId) => (deckId === DECK ? noRule() : ruled(names));
    const { printingsByRule, printingByRule } = await freshClient();
    await arrived(printingsByRule(DECK, ["Sol Ring"]));

    expect(await arrived(printingByRule(OTHER, "Sol Ring"))).toBeDefined();
    expect(await printingByRule(DECK, "Sol Ring")).toBeUndefined();
    expect(asked).toHaveLength(2);
  });
});

it("a rule saved while a request runs is not hidden by its answer", async () => {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  respond = async () => {
    await held;
    return noRule();
  };
  const { printingsByRule, printingByRule, printingRuleWasSaved } =
    await freshClient();
  const before = printingsByRule(DECK, ["Sol Ring"]);
  await vi.waitFor(() => expect(asked).toHaveLength(1));

  printingRuleWasSaved();
  release();
  await arrived(before);
  respond = ruled;

  expect(await arrived(printingByRule(DECK, "Lotus Petal"))).toBeDefined();
});

describe("a player without a rule", () => {
  it("is asked about again after a minute, or once they save one", async () => {
    respond = noRule;
    const { printingsByRule, printingByRule, printingRuleWasSaved } =
      await freshClient();
    await arrived(printingsByRule(DECK, ["Sol Ring"]));

    await vi.advanceTimersByTimeAsync(30_000);
    expect(await printingByRule(DECK, "Lotus Petal")).toBeUndefined();
    expect(asked).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(31_000);
    await arrived(printingsByRule(DECK, ["Sol Ring"]));
    expect(asked).toHaveLength(2);

    respond = ruled;
    printingRuleWasSaved();
    expect(await arrived(printingByRule(DECK, "Sol Ring"))).toBeDefined();
  });

  it("but with a pin is asked about at each card, and keeps the name of a lost pin", async () => {
    respond = () =>
      HttpResponse.json({
        hasRule: false,
        pins: { lost: ["Sol Ring"] },
        printings: [],
      });
    const { printingsByRule, pickOf } = await freshClient();

    const list = await arrived(printingsByRule(DECK, ["Sol Ring"]));
    expect(list).toEqual({ ...NOTHING, lostPins: new Set(["Sol Ring"]) });

    expect(await arrived(pickOf(DECK, "Sol Ring"))).toEqual({
      columns: undefined,
      isPinLost: true,
    });
    expect(asked).toHaveLength(2);
  });

  it("is a guest, or has no deck open: nothing is asked", async () => {
    const { printingsByRule, printingByRule } = await freshClient();

    expect(await printingByRule(GUEST_DECK_ID, "Sol Ring")).toBeUndefined();
    expect(await printingsByRule(GUEST_DECK_ID, ["Sol Ring"])).toEqual(NOTHING);
    expect(await printingsByRule(null, ["Sol Ring"])).toEqual(NOTHING);
    expect(asked).toEqual([]);
  });
});
