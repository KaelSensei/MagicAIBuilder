/**
 * Test data builder for a row of the player's collection (`CollectionCard`), shared by the tests
 * that seed the collection store or answer `POST /api/collection` instead of repeating the
 * ten-field literal.
 *
 * Collection context. It moves to that context's `testing/` folder with the context's move series;
 * until then it lives in the shared kit.
 *
 * @module test/builders/collection
 */
import type { CollectionCard } from "@/lib/collection/types";

/**
 * One owned, non-foil copy of a printing, as the collection route answers it:
 *
 * - `scryfallId` "00000000-0000-4000-8000-000000000001", the default printing of `aScryfallCard`
 *   (`./scryfall`), so the two builders name the same card unless a test says otherwise;
 * - `id` "collection-1", `name` "Card", one copy (`quantity: 1`), no condition, purchase date or
 *   price, no image, created at the epoch.
 *
 * Give the printing's `scryfallId` and `name` when the code under test looks the row up, and
 * distinct `id`s when the collection holds several rows.
 *
 * @param overrides - the fields this test cares about; they win over the defaults
 * @returns a new row each call, so a test may change it freely
 */
export function aCollectionCard(
  overrides: Partial<CollectionCard> = {}
): CollectionCard {
  return {
    id: "collection-1",
    scryfallId: "00000000-0000-4000-8000-000000000001",
    name: "Card",
    quantity: 1,
    foil: false,
    condition: null,
    acquiredAt: null,
    price: null,
    imageUri: "",
    createdAt: new Date(0),
    ...overrides,
  };
}
