/**
 * What the browser asks of the player's gift link (I-56 slice 3).
 *
 * Collection context, browser only. Refusals are the wanted list's own (`wanted-list-requests.ts`).
 *
 * @module collection/wanted/gifts/gift-link-requests
 */
import {
  jsonOf,
  send,
  WantedListUnread,
  type WantedRefused,
} from "@/lib/collection/wanted/wanted-list-requests";
import { isRecord } from "@/lib/guards";
import type { GiftLinkAction } from "./gift-link";

/** The settings as the route answers them. */
export interface GiftSettingsView {
  /** The link while it is on, its token to name it when it is replaced. */
  readonly link: { readonly token: string; readonly url: string } | null;
  readonly showPrices: boolean;
}

const SETTINGS = "/api/wishlist/settings";

const isLink = (value: unknown): value is GiftSettingsView["link"] =>
  value === null ||
  (isRecord(value) &&
    typeof value.token === "string" &&
    typeof value.url === "string");
const isView = (body: unknown): body is GiftSettingsView =>
  isRecord(body) && isLink(body.link) && typeof body.showPrices === "boolean";

/** @throws `WantedListUnread`, which says why */
export async function fetchGiftSettings(): Promise<GiftSettingsView> {
  const answer = await send(SETTINGS, { method: "GET" }, jsonOf(isView));
  if ("kind" in answer) throw new WantedListUnread(answer.why);
  return answer;
}

/** @returns the settings after the change, or why it was not made */
export const changeGiftSettings = (
  action: GiftLinkAction
): Promise<GiftSettingsView | WantedRefused> =>
  send(SETTINGS, { method: "PUT", body: action }, jsonOf(isView));
