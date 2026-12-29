/**
 * The index of the help search in the browser, on demand: the first part of a
 * page that needs a language's index loads it, and the others share it.
 *
 * Site context, client. A load that fails is a state, not an error: help is
 * then missing, and nothing else is.
 *
 * @module help/help-index
 */
import type { SupportedLocale } from "@/i18n/routing";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type { HelpSearchIndex } from "./search";

function indexIn(locale: SupportedLocale): OnDemandPart<HelpSearchIndex> {
  return onDemandPart("HelpIndex", async () => {
    const { fetchHelpIndex } = await import("./help-index-request");
    return fetchHelpIndex(locale);
  });
}

/** One index per served language. */
export const HELP_INDEX: Readonly<
  Record<SupportedLocale, OnDemandPart<HelpSearchIndex>>
> = { en: indexIn("en"), fr: indexIn("fr") };
