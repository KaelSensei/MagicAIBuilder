import { createTranslator, type AbstractIntlMessages } from "next-intl";
import enBuilder from "@/messages/en/builder.json";
import enCommon from "@/messages/en/common.json";
import enDeck from "@/messages/en/deck.json";
import enGlossary from "@/messages/en/glossary.json";
import enHelp from "@/messages/en/help.json";
import enLanding from "@/messages/en/landing.json";
import enMetadata from "@/messages/en/metadata.json";
import enPlaytest from "@/messages/en/playtest.json";
import enPrecon from "@/messages/en/precon.json";
import enProblemReport from "@/messages/en/problem-report.json";
import frBuilder from "@/messages/fr/builder.json";
import frCommon from "@/messages/fr/common.json";
import frDeck from "@/messages/fr/deck.json";
import frGlossary from "@/messages/fr/glossary.json";
import frHelp from "@/messages/fr/help.json";
import frLanding from "@/messages/fr/landing.json";
import frMetadata from "@/messages/fr/metadata.json";
import frPlaytest from "@/messages/fr/playtest.json";
import frPrecon from "@/messages/fr/precon.json";
import frProblemReport from "@/messages/fr/problem-report.json";
import { testMessages, type TestLocale } from "@/test/intl-catalogs";

/**
 * A stand-in for `next-intl/server`, for tests of `generateMetadata`.
 *
 * Outside a React Server Component, next-intl resolves `next-intl/server` to a
 * build whose every function throws "not supported in Client Components". A
 * test of `generateMetadata` replaces the module with this one:
 *
 * ```ts
 * vi.mock("next-intl/server", () => import("@/test/server-intl"));
 * ```
 *
 * `getTranslations` reads the real catalogs, so a test breaks when a key is
 * removed or renamed, and asserts the text a crawler would read.
 */

/**
 * The served locales' catalogs, as `src/i18n/request.ts` assembles them.
 * Only the namespaces that server code under test reads are loaded: `metadata` for titles
 * and descriptions, `deck` for the deck page's social image text and the deck
 * embed, `precon` for the precons' link images, `builder` for the names of the
 * categories the embed lists, `glossary` for the bracket limits the glossary
 * page words, `playtest` for the panels the methods page names, `problemReport` for
 * the report form and the moderators' list, `common` and `landing` for the
 * controls the help articles name, `help` for the articles' own pages.
 */
const CATALOGS: ReadonlyMap<string, AbstractIntlMessages> = new Map([
  [
    "en",
    {
      metadata: enMetadata,
      deck: enDeck,
      builder: enBuilder,
      precon: enPrecon,
      problemReport: enProblemReport,
      glossary: enGlossary,
      playtest: enPlaytest,
      common: enCommon,
      help: enHelp,
      landing: enLanding,
    },
  ],
  [
    "fr",
    {
      metadata: frMetadata,
      deck: frDeck,
      builder: frBuilder,
      precon: frPrecon,
      problemReport: frProblemReport,
      glossary: frGlossary,
      playtest: frPlaytest,
      common: frCommon,
      help: frHelp,
      landing: frLanding,
    },
  ],
]);

/** The explicit-locale form of `getTranslations`, the one metadata uses. */
interface GetTranslationsOptions {
  readonly locale: string;
  readonly namespace?: string;
}

/**
 * Translator for one locale and namespace, read from the real catalogs.
 *
 * It returns a promise, as next-intl's async `getTranslations` does, so a
 * page that awaits it or chains on it runs the same code under test. Nothing
 * here needs awaiting, hence no `async` (SonarCloud S7503).
 *
 * @param options The locale the page is served in and the namespace to read.
 * @returns The same translator `next-intl/server` returns on the server. The
 *   promise rejects when the locale has no catalog here, so a test cannot
 *   pass by silently reading another locale.
 */
export function getTranslations({ locale, namespace }: GetTranslationsOptions) {
  const messages = CATALOGS.get(locale);
  if (messages === undefined) {
    return Promise.reject(new Error(`No test catalog for locale "${locale}"`));
  }

  return Promise.resolve(createTranslator({ locale, messages, namespace }));
}

/** The locale the layout under test set, English until it sets one, as `src/i18n/request.ts`. */
let requestLocale: TestLocale = "en";

/** Remembers the locale of the page being rendered, as next-intl does for one request. */
export function setRequestLocale(locale: TestLocale): void {
  requestLocale = locale;
}

/** Every message of the locale {@link setRequestLocale} last received. */
export function getMessages(): Promise<AbstractIntlMessages> {
  return Promise.resolve(testMessages(requestLocale));
}
