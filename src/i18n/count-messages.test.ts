/**
 * What a count message says for one, and for more: a message that spells its
 * noun in the plural whatever the number announces "imported 1 cards".
 *
 * The real `en` and `fr` catalogs, formatted by next-intl. French also puts 0
 * in the singular ("0 carte"), which the plural rules of the locale give.
 */
import { createTranslator, type Messages } from "next-intl";
import { describe, expect, it } from "vitest";
import { testMessages, type TestLocale } from "@/test/intl-catalogs";

function messagesIn(locale: TestLocale) {
  const messages: Messages = testMessages(locale);
  return createTranslator({ locale, messages });
}

/** Each message as it reads for `count`, the other values being fixed. */
function readingsFor(locale: TestLocale, count: number) {
  const t = messagesIn(locale);
  return {
    importing: t("deck.import.validating", { count }),
    imported: t("deck.import.importSuccess", { count }),
    linkPreview: t("deck.import.url.previewSummary", {
      name: "Talrand",
      source: "Moxfield",
      cards: count,
      zones: count,
    }),
    exported: t("deck.export.deckList", { count }),
    communityDeck: t("deck.community.cards", { count }),
    ignoredIdeas: t("deck.ai.ignored", { count }),
    clearIgnoredIdeas: t("deck.ai.clearIgnored", { count }),
    combos: t("deck.combos.found", { count }),
    proxies: t.markup("deck.proxy.summary", {
      cards: count,
      pages: count,
      layout: "3×3",
      strong: (chunks) => chunks,
    }),
    ownedCommanders: t("deck.ownedCommanders.partial", {
      checked: count,
      total: 300,
    }),
    ownedCardsRead: t("deck.completion.partial", { read: count, total: 900 }),
    deckInCollection: t("collection.deckPanel.progress", {
      owned: count,
      proxy: count,
      missing: count,
    }),
    setCheck: t("collection.set.progress", { read: count, total: count }),
    fileCheck: t("collection.import.lookup.progress", {
      settled: count,
      total: count,
    }),
    hand: t("playtest.hand.count", { count }),
    trialCards: t("playtest.trialCards.count", { count, max: 7 }),
    winSpeed: t("playtest.comparison.speedValue", {
      delta: count,
      direction: "faster",
    }),
    mulligans: t("playtest.comparison.mulliganValue", {
      delta: count,
      direction: "fewer",
    }),
    extraDraws: t("playtestEvidence.drawProgress.status.drawing-extra", {
      count,
    }),
    searchResults: t("search.resultCount", { count }),
  };
}

describe("count messages", () => {
  it("read in the singular for one, in English", () => {
    expect(readingsFor("en", 1)).toEqual({
      importing: "Validating 1 card with Scryfall...",
      imported: "Successfully imported 1 card.",
      linkPreview: "Talrand from Moxfield: 1 card across 1 zone.",
      exported: "Deck List (1 card)",
      communityDeck: "1 card",
      ignoredIdeas: "1 ignored",
      clearIgnoredIdeas: "Clear 1 ignored",
      combos: "1 found",
      proxies: "1 card → 1 page (3×3 layout)",
      ownedCommanders:
        "Only 1 of 300 commanders could be checked, so some you own may be missing.",
      ownedCardsRead:
        "1 of your 900 different cards was read. The others were not considered.",
      deckInCollection: "1 owned · 1 proxy · 1 missing",
      setCheck: "1 of 1 card checked",
      fileCheck: "1 of 1 row checked",
      hand: "Hand: 1 card",
      trialCards: "1 of 7 chosen",
      winSpeed: "1 turn faster",
      mulligans: "1 fewer mulligan",
      extraDraws: "1 extra card seen. Your draw effects are working.",
      searchResults: "1 result",
    });
  });

  it("read in the plural for two, in English", () => {
    expect(readingsFor("en", 2)).toMatchObject({
      imported: "Successfully imported 2 cards.",
      linkPreview: "Talrand from Moxfield: 2 cards across 2 zones.",
      deckInCollection: "2 owned · 2 proxies · 2 missing",
      hand: "Hand: 2 cards",
      searchResults: "2 results",
    });
  });

  it("read in the singular for one, in French", () => {
    expect(readingsFor("fr", 1)).toEqual({
      importing: "Validation de 1 carte avec Scryfall...",
      imported: "1 carte importée avec succès.",
      linkPreview: "Talrand depuis Moxfield : 1 carte dans 1 zone.",
      exported: "Liste de deck (1 carte)",
      communityDeck: "1 carte",
      ignoredIdeas: "1 ignorée",
      clearIgnoredIdeas: "Effacer 1 ignorée",
      combos: "1 trouvé",
      proxies: "1 carte → 1 page (disposition 3×3)",
      ownedCommanders:
        "Seul 1 commandant sur 300 a pu être vérifié : certains des vôtres peuvent manquer.",
      ownedCardsRead:
        "1 de vos 900 cartes différentes a été lue. Les autres n'ont pas été prises en compte.",
      deckInCollection: "1 possédée · 1 proxy · 1 manquante",
      setCheck: "1 carte vérifiée sur 1",
      fileCheck: "1 ligne vérifiée sur 1",
      hand: "Main : 1 carte",
      trialCards: "1 sur 7 choisie",
      winSpeed: "1 tour plus rapide",
      mulligans: "1 mulligan en moins",
      extraDraws:
        "1 carte supplémentaire vue. Vos effets de pioche fonctionnent.",
      searchResults: "1 résultat",
    });
  });

  it("read in the plural for two, in French", () => {
    expect(readingsFor("fr", 2)).toMatchObject({
      imported: "2 cartes importées avec succès.",
      linkPreview: "Talrand depuis Moxfield : 2 cartes dans 2 zones.",
      combos: "2 trouvés",
      deckInCollection: "2 possédées · 2 proxys · 2 manquantes",
      trialCards: "2 sur 7 choisies",
      searchResults: "2 résultats",
    });
  });
});
