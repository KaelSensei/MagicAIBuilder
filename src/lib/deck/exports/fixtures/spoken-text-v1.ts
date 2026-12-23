/**
 * `spoken-text/v1`: the deck written for a screen reader, for a French reader
 * of a Commander deck (I-24 slice 3, export contract requirement 1.4).
 *
 * Deck interchange, test data. The file is not an {@link ExportTarget}: its
 * headings are locale text, so its fixture freezes the labels too. French
 * labels show the two languages of the file apart: the app's words in the
 * reader's, the card's in English. Like every `v1` fixture it is never edited
 * once verified; "verified" here means a person who uses a screen reader read
 * it, which nobody has done yet.
 *
 * @module deck/exports/fixtures/spoken-text-v1
 */
import type { ExportResult, SpokenTextLabels } from "@/lib/deck/export";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";

/** The spoken file's frozen contract for one deck and one set of labels. */
export interface SpokenTextFixture {
  readonly version: "spoken-text/v1";
  readonly labels: SpokenTextLabels;
  readonly input: Deck;
  readonly expected: ExportResult;
}

const FRENCH_OR = new Intl.ListFormat("fr", { type: "disjunction" });

/** French labels, as the `deck.export.spokenText` and `builder` catalogues give them. */
export const FRENCH_SPOKEN_LABELS: SpokenTextLabels = {
  lang: "fr",
  title: "liste pour lecteur d’écran",
  format: (name) => `Format : ${name}`,
  languages: "Les cartes sont en anglais.",
  empty: "Ce deck ne contient aucune carte.",
  zones: {
    commander: "Commandant",
    oathbreaker: "Oathbreaker",
    companion: "Compagnon",
    mainDeck: "Deck principal",
    sideboard: "Réserve",
    considering: "À considérer",
  },
  zone: (name, count) => `${name}, ${count} ${count > 1 ? "cartes" : "carte"}`,
  copies: (count) => `${count} exemplaires`,
  cost: (words) => `Coût : ${words}`,
  stats: (power, toughness) => `Force ${power}, endurance ${toughness}`,
  missingText: "Texte de règles absent.",
  missingCost: "Coût absent.",
  missingStats: "Force et endurance absentes.",
  symbols: {
    colors: {
      W: "Blanc",
      U: "Bleu",
      B: "Noir",
      R: "Rouge",
      G: "Vert",
      C: "Incolore",
    },
    snow: "Neige",
    life: "2 points de vie",
    tap: "Engager",
    untap: "Dégager",
    energy: "Énergie",
    either: (choices) => FRENCH_OR.format(choices),
  },
};

const SPOKEN_DECK_V1: Deck = aDeck({
  name: "Tatyova & <co>",
  format: "commander",
  commander: aDeckCard({
    id: "commander",
    name: "Tatyova, Benthic Druid",
    manaCost: "{3}{G}{U}",
    typeLine: "Legendary Creature — Merfolk Druid",
    oracleText:
      "Landfall — Whenever a land you control enters, you gain 1 life and draw a card.",
    power: "3",
    toughness: "3",
  }),
  cards: [
    aDeckCard({
      id: "forest",
      name: "Forest",
      typeLine: "Basic Land — Forest",
      oracleText: "({T}: Add {G}.)",
      quantity: 12,
    }),
    aDeckCard({
      id: "delver",
      name: "Delver of Secrets // Insectile Aberration",
      manaCost: "{U}",
      typeLine: "Creature — Human Wizard // Creature — Human Insect",
      oracleText:
        "At the beginning of your upkeep, look at the top card of your library.",
      power: "1",
      toughness: "1",
    }),
  ],
});

/** The frozen `v1` output. */
export const SPOKEN_TEXT_V1: SpokenTextFixture = {
  version: "spoken-text/v1",
  labels: FRENCH_SPOKEN_LABELS,
  input: SPOKEN_DECK_V1,
  expected: {
    content: [
      "<!DOCTYPE html>",
      '<html lang="fr">',
      "<head>",
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      "<title>Tatyova &amp; &lt;co&gt;, liste pour lecteur d’écran</title>",
      "<style>",
      "body { max-width: 40rem; margin: 2rem auto; padding: 0 1rem; color: #000; background: #fff; font: 1.125rem/1.6 Arial, Helvetica, sans-serif; }",
      "h2 { margin-top: 2.5rem; border-bottom: 2px solid #000; }",
      "h3 { margin: 2rem 0 0.5rem; }",
      "p, h4 { margin: 0.5rem 0; }",
      "</style>",
      "</head>",
      "<body>",
      "<main>",
      "<h1>Tatyova &amp; &lt;co&gt;</h1>",
      "<p>Format : Commander</p>",
      "<p>Les cartes sont en anglais.</p>",
      "<section>",
      "<h2>Commandant, 1 carte</h2>",
      '<h3><span lang="en">Tatyova, Benthic Druid</span></h3>',
      "<p>Coût : 3, Vert, Bleu</p>",
      '<p lang="en">Legendary Creature — Merfolk Druid</p>',
      "<p>Force 3, endurance 3</p>",
      '<p lang="en">Landfall — Whenever a land you control enters, you gain 1 life and draw a card.</p>',
      "</section>",
      "<section>",
      "<h2>Deck principal, 13 cartes</h2>",
      '<h3><span lang="en">Forest</span>, 12 exemplaires</h3>',
      '<p lang="en">Basic Land — Forest</p>',
      '<p lang="en">(<span lang="fr">Engager</span>: Add <span lang="fr">Vert</span>.)</p>',
      '<h3><span lang="en">Delver of Secrets // Insectile Aberration</span></h3>',
      '<h4 lang="en">Delver of Secrets</h4>',
      "<p>Coût : Bleu</p>",
      '<p lang="en">Creature — Human Wizard</p>',
      "<p>Force 1, endurance 1</p>",
      '<p lang="en">At the beginning of your upkeep, look at the top card of your library.</p>',
      '<h4 lang="en">Insectile Aberration</h4>',
      "<p>Coût absent.</p>",
      '<p lang="en">Creature — Human Insect</p>',
      "<p>Force et endurance absentes.</p>",
      "<p>Texte de règles absent.</p>",
      "</section>",
      "</main>",
      "</body>",
      "</html>",
    ].join("\n"),
    fileName: "tatyova____co__spoken.html",
    mimeType: "text/html",
    notices: [],
  },
};
