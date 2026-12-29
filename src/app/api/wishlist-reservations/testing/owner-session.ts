/**
 * Everything a signed-in owner can ask of their list, over HTTP and as the gift page reads, on a
 * `SharedListWorld`: what `owner-blind.test.ts` compares with and without reservations.
 *
 * @module api/wishlist-reservations/testing/owner-session
 */
import { wantedFillHandlers } from "@/app/api/wishlist/fill/wanted-fill-handlers";
import {
  wantedItemHandlers,
  wantedItemsHandlers,
  wantedPlaceHandlers,
} from "@/app/api/wishlist/items/wanted-items-handlers";
import { giftSettingsHandlers } from "@/app/api/wishlist/settings/gift-settings-handlers";
import {
  wantedExportHandlers,
  wantedPasteHandlers,
} from "@/app/api/wishlist/wanted-text-handlers";
import { inMemoryPlanReader } from "@/lib/collection/wanted/fill/testing/in-memory-plan-reader";
import { makeWantedFill } from "@/lib/collection/wanted/fill/wanted-fill";
import { makeGiftPage } from "@/lib/collection/wanted/gifts/gift-page";
import {
  OWNER,
  type SharedListWorld,
} from "@/lib/collection/wanted/gifts/reservations/testing/reservation-world";
import { inMemoryGiftItems } from "@/lib/collection/wanted/gifts/testing/in-memory-gift-items";
import { inMemoryPrintings } from "@/lib/collection/wanted/testing/in-memory-printings";
import { makeWantedList } from "@/lib/collection/wanted/wanted-list";
import { aScryfallCard } from "@/test/builders/scryfall";
import { aBrowserOn, readAnswer, signedIn } from "./reservation-browser";

/** The cards the owner may ask for. */
export const CARDS = ["Sol Ring", "Bolt", "Cultivate", "Rhystic Study"].map(
  (name, nth) =>
    aScryfallCard({
      id: `00000000-0000-4000-8000-00000000000${nth}`,
      oracle_id: name,
      name,
    })
);

/**
 * One thing the owner does. `nth` picks an item of the list as it is, past the end one that does not
 * exist.
 */
export type OwnerStep =
  | { readonly do: "add"; readonly card: number; readonly quantity: number }
  | { readonly do: "change"; readonly nth: number; readonly body: object }
  | { readonly do: "remove"; readonly nth: number }
  | { readonly do: "first"; readonly nth: number }
  | { readonly do: "paste"; readonly card: number }
  | { readonly do: "fill" }
  | { readonly do: "settings"; readonly body: object };

/** @returns what the owner may do, and all they can read, `browserKey` being one their browser keeps */
export async function anOwnerOf(world: SharedListWorld, browserKey?: string) {
  const user = {
    id: OWNER,
    createdAt: new Date("2026-12-25T09:00:00.000Z"),
    onboardingDone: true,
  };
  const spend = async () => ({ allowed: true }) as const;
  const printings = inMemoryPrintings(CARDS);
  const plan = inMemoryPlanReader((id) =>
    String(CARDS.find((card) => card.id === id)?.name)
  );
  const ports = {
    requireAuth: async () => ({ session: { user } }),
    list: makeWantedList({ store: world.items, printings }),
    fill: makeWantedFill({
      store: world.items,
      printings,
      plan: plan.reader,
    }),
    giftLink: world.link,
    spend,
    spendRead: spend,
    spendEdit: spend,
    spendFill: spend,
  };
  await plan.seedDeck({
    ownerId: OWNER,
    name: "Deck",
    cards: { [CARDS[0].id]: 1, [CARDS[1].id]: 2 },
  });
  const items = wantedItemsHandlers(ports);
  const item = wantedItemHandlers(ports);
  const place = wantedPlaceHandlers(ports);
  const settings = giftSettingsHandlers(ports);
  const paste = wantedPasteHandlers(ports);
  const fill = wantedFillHandlers(ports);
  const text = wantedExportHandlers(ports);
  const page = makeGiftPage({
    settings: world.settings,
    items: inMemoryGiftItems(world.items),
    printings,
  });
  const browser = aBrowserOn(world, {
    session: signedIn(OWNER),
    key: browserKey,
  });

  const send = (body?: unknown) =>
    new Request("https://mab.test/api/wishlist", {
      ...(body !== undefined && { method: "POST", body: JSON.stringify(body) }),
    });
  const at = async (nth: number) => ({
    params: Promise.resolve({
      id: (await world.items.all(OWNER))[nth]?.id ?? "no-such-item",
    }),
  });

  async function act(step: OwnerStep): Promise<Response> {
    switch (step.do) {
      case "add": {
        const { quantity, card } = step;
        return items.POST(send({ scryfallId: CARDS[card].id, quantity }));
      }
      case "change":
        return item.PATCH(send(step.body), await at(step.nth));
      case "remove":
        return item.DELETE(send(), await at(step.nth));
      case "first":
        return place.PUT(send({ after: null }), await at(step.nth));
      case "paste": {
        const { id: scryfallId } = CARDS[step.card];
        const line = { quantity: 1, strictness: "exact", finish: "foil" };
        const cards = [{ scryfallId, ...line }];
        return paste.POST(send({ mode: "apply", cards }));
      }
      case "fill":
        return fill.POST(send({ mode: "preview", deckIds: null }));
      case "settings":
        return settings.PUT(send(step.body));
      default: {
        const unhandled: never = step;
        return unhandled;
      }
    }
  }

  return {
    act: async (step: OwnerStep) => readAnswer(await act(step)),
    /** Every read, the gift page and the givers' routes under their own session included. */
    readAll: async () => {
      const { token } = await world.settings.find(OWNER);
      return {
        list: await readAnswer(await items.GET(send())),
        text: await readAnswer(await text.GET()),
        settings: await readAnswer(await settings.GET(send())),
        page: await page(token ?? "none", 1),
        marks: await browser.marks(token ?? "none"),
        reserve: await browser.reserve({ gift: "any", copies: 1 }, token ?? ""),
        held: await browser.held(),
        change: await browser.change("reservation-1", { change: "release" }),
      };
    },
  };
}
