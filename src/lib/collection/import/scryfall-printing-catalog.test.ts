import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { resetScryfallQueue } from "@/lib/scryfall/request-queue";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { scryfallPrintingCatalog } from "./scryfall-printing-catalog";

const COLLECTION_URL = "https://api.scryfall.com/cards/collection";
const SOL_RING = aScryfallCard({
  name: "Sol Ring",
  set: "c21",
  set_name: "Commander 2021",
  collector_number: "263",
  printed_name: "Anneau solaire",
  prices: { usd: "1.50", usd_foil: "9.00" },
  image_uris: { grid: "https://cards.scryfall.io/grid/front/0/0/sol-ring.webp" },
});

const server = setupMsw();
beforeEach(() => resetScryfallQueue());

describe("scryfallPrintingCatalog", () => {
  it("asks for cards by id, by set and number and by name, and reads what a collection row stores", async () => {
    let asked: unknown;
    server.use(
      http.post(COLLECTION_URL, async ({ request }) => {
        asked = await request.json();
        return HttpResponse.json({ object: "list", not_found: [], data: [SOL_RING] });
      })
    );

    const printings = await scryfallPrintingCatalog().find([{ scryfallId: SOL_RING.id }, { setCode: "c21", collectorNumber: "263" }, { name: "Opt" }]);

    expect(asked).toEqual({ identifiers: [{ id: SOL_RING.id }, { set: "c21", collector_number: "263" }, { name: "Opt" }] });
    expect(printings).toEqual([
      { scryfallId: SOL_RING.id, setCode: "c21", setName: "Commander 2021", collectorNumber: "263", name: "Sol Ring", otherNames: ["Anneau solaire"], price: 1.5, imageUri: "https://cards.scryfall.io/grid/front/0/0/sol-ring.webp" },
    ]);
  });

  it("waits out Scryfall's rate limit and asks again, instead of failing a long import", async () => {
    let answers = 0;
    server.use(
      http.post(COLLECTION_URL, () => {
        answers += 1;
        return answers === 1 ? new HttpResponse(null, { status: 429 }) : HttpResponse.json({ object: "list", not_found: [], data: [SOL_RING] });
      })
    );
    const waits: number[] = [];
    const catalog = scryfallPrintingCatalog(async (ms) => {
      waits.push(ms);
      // The queue refuses every request until its block ends; the block is on real time.
      resetScryfallQueue();
    });

    expect(await catalog.find([{ scryfallId: SOL_RING.id }])).toHaveLength(1);
    expect(waits).toEqual([30_000]);
  });

  it("gives up after three refusals, and at once on any other failure", async () => {
    let requests = 0;
    let status = 429;
    server.use(
      http.post(COLLECTION_URL, () => {
        requests += 1;
        return new HttpResponse(null, { status });
      })
    );
    const catalog = scryfallPrintingCatalog(async () => resetScryfallQueue());

    await expect(catalog.find([{ scryfallId: SOL_RING.id }])).rejects.toThrow("429");
    expect(requests).toBe(4);

    status = 500;
    await expect(catalog.find([{ scryfallId: SOL_RING.id }])).rejects.toThrow("500");
    expect(requests).toBe(5);
  });
});
