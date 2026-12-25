/**
 * The texts the offline page ships (I-19 slice 3). The page is saved on the
 * device with the deck, so it carries what it shows and not the whole catalogue.
 *
 * @module offline/offline-messages
 */
import type { AbstractIntlMessages } from "next-intl";

/** Every message, or group of messages, that the page and its parts read. */
const SHIPPED = [
  "offline",
  "common.actions",
  "dialogs.cancel",
  "builder.categories",
  "builder.noCardsYet",
  "deck.tableView",
  "deck.share.cardCountLabel",
  "deck.stats.tokenKind",
  "deck.stats.emblemKind",
  "deck.stats.gamePieces",
  "deck.stats.gamePieceLine",
  "deck.stats.gamePiece",
] as const;

/** The catalogue with only the path `keys` leads to. */
function only(
  messages: AbstractIntlMessages,
  [key = "", ...rest]: readonly string[]
): AbstractIntlMessages {
  const value = messages[key];
  if (value === undefined) return {};
  if (rest.length === 0 || typeof value === "string") return { [key]: value };
  return { [key]: only(value, rest) };
}

/** Two parts of one catalogue put together. */
function merged(
  left: AbstractIntlMessages,
  right: AbstractIntlMessages
): AbstractIntlMessages {
  const together = { ...left };
  for (const [key, value] of Object.entries(right)) {
    const held = together[key];
    together[key] =
      typeof held === "object" && typeof value === "object"
        ? merged(held, value)
        : value;
  }
  return together;
}

/**
 * The part of a catalogue the offline page needs.
 *
 * @param messages - the whole catalogue of one language
 */
export function offlineMessagesOf(
  messages: AbstractIntlMessages
): AbstractIntlMessages {
  return SHIPPED.reduce<AbstractIntlMessages>(
    (shipped, path) => merged(shipped, only(messages, path.split("."))),
    {}
  );
}
