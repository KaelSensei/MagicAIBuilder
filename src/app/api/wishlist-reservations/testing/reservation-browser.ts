/**
 * A browser on the gift pages of a `SharedListWorld`: the givers' real handlers, called as the routes
 * call them.
 *
 * @module api/wishlist-reservations/testing/reservation-browser
 */
import {
  giftPageHandlers,
  ownReservationsHandlers,
  type OwnReservationsPorts,
} from "@/app/api/wishlist-reservations/reservation-handlers";
import type { CurrentSession } from "@/lib/auth/session-registry/current-session";
import { GIFT_KEY_HEADER } from "@/lib/collection/wanted/gifts/reservations/gift-key";
import {
  TOKEN,
  type SharedListWorld,
} from "@/lib/collection/wanted/gifts/reservations/testing/reservation-world";

const SITE = "https://mab.test";

/** The address every request comes from. */
export const ADDRESS = "203.0.113.7";

/** The session of an account. */
export const signedIn = (
  id: string,
  kind: "signed-in" | "password-change-due" = "signed-in"
): CurrentSession => ({
  kind,
  user: {
    id,
    email: `${id}@example.test`,
    name: null,
    image: null,
    createdAt: new Date("2026-12-25T09:00:00.000Z"),
    onboardingDone: true,
  },
  sid: undefined,
  provenAt: undefined,
});

/** What a response says: everything its reader could tell two of them apart by. */
export async function readAnswer(response: Response) {
  const text = await response.text();
  return {
    status: response.status,
    headers: Object.fromEntries(response.headers),
    body: text === "" ? null : JSON.parse(text),
  };
}

/** What one browser is and holds; a guest without a key unless told otherwise. */
export interface BrowserOptions extends Partial<OwnReservationsPorts> {
  readonly session?: CurrentSession;
  readonly key?: string;
}

/** @returns the browser, and in `spent` what it was counted for */
export function aBrowserOn(
  world: Pick<SharedListWorld, "reservations">,
  { session = { kind: "guest" }, key, ...ports }: BrowserOptions = {}
) {
  const spent: string[] = [];
  const spend = (budget: string) => async (subject: string) => {
    spent.push(`${budget} ${subject}`);
    return { allowed: true } as const;
  };
  const shared = {
    readSession: async () => session,
    reservations: world.reservations,
    ...ports,
  };
  const page = giftPageHandlers({
    ...shared,
    spendRead: ports.spend ?? spend("read"),
    spendReserve: ports.spend ?? spend("reserve"),
  });
  const own = ownReservationsHandlers({ spend: spend("own"), ...shared });

  const headers = new Headers({ "x-real-ip": ADDRESS });
  if (key !== undefined) headers.set(GIFT_KEY_HEADER, key);
  const get = () => new Request(SITE, { headers });
  const post = (body: unknown) =>
    new Request(SITE, { headers, method: "POST", body: JSON.stringify(body) });

  return {
    spent,
    marks: async (token = TOKEN) => readAnswer(await page.GET(get(), token)),
    reserve: async (body: unknown, token = TOKEN) =>
      readAnswer(await page.POST(post(body), token)),
    held: async () => readAnswer(await own.GET(get())),
    change: async (id: string, body: unknown) =>
      readAnswer(await own.PATCH(post(body), id)),
  };
}
