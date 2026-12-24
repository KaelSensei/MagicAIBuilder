/**
 * How many copies of a deck card the collection lacks, for the deck's
 * "ownership" sort (I-37 requirement 2.5): the count the Buy badge shows.
 */
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { useMissingCopies } from "./owned-quantity";
import { useCollectionStore } from "./store";
import type { CollectionCard } from "./types";

function copies(quantity: number, foil: boolean): CollectionCard {
  return {
    id: `opt-${foil}`,
    scryfallId: "opt",
    name: "Opt",
    quantity,
    foil,
    condition: null,
    acquiredAt: null,
    price: null,
    imageUri: "",
    createdAt: new Date("2026-11-01T00:00:00Z"),
  };
}

/** The copies the collection lacks of four Opts, unless the card says otherwise. */
function missing(card: Partial<DeckCard> = {}): number | undefined {
  const { result } = renderHook(() => useMissingCopies(true));
  return result.current?.(
    aDeckCard({ id: "row-1", scryfallId: "opt", quantity: 4, ...card })
  );
}

beforeEach(() => {
  useCollectionStore.setState({
    collectionCards: { opt: copies(1, false) },
    collectionCardsFoil: { opt: copies(2, true) },
  });
});

describe("the copies a collection lacks", () => {
  it("count the foil copies it holds as well", () => {
    expect(missing()).toBe(1);
  });

  it("are none when it holds more than the deck needs, or for a basic land", () => {
    expect(missing({ quantity: 2 })).toBe(0);
    expect(
      missing({ scryfallId: "forest", typeLine: "Basic Land — Forest" })
    ).toBe(0);
  });

  it("read a card saved without a printing by its own id", () => {
    expect(missing({ id: "opt", scryfallId: undefined })).toBe(1);
  });

  it("are not read until the deck is sorted by them", () => {
    const { result } = renderHook(() => useMissingCopies(false));

    expect(result.current).toBeUndefined();
  });
});
