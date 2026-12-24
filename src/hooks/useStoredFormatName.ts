"use client";
/**
 * The name a public page gives a stored deck format, in the page's language.
 *
 * The database holds a key, and a key is no name: "duel" is Duel Commander.
 *
 * @module hooks/useStoredFormatName
 */
import { useTranslations } from "next-intl";
import { isDeckFormat } from "@/lib/deck/formats";

/**
 * Names stored formats as the format picker does.
 *
 * @returns a function from the deck's stored format to its catalogue name; it gives back the
 *   stored text for a format this build does not know, rather than another format's name
 */
export function useStoredFormatName(): (format: string) => string {
  const name = useTranslations("deck.format.name");
  return (format) => (isDeckFormat(format) ? name(format) : format);
}
