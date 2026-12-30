// @vitest-environment node
/**
 * The owner never learns that something is reserved (I-56 requirement 4.6), as a property: one list
 * nobody shops from and one that givers reserve from, taken through the same owner's acts, answer the
 * owner alike in every status, header and body.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { giftRef } from "@/lib/collection/wanted/gifts/gift-ref";
import { newGiftKey } from "@/lib/collection/wanted/gifts/reservations/gift-key";
import {
  aSharedList,
  OWNER,
  type SharedListWorld,
} from "@/lib/collection/wanted/gifts/reservations/testing/reservation-world";
import { seededRandom } from "@/test/seeded-random";
import {
  aBrowserOn,
  signedIn,
  type BrowserOptions,
} from "./testing/reservation-browser";
import { anOwnerOf, CARDS, type OwnerStep } from "./testing/owner-session";

type Pick = (below: number) => number;

function anOwnerStep(pick: Pick, token: string | null): OwnerStep {
  const nth = pick(5);
  const steps: readonly OwnerStep[] = [
    { do: "add", card: pick(CARDS.length), quantity: 1 + pick(3) },
    { do: "add", card: pick(CARDS.length), quantity: 1 + pick(3) },
    { do: "change", nth, body: { quantity: 1 + pick(3) } },
    { do: "change", nth, body: { forGifts: pick(2) === 0 } },
    { do: "change", nth, body: { finish: "foil", priority: "high" } },
    { do: "remove", nth },
    { do: "first", nth },
    { do: "paste", card: pick(CARDS.length) },
    { do: "fill" },
    { do: "settings", body: { action: "clearReservations" } },
    { do: "settings", body: { action: "showPrices", showPrices: true } },
    { do: "settings", body: { action: "replace", token: token ?? "none" } },
    { do: "settings", body: { action: "close" } },
    { do: "settings", body: { action: "open" } },
    { do: "settings", body: { action: "open" } },
  ];
  return steps[pick(steps.length)];
}

const CHANGES = ["bought", "release", "renew"] as const;

/** Somebody reserves some cards, and may change the last reservation they made. */
async function shop(
  world: SharedListWorld,
  giver: BrowserOptions,
  pick: Pick
): Promise<void> {
  const { token } = await world.settings.find(OWNER);
  if (token === null) return;
  const browser = aBrowserOn(world, giver);
  for (const { id } of await world.items.all(OWNER)) {
    if (pick(2) === 0) continue;
    await browser.reserve({ gift: giftRef(token, id), copies: 1 }, token);
  }
  const [last] = (await browser.held()).body.lists[0]?.reservations ?? [];
  if (last && pick(3) === 0) {
    await browser.change(last.id, { change: CHANGES[pick(3)] });
  }
}

describe("the owner's side", () => {
  it.each(Array.from({ length: 25 }, (_, nth) => nth + 1))(
    "answers the same with and without reservations, whatever the owner does (seed %i)",
    async (seed) => {
      const ownerDraw = seededRandom(seed).intBelow;
      const pickGiver = seededRandom(seed + 1000).intBelow;
      const quiet = await aSharedList();
      const busy = await aSharedList();
      // The owner's own browser reserved before they signed in: the worst case.
      const key = newGiftKey();
      const inQuiet = await anOwnerOf(quiet, key);
      const inBusy = await anOwnerOf(busy, key);
      const givers = [
        { key },
        { key: newGiftKey() },
        { session: signedIn("cleo") },
      ];
      // Reserved from the start, so that no run compares two lists that are alike.
      const first = await aBrowserOn(busy, { key }).reserve({
        gift: busy.ring,
        copies: 1,
      });
      expect(first.status).toBe(200);

      for (let turn = 0; turn < 20; turn += 1) {
        await shop(busy, givers[pickGiver(3)], pickGiver);
        expect(await inBusy.readAll()).toEqual(await inQuiet.readAll());

        const { token } = await quiet.settings.find(OWNER);
        const step = anOwnerStep(ownerDraw, token);
        expect(await inBusy.act(step)).toEqual(await inQuiet.act(step));
        const days = pickGiver(3) * 10;
        quiet.wait(days);
        busy.wait(days);
      }
    }
  );
});

/** The only code that may name the reservations' table, their round or their module. */
const GIVERS_SIDE = [
  /^lib\/collection\/wanted\/gifts\/reservations\//,
  /^app\/api\/wishlist-(?:reservations|share)\//,
  /^app\/\[locale\]\/wishlist\//,
  /^components\/collection\/wanted\/gifts\/reservations\//,
  // A giver's own archive: the reservations they made.
  /^lib\/account-export\//,
  // Starts a new round without looking at the reservations.
  /^lib\/collection\/wanted\/gifts\/prisma-gift-settings-store\.ts$/,
  // Keeps a giver's key out of the error reports.
  /^lib\/telemetry\/sentry-url-scrubbing\.ts$/,
  // Says which code its article was checked against.
  /^content\/help\/cards-you-own\/meta\.ts$/,
  // Opens the givers' part of the gift page once they say that they shop.
  /^components\/collection\/wanted\/gifts\/GiftPageView\.tsx$/,
];
const NAMES_RESERVATIONS =
  /giftReservation\b|GiftReservation"|reservationRound|gifts\/reservations\/|\.\/reservations\//;

describe("the code of the owner's side", () => {
  it("never names a reservation", () => {
    const root = join(process.cwd(), "src");
    const files = readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
      .map((entry) => relative(root, join(entry.parentPath, entry.name)))
      .filter((file) => !/\.test\.tsx?$|\/testing\/|^test\//.test(file));
    const naming = files.filter((file) =>
      NAMES_RESERVATIONS.test(readFileSync(join(root, file), "utf8"))
    );

    expect(naming.length).toBeGreaterThan(3);
    expect(
      naming.filter((file) => !GIVERS_SIDE.some((side) => side.test(file)))
    ).toEqual([]);
  });
});
