/**
 * The handlers of `/api/wishlist/settings`, built on the ports the route gives them, so their tests
 * run the real use cases on settings in memory.
 *
 * Collection context, HTTP edge. The settings are those of the session's account, which is the only
 * player any of them names. The answer carries the link's token: it goes to its owner, for no cache
 * to keep, and to no log.
 *
 * @module api/wishlist/settings/gift-settings-handlers
 */
import type { NextResponse } from "next/server";
import { z } from "zod";
import {
  answer,
  asPlayer,
  invalid,
  overBudget,
  type SessionPort,
  type Spend,
} from "@/app/api/wishlist/wanted-route-kit";
import { readJsonBody } from "@/lib/api/json-body";
import type {
  GiftLink,
  GiftLinkAction,
} from "@/lib/collection/wanted/gifts/gift-link";
import type { GiftSettings } from "@/lib/collection/wanted/gifts/gift-settings";
import type { GiftSettingsView } from "@/lib/collection/wanted/gifts/gift-link-requests";
import { isShareToken, shareAddress } from "@/lib/share-link";

/** What the handlers need of the app. */
export interface GiftSettingsPorts extends SessionPort {
  readonly giftLink: GiftLink;
  readonly spend: Spend;
}

const actionSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("open") }),
  z.strictObject({
    action: z.literal("replace"),
    token: z.string().refine(isShareToken),
  }),
  z.strictObject({ action: z.literal("close") }),
  z.strictObject({
    action: z.literal("showPrices"),
    showPrices: z.boolean(),
  }),
  z.strictObject({ action: z.literal("clearReservations") }),
]) satisfies z.ZodType<GiftLinkAction>;

const viewOf = (
  request: Request,
  { token, showPrices }: GiftSettings
): GiftSettingsView => ({
  link:
    token === null
      ? null
      : { token, url: shareAddress(request, `/wishlist/${token}`) },
  showPrices,
});

/** @returns `GET` and `PUT`: 200 with the player's settings as they are, after the change for `PUT`. */
export function giftSettingsHandlers(ports: GiftSettingsPorts): {
  readonly GET: (request: Request) => Promise<NextResponse>;
  readonly PUT: (request: Request) => Promise<NextResponse>;
} {
  const { giftLink, spend } = ports;
  return {
    GET: (request) =>
      asPlayer(ports, "GET /api/wishlist/settings", async (userId) => {
        const refused = await overBudget(spend, userId);
        if (refused) return refused;
        return answer(viewOf(request, await giftLink.read(userId)));
      }),

    PUT: (request) =>
      asPlayer(ports, "PUT /api/wishlist/settings", async (userId) => {
        const refused = await overBudget(spend, userId);
        if (refused) return refused;
        const body = await readJsonBody(request);
        if (!body.ok) return body.response;
        const sent = actionSchema.safeParse(body.value);
        if (!sent.success) return invalid();
        return answer(
          viewOf(request, await giftLink.change(userId, sent.data))
        );
      }),
  };
}
