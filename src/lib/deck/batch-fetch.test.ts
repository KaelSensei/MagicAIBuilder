import { describe, it, expect, vi, beforeEach } from "vitest";
import { fetchCardsByIdInBatches, fetchInBatches } from "./batch-fetch";
import { CardLookupError } from "./card-lookup-error";
import * as scryfallClient from "@/lib/scryfall/client";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";

vi.mock(import("@/lib/scryfall/client"));

function makeCard(name: string): ScryfallCard {
  return aScryfallCard({ id: name, name });
}

describe("fetchInBatches", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty array for empty input", async () => {
    const result = await fetchInBatches([]);
    expect(result).toEqual([]);
    expect(scryfallClient.getCardCollection).not.toHaveBeenCalled();
  });

  it("fetches a single batch when under 75 cards", async () => {
    const names = Array.from({ length: 10 }, (_, i) => ({ name: `Card${i}` }));
    const cards = names.map((n) => makeCard(n.name));

    vi.mocked(scryfallClient.getCardCollection).mockResolvedValueOnce({
      data: cards,
      object: "list",
      not_found: [],
    });

    const result = await fetchInBatches(names);
    expect(scryfallClient.getCardCollection).toHaveBeenCalledTimes(1);
    expect(scryfallClient.getCardCollection).toHaveBeenCalledWith(
      names.map((n) => ({ name: n.name }))
    );
    expect(result).toHaveLength(10);
  });

  it("sends front-face name to collection API for full DFC strings from decklists", async () => {
    const names = [{ name: "Etali, Primal Conqueror // Etali, Primal Sickness" }];
    const returned = makeCard("Etali, Primal Conqueror // Etali, Primal Sickness");

    vi.mocked(scryfallClient.getCardCollection).mockResolvedValueOnce({
      data: [returned],
      object: "list",
      not_found: [],
    });

    const result = await fetchInBatches(names);
    expect(scryfallClient.getCardCollection).toHaveBeenCalledWith([
      { name: "Etali, Primal Conqueror" },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Etali, Primal Conqueror // Etali, Primal Sickness");
  });

  it("sends Magic Online's Fire/Ice as written and by the part before its slash, in one request", async () => {
    vi.mocked(scryfallClient.getCardCollection).mockResolvedValueOnce({
      data: [makeCard("Fire // Ice")],
      object: "list",
      not_found: [{ name: "Fire/Ice" }],
    });

    const result = await fetchInBatches([{ name: "Fire/Ice" }, { name: "Sol Ring" }]);

    expect(scryfallClient.getCardCollection).toHaveBeenCalledTimes(1);
    expect(scryfallClient.getCardCollection).toHaveBeenCalledWith([
      { name: "Fire/Ice" },
      { name: "Fire" },
      { name: "Sol Ring" },
    ]);
    expect(result.map((card) => card.name)).toEqual(["Fire // Ice"]);
  });

  it("splits into multiple batches when over 75 cards", async () => {
    const names = Array.from({ length: 100 }, (_, i) => ({ name: `Card${i}` }));
    const batch1 = names.slice(0, 75).map((n) => makeCard(n.name));
    const batch2 = names.slice(75).map((n) => makeCard(n.name));

    vi.mocked(scryfallClient.getCardCollection)
      .mockResolvedValueOnce({ data: batch1, object: "list", not_found: [] })
      .mockResolvedValueOnce({ data: batch2, object: "list", not_found: [] });

    const result = await fetchInBatches(names);
    expect(scryfallClient.getCardCollection).toHaveBeenCalledTimes(2);
    expect(result).toHaveLength(100);
  });

  it("sends exactly 75 cards in the first batch", async () => {
    const names = Array.from({ length: 80 }, (_, i) => ({ name: `Card${i}` }));
    const batch1 = names.slice(0, 75).map((n) => makeCard(n.name));
    const batch2 = names.slice(75).map((n) => makeCard(n.name));

    vi.mocked(scryfallClient.getCardCollection)
      .mockResolvedValueOnce({ data: batch1, object: "list", not_found: [] })
      .mockResolvedValueOnce({ data: batch2, object: "list", not_found: [] });

    await fetchInBatches(names);
    const firstCallArg = vi.mocked(scryfallClient.getCardCollection).mock.calls[0][0];
    expect(firstCallArg).toHaveLength(75);
  });

  it("concatenates results from all batches in order", async () => {
    const names = Array.from({ length: 76 }, (_, i) => ({ name: `Card${i}` }));
    const batch1 = names.slice(0, 75).map((n) => makeCard(n.name));
    const batch2 = names.slice(75).map((n) => makeCard(n.name));

    vi.mocked(scryfallClient.getCardCollection)
      .mockResolvedValueOnce({ data: batch1, object: "list", not_found: [] })
      .mockResolvedValueOnce({ data: batch2, object: "list", not_found: [] });

    const result = await fetchInBatches(names);
    expect(result[0].name).toBe("Card0");
    expect(result[75].name).toBe("Card75");
  });

  it("handles exactly 75 cards in a single batch", async () => {
    const names = Array.from({ length: 75 }, (_, i) => ({ name: `Card${i}` }));
    const cards = names.map((n) => makeCard(n.name));

    vi.mocked(scryfallClient.getCardCollection).mockResolvedValueOnce({
      data: cards,
      object: "list",
      not_found: [],
    });

    const result = await fetchInBatches(names);
    expect(scryfallClient.getCardCollection).toHaveBeenCalledTimes(1);
    expect(result).toHaveLength(75);
  });

  it("reports a request Scryfall never answered as a card lookup failure, keeping the cause", async () => {
    const timeout = new DOMException("signal timed out", "TimeoutError");
    vi.mocked(scryfallClient.getCardCollection).mockRejectedValueOnce(timeout);

    const outcome = fetchInBatches([{ name: "Sol Ring" }]);

    await expect(outcome).rejects.toBeInstanceOf(CardLookupError);
    await expect(outcome).rejects.toMatchObject({ cause: timeout });
  });

  it("reports a failed lookup by printing id the same way", async () => {
    vi.mocked(scryfallClient.getCardCollection).mockRejectedValueOnce(
      new Error("Scryfall API error 503: Service Unavailable")
    );

    await expect(
      fetchCardsByIdInBatches(["00000000-0000-4000-8000-000000000001"])
    ).rejects.toBeInstanceOf(CardLookupError);
  });
});
