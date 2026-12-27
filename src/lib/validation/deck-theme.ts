/**
 * The body of `PUT /api/decks/[id]/theme` (I-102 slice 2): the theme, or
 * `null` to remove it, and the deck version its writer read.
 *
 * What a theme is stays in `lib/deck/stored-theme.ts`, which the browser reads
 * a stored theme with: the route cannot accept one the panel would not show.
 *
 * @module validation/deck-theme
 */
import { z } from "zod";
import { readStoredTheme } from "@/lib/deck/stored-theme";
import { deckVersionSchema } from "./card";

/** A theme to store, trimmed and without unknown keys, or `null` to remove it. */
const themeToStoreSchema = z.json().transform((raw, context) => {
  const read = readStoredTheme(raw);
  switch (read.kind) {
    case "none":
      return null;
    case "theme":
      return read.theme;
    case "unreadable":
      context.addIssue({
        code: "custom",
        message:
          "A theme is one to three handles of a known kind, each with a value, and how they match",
      });
      return z.NEVER;
    default: {
      const unhandled: never = read;
      return unhandled;
    }
  }
});

/** See the module header; a body without `theme` is refused, never read as a removal. */
export const themeWriteSchema = z.object({
  theme: themeToStoreSchema,
  expectedVersion: deckVersionSchema.optional(),
});
