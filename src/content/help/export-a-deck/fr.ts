/**
 * Exporting a deck, in French. How to change it: `../articles.ts`.
 *
 * @module content/help/export-a-deck/fr
 */
import type { ExportTarget } from "@/lib/deck/exports/contract";
import type { ArticleText, Entry } from "@/lib/help/article";
import { term, text, ui, type RichText } from "@/lib/help/rich-text";

/** One entry per export the dialog offers, in its order: a new one does not compile without its entry (I-64 1.7). */
const DESTINATIONS: Readonly<Record<ExportTarget, Entry<RichText>>> = {
  moxfield: {
    name: "Moxfield",
    text: text`Toutes les parties du deck.`,
  },
  arena: {
    name: "MTG Arena",
    text: text`Sans les cartes À considérer. Un deck avec un commandant laisse aussi sa réserve de côté.`,
  },
  mtgo: {
    name: "MTGO",
    text: text`Un fichier .dek, sans les cartes À considérer.`,
  },
  cockatrice: {
    name: "Cockatrice",
    text: text`Un fichier .cod, avec votre commandant dans le deck principal. Cochez une case pour ajouter les cartes À considérer ou la description du deck.`,
  },
  xmage: {
    name: "XMage",
    text: text`Un fichier .dck à télécharger, sans les cartes À considérer. Un deck avec un commandant laisse aussi sa réserve de côté.`,
  },
  forge: {
    name: "Forge",
    text: text`Un fichier .dck, sans les cartes À considérer.`,
  },
  tts: {
    name: "Tabletop Simulator",
    text: text`Un fichier à télécharger et à mettre dans le dossier Saved Objects du jeu. Cochez une case pour ajouter la réserve ou les cartes À considérer.`,
  },
  tabletext: {
    name: "TableCommander",
    text: text`Sans les cartes À considérer. Cochez une case pour ajouter la réserve.`,
  },
  tappedout: {
    name: "TappedOut",
    text: text`Sans le compagnon, la réserve ni les cartes À considérer.`,
  },
  archidekt: {
    name: "Archidekt",
    text: text`Toutes les parties du deck, sauf le compagnon.`,
  },
  goldfish: {
    name: "MTGGoldfish",
    text: text`Sans le compagnon, la réserve ni les cartes À considérer.`,
  },
  edhrec: {
    name: "EDHREC",
    text: text`Pour les decks avec un commandant. Sans le compagnon, la réserve ni les cartes À considérer.`,
  },
  plaintext: {
    name: "Texte brut",
    text: text`Toutes les parties du deck, avec vos notes sur les cartes. Notre propre import sait le relire.`,
  },
};

export const fr: ArticleText = {
  title: "Exporter un deck",
  summary:
    "Copiez votre liste pour un autre site, téléchargez un fichier pour un logiciel de jeu, ou imprimez votre deck.",
  checkedOn: "2026-12-27",
  sections: [
    {
      id: "copy-or-download",
      title: "Copier ou télécharger la liste",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Ouvrez votre deck et appuyez sur ${ui("builder.actionLabels.export")}. Sur un téléphone, le bouton ne montre que son icône.`,
            text`Trouvez le site ou le logiciel que vous voulez.`,
            text`Copiez la liste, ou téléchargez le fichier. Les fichiers pour XMage et Tabletop Simulator peuvent seulement être téléchargés.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`Vous n’avez pas besoin de compte. Un deck qui a d’autres configurations exporte sa configuration principale.`,
        },
      ],
    },
    {
      id: "what-each-one-holds",
      title: "Ce que chacun contient",
      blocks: [
        {
          kind: "paragraph",
          text: text`Tous les sites n’ont pas de place pour les cartes ${term("considering", "À considérer")}, une réserve ou un compagnon. La fenêtre d’export nomme chaque carte laissée de côté ou déplacée, avant que vous copiiez.`,
        },
        { kind: "entries", entries: Object.values(DESTINATIONS) },
        {
          kind: "paragraph",
          text: text`Pour les logiciels qui servent à jouer en ligne, la fenêtre dit aussi quand nous n’avons pas testé notre fichier dans le logiciel lui-même.`,
        },
      ],
    },
    {
      id: "someone-else-s-deck",
      title: "Exporter le deck de quelqu’un d’autre",
      blocks: [
        {
          kind: "paragraph",
          text: text`Appuyez sur ${ui("deck.export.open")} sur la page d’un deck public ou d’un deck partagé par lien. Un lien de partage ne dit pas quelles éditions le deck utilise : les fichiers qui en ont besoin n’y sont pas proposés. La fenêtre les nomme.`,
        },
      ],
    },
    {
      id: "print-your-deck",
      title: "Imprimer votre deck",
      blocks: [
        {
          kind: "list",
          items: [
            text`${ui("deck.export.registrationSheet.print")} donne une feuille à remplir pour un tournoi.`,
            text`${ui("deck.export.proxySheets")} ouvre des pages d’images de cartes, prêtes à imprimer, dans une nouvelle fenêtre. Votre navigateur peut vous demander de l’autoriser.`,
            text`${ui("deck.export.spokenText.download")} enregistre une page facile à écouter : un titre pour chaque carte, et les coûts de mana en mots.`,
          ],
        },
      ],
    },
  ],
};
