/**
 * The golden set of the help search (I-64 requirement 6): what players type,
 * and the article or glossary word each query must bring first.
 *
 * It searches the real articles and the real glossary, so an article renamed
 * or an alias dropped fails here with the query that no longer finds it. Add a
 * line when a player's words find nothing or the wrong page.
 */
import { createTranslator, type Messages } from "next-intl";
import { describe, expect, it } from "vitest";
import { GLOSSARY_TERMS } from "@/content/glossary/terms";
import { SUPPORTED_LOCALES, type SupportedLocale } from "@/i18n/routing";
import { bracketFacts } from "@/lib/glossary/bracket-facts";
import { localizeTerms } from "@/lib/glossary/term";
import { findHelp, type HelpFind } from "@/lib/help/search";
import { helpSearchIndex } from "@/lib/help/search-index";
import enDeck from "@/messages/en/deck.json";
import enGlossary from "@/messages/en/glossary.json";
import frDeck from "@/messages/fr/deck.json";
import frGlossary from "@/messages/fr/glossary.json";
import { HELP_ARTICLES } from "./articles";

type FactMessages = Pick<Messages, "deck" | "glossary">;

const MESSAGES: Readonly<Record<SupportedLocale, FactMessages>> = {
  en: { deck: enDeck, glossary: enGlossary },
  fr: { deck: frDeck, glossary: frGlossary },
};

function indexIn(locale: SupportedLocale) {
  const messages = MESSAGES[locale];
  const facts = bracketFacts(locale, {
    bracket: createTranslator<FactMessages, "deck.bracket">({
      locale,
      messages,
      namespace: "deck.bracket",
    }),
    glossary: createTranslator<FactMessages, "glossary.brackets">({
      locale,
      messages,
      namespace: "glossary.brackets",
    }),
  });
  return helpSearchIndex(
    HELP_ARTICLES,
    localizeTerms(GLOSSARY_TERMS, locale, facts),
    locale
  );
}

const INDEX: Readonly<
  Record<SupportedLocale, ReturnType<typeof helpSearchIndex>>
> = { en: indexIn("en"), fr: indexIn("fr") };

/** An article by its slug, a glossary word by its anchor. */
function addressOf(found: HelpFind): string {
  return found.kind === "article" ? found.card.slug : `#${found.term.id}`;
}

function search(locale: SupportedLocale, query: string): readonly string[] {
  return (findHelp(INDEX[locale], query) ?? []).map(addressOf);
}

/** What is typed, what comes first, and what must be there too. */
type Golden = readonly [query: string, first: string, ...also: string[]];

const ENGLISH: readonly Golden[] = [
  ["GC", "#game-changer", "brackets-and-game-changers"],
  ["gcs", "#game-changer"],
  ["game changers", "#game-changer", "brackets-and-game-changers"],
  ["bracket", "#bracket", "brackets-and-game-changers"],
  ["mull", "#free-mulligan", "#london-mulligan", "free-mulligan"],
  ["mulligans", "free-mulligan", "#free-mulligan", "#london-mulligan"],
  ["COLOUR IDENTITY", "#color-identity", "getting-started"],
  ["proxies", "#proxy"],
  ["banlist", "#banned-list"],
  ["maybeboard", "#considering", "export-a-deck"],
  ["printings", "#printing", "choose-a-printing"],
  ["Moxfield", "import-a-deck", "export-a-deck"],
  ["csv", "import-a-deck"],
  ["how do I share my deck?", "share-a-deck"],
  ["import a deck", "import-a-deck"],
  ["export", "export-a-deck"],
  ["password", "your-account"],
  ["delete account", "your-account"],
  ["can't sign in", "your-account", "troubleshooting"],
  ["my deck is not saved", "troubleshooting"],
];

const FRENCH: readonly Golden[] = [
  ["categorie", "#bracket", "brackets-and-game-changers"],
  ["Catégories", "#bracket"],
  ["bracket", "brackets-and-game-changers", "#bracket"],
  ["GC", "#game-changer", "brackets-and-game-changers"],
  ["cartes à impact", "#game-changer"],
  ["mull", "#london-mulligan", "#free-mulligan", "free-mulligan"],
  ["mulligans gratuits", "#free-mulligan", "free-mulligan"],
  ["l’édition", "choose-a-printing", "#printing"],
  ["l'edition d'une carte", "choose-a-printing"],
  ["d’identité", "#color-identity", "getting-started"],
  ["proxys", "#proxy"],
  ["bannies", "#banned-list"],
  ["possede", "#owned", "cards-you-own"],
  ["comment importer un deck ?", "import-a-deck"],
  ["exporter", "export-a-deck"],
  ["partager", "share-a-deck"],
  ["sans compte", "share-a-deck"],
  ["mot de passe", "your-account"],
  ["supprimer mon compte", "your-account"],
  ["ma recherche ne trouve pas une carte", "troubleshooting"],
];

describe("the help search", () => {
  it.each(ENGLISH)("in English, %s finds %s first", (query, first, ...also) => {
    const found = search("en", query);
    expect(found[0]).toBe(first);
    expect(found).toEqual(expect.arrayContaining(also));
  });

  it.each(FRENCH)("in French, %s finds %s first", (query, first, ...also) => {
    const found = search("fr", query);
    expect(found[0]).toBe(first);
    expect(found).toEqual(expect.arrayContaining(also));
  });

  it.each(SUPPORTED_LOCALES)(
    "finds every article by its title, and every word by its name and its aliases: %s",
    (locale) => {
      const missed = [
        ...HELP_ARTICLES.map(({ slug, texts }) => ({
          query: (texts[locale] ?? texts.en).title,
          address: `${slug}`,
        })),
        ...GLOSSARY_TERMS.flatMap(({ id, name, aliases }) =>
          [name[locale], ...aliases[locale]].map((query) => ({
            query,
            address: `#${id}`,
          }))
        ),
      ].filter(
        ({ query, address }) => !search(locale, query).includes(address)
      );

      expect(missed).toEqual([]);
    }
  );

  it("finds nothing for what the help centre does not speak of", () => {
    expect(findHelp(INDEX.en, "tournament calendar")).toEqual([]);
    expect(findHelp(INDEX.fr, "calendrier des tournois")).toEqual([]);
  });
});
