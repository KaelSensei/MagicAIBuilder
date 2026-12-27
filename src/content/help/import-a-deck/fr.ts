/**
 * Importing a deck, in French. How to change it: `../articles.ts`.
 *
 * @module content/help/import-a-deck/fr
 */
import type { ArticleText, Entry } from "@/lib/help/article";
import { fact, text, ui, type RichText } from "@/lib/help/rich-text";
import type { DecklistFileFormat } from "@/lib/import/decklist-files";
import type { ImportSource } from "@/lib/import/url-import";
import { DECKLIST_SAMPLE } from "./decklist-sample";

/** One entry per kind of file the import reads: a new kind does not compile without one (I-64 1.7). */
const FILES: Readonly<Record<DecklistFileFormat, Entry<RichText>>> = {
  text: {
    name: "Texte (.txt)",
    text: text`Les mêmes lignes que dans une liste collée.`,
  },
  dek: {
    name: "MTGO (.dek)",
    text: text`Un deck enregistré par Magic Online.`,
  },
  csv: {
    name: "Tableau (.csv)",
    text: text`Une colonne pour le nom, titrée Name par exemple, et une pour le nombre d’exemplaires, titrée Quantity par exemple.`,
  },
};

/** One entry per site the import knows, the blocked ones included (I-64 1.7). */
const SITES: Readonly<Record<ImportSource, Entry<RichText>>> = {
  archidekt: {
    name: "Archidekt",
    text: text`Collez l’adresse de la page du deck.`,
  },
  mtgdecks: {
    name: "MTGDecks",
    text: text`Collez l’adresse de la page du deck.`,
  },
  mtgtop8: {
    name: "MTGTop8",
    text: text`Collez l’adresse du deck, pas seulement celle de son tournoi.`,
  },
  edhrec: {
    name: "EDHREC",
    text: text`Collez l’adresse d’un commandant. Vous obtenez des cartes qu’EDHREC liste pour lui, pas le deck d’un joueur.`,
  },
  aetherhub: {
    name: "AetherHub",
    text: text`Seule une adresse de son éditeur de deck fonctionne : elle commence par aetherhub.com/Deck/Builder et contient les cartes.`,
  },
  moxfield: {
    name: "Moxfield",
    text: text`Moxfield peut refuser notre demande. Ouvrez alors le deck là-bas, copiez sa liste avec Export, puis collez-la sous ${ui("deck.import.tabText")}.`,
  },
  tappedout: {
    name: "TappedOut",
    text: text`TappedOut bloque ce genre de demande. Copiez la liste depuis la page du deck, puis collez-la sous ${ui("deck.import.tabText")}.`,
  },
};

export const fr: ArticleText = {
  title: "Importer un deck",
  summary:
    "Récupérez un deck depuis une liste collée, un fichier, ou son adresse sur un autre site.",
  checkedOn: "2026-12-27",
  sections: [
    {
      id: "open-the-import",
      title: "Ouvrir l’import",
      blocks: [
        {
          kind: "paragraph",
          text: text`Appuyez sur ${ui("common.nav.import")} en haut de la page. Sur un petit écran, ce bouton est dans le menu. Si un deck est ouvert dans l’éditeur, les cartes le rejoignent. Depuis une autre page, elles vont dans un nouveau deck.`,
        },
        {
          kind: "paragraph",
          text: text`Pas de compte ? Appuyez sur ${ui("landing.start.import")} sur la page d’accueil. Le deck reste alors dans votre navigateur.`,
        },
      ],
    },
    {
      id: "paste-a-list",
      title: "Coller une liste",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Sous ${ui("deck.import.tabText")}, collez votre liste : une carte par ligne, le nombre d’exemplaires d’abord.`,
            text`Appuyez sur ${ui("deck.import.previewDecklist")} et lisez ce qui a été trouvé.`,
            text`Appuyez sur ${ui("deck.import.url.confirmImport")}. Jusque-là, rien ne change dans vos decks.`,
          ],
        },
        { kind: "sample", lines: DECKLIST_SAMPLE },
        {
          kind: "paragraph",
          text: text`Écrivez Commandant (ou Commander) seul sur une ligne, puis votre commandant en dessous. Compagnon, Réserve et À considérer marchent de la même façon. Une ligne peut aussi préciser une édition, comme Sol Ring ci-dessus : le code de l’extension entre parenthèses, puis le numéro de la carte.`,
        },
      ],
    },
    {
      id: "import-a-file",
      title: "Importer un fichier",
      blocks: [
        {
          kind: "paragraph",
          text: text`Appuyez sur ${ui("deck.import.file.choose")}. Votre navigateur lit le fichier ; il ne nous est pas envoyé. Vous pouvez choisir jusqu’à ${fact("maxFiles")} fichiers de ${fact("maxFileMegabytes")} Mo chacun, pour ${fact("maxLines")} lignes en tout.`,
        },
        { kind: "entries", entries: Object.values(FILES) },
      ],
    },
    {
      id: "import-from-another-site",
      title: "Importer depuis un autre site",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Vérifiez que le deck est public sur son site.`,
            text`Choisissez ${ui("deck.import.tabUrl")}, collez l’adresse du deck et appuyez sur ${ui("deck.import.import")}.`,
            text`Lisez l’aperçu, puis appuyez sur ${ui("deck.import.url.confirmImport")}.`,
          ],
        },
        { kind: "entries", entries: Object.values(SITES) },
      ],
    },
    {
      id: "a-card-is-missing",
      title: "Il manque une carte",
      blocks: [
        {
          kind: "paragraph",
          text: text`L’import nomme les lignes qu’il n’a pas trouvées. Pour une liste collée, il propose parfois une carte au nom proche : appuyez dessus pour la prendre. Quand le site est en français, une liste collée peut aussi contenir des noms de cartes en français.`,
        },
      ],
    },
  ],
};
