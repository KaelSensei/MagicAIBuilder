/**
 * What a player does with the link to their gift page (I-56 requirements 3.1, 3.5 and 3.6): turns it
 * on, replaces it, turns it off, says whether the page gives prices, and clears the reservations made
 * on it without learning whether there were any (requirement 4.9).
 *
 * Collection context, application. Every action takes the signed-in player's id and answers with the
 * settings as they are afterwards. Each may be sent twice: the second time changes nothing, but for a
 * reservation made between two clearings.
 *
 * @module collection/wanted/gifts/gift-link
 */
import type { GiftSettings } from "./gift-settings";
import type { GiftSettingsStore } from "./gift-settings-store";

/** What the player asks for. */
export type GiftLinkAction =
  | { readonly action: "open" }
  /** `token` is the one to replace: a request sent twice does not replace the new one as well. */
  | { readonly action: "replace"; readonly token: string }
  | { readonly action: "close" }
  | { readonly action: "showPrices"; readonly showPrices: boolean }
  /** The answer is the same whether there were reservations or not. */
  | { readonly action: "clearReservations" };

/** The use cases. */
export interface GiftLink {
  readonly read: GiftSettingsStore["find"];
  readonly change: (
    userId: string,
    action: GiftLinkAction
  ) => Promise<GiftSettings>;
}

/** What the use cases need. */
export interface GiftLinkPorts {
  readonly settings: GiftSettingsStore;
  /** @returns a token nobody can guess, never the same twice */
  readonly newToken: () => string;
  readonly now: () => Date;
}

export function makeGiftLink({
  settings,
  newToken,
  now,
}: GiftLinkPorts): GiftLink {
  function write(userId: string, sent: GiftLinkAction): Promise<void> {
    switch (sent.action) {
      case "open":
        return settings.open(userId, newToken());
      case "replace":
        return settings.replace(userId, {
          current: sent.token,
          next: newToken(),
        });
      case "close":
        return settings.close(userId);
      case "showPrices":
        return settings.setShowPrices(userId, sent.showPrices);
      case "clearReservations":
        return settings.clearReservations(userId, now());
      default: {
        const unhandled: never = sent;
        return unhandled;
      }
    }
  }

  return {
    read: settings.find,
    async change(userId, action) {
      await write(userId, action);
      return settings.find(userId);
    },
  };
}
