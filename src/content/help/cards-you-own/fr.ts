/**
 * The cards a player owns, in French. How to change it: `../articles.ts`.
 *
 * @module content/help/cards-you-own/fr
 */
import type { ArticleText } from "@/lib/help/article";
import { term, text, ui } from "@/lib/help/rich-text";

export const fr: ArticleText = {
  title: "Les cartes que vous possédez",
  summary:
    "Listez vos cartes une fois, puis voyez dans chaque deck celles que vous avez et celles qui manquent.",
  checkedOn: "2026-12-29",
  sections: [
    {
      id: "add-your-cards",
      title: "Ajouter vos cartes",
      blocks: [
        {
          kind: "paragraph",
          text: text`La collection fait partie de votre compte : connectez-vous d’abord.`,
        },
        {
          kind: "steps",
          items: [
            text`Ouvrez ${ui("common.nav.collection")} et appuyez sur ${ui("collection.dialog.trigger")}.`,
            text`Cherchez la carte et choisissez-la.`,
            text`Indiquez le nombre d’exemplaires, leur état et s’ils sont foil, puis appuyez sur ${ui("collection.dialog.submit")}.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`Dans l’éditeur, quand les résultats de recherche sont des images, ${ui("collection.quickAdd.own")} sur une carte ajoute un exemplaire non foil.`,
        },
      ],
    },
    {
      id: "import-your-collection",
      title: "Importer votre collection",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Dans l’application qui contient votre collection, exportez-la en fichier CSV. Nous reconnaissons les fichiers de ManaBox, Moxfield, Archidekt et Deckbox.`,
            text`Ouvrez ${ui("common.nav.collection")}, appuyez sur ${ui("collection.import.trigger")} et choisissez le fichier.`,
            text`Vérifiez ce que contient chaque colonne. Le fichier d’une autre application convient aussi, une fois que vous avez dit ce que sont ses colonnes.`,
            text`Lisez l’aperçu, choisissez ${ui("collection.import.preview.mode.replace")} ou ${ui("collection.import.preview.mode.add")}, puis confirmez. Rien n’est enregistré avant.`,
          ],
        },
      ],
    },
    {
      id: "what-counts-as-owned",
      title: "Ce qui compte comme possédé",
      blocks: [
        {
          kind: "list",
          items: [
            text`Dans un deck, seule la même ${term("printing", "édition")} compte, foil ou non. Si vous possédez la carte dans une autre extension, le deck indique quand même que celle-ci est ${term("missing", "manquante")}.`,
            text`Un exemplaire compte même si un autre de vos decks l’utilise. Le deck dit alors combien de vos exemplaires sont libres.`,
            text`Dans les filtres de recherche, ${ui("search.filters.collectionOnly")} accepte une carte dans n’importe quelle édition que vous possédez.`,
          ],
        },
      ],
    },
    {
      id: "read-your-deck",
      title: "Le lire dans votre deck",
      blocks: [
        {
          kind: "paragraph",
          text: text`Dans un deck affiché en liste, une carte indique ${ui("collection.ownership.owned")} quand vous avez tous les exemplaires qu’il lui faut, ou ${ui("collection.ownership.buy")} sinon. Les terrains de base n’indiquent rien. ${ui("builder.collectionToggle.label")}, dans les options d’affichage du deck, cache ces mots ou les montre de nouveau.`,
        },
      ],
    },
    {
      id: "find-what-is-missing",
      title: "Trouver ce qui manque",
      blocks: [
        {
          kind: "paragraph",
          text: text`À côté du deck, ${ui("collection.deckPanel.title")} compte les exemplaires que vous possédez et ceux qui vous manquent. Sur un téléphone, appuyez sur ${ui("builder.phoneToolbar.more")}, puis sur ${ui("builder.phoneToolbar.statistics")}. Le commandant et le deck principal comptent. Les terrains de base, la réserve et les cartes que vous considérez ne comptent pas.`,
        },
        {
          kind: "list",
          items: [
            text`La liste d’achats qui s’y trouve nomme chaque carte manquante. ${ui("deck.buyList.proxyNow")} et ${ui("deck.buyList.buyLater")} mettent une carte de côté sans l’ajouter à votre collection.`,
            text`${ui("collection.deckPanel.markAllOwned")} ajoute tous les exemplaires manquants à votre collection.`,
            text`Pour tous vos decks à la fois, ouvrez ${ui("common.nav.collection")} et lisez ${ui("collection.acquisitionPlan.title")}.`,
          ],
        },
      ],
    },
    {
      id: "keep-a-wanted-list",
      title: "Tenir la liste des cartes que vous voulez",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Ouvrez ${ui("common.nav.collection")}, puis ${ui("collection.wanted.title")}, et appuyez sur ${ui("collection.wanted.add")}.`,
            text`Cherchez la carte et choisissez-la. Indiquez combien d’exemplaires vous voulez, à quel point vous la voulez, et l’édition, la finition, la langue et l’état qui vous conviennent.`,
            text`Appuyez sur ${ui("collection.wanted.form.add")}.`,
          ],
        },
        {
          kind: "list",
          items: [
            text`Quand vous choisissez l’édition d’une carte, ${ui("card.printing.want.action")} met cette édition exacte dans la liste.`,
            text`Pour ajouter beaucoup de cartes d’un coup, appuyez sur ${ui("collection.wanted.paste.open")} : une carte par ligne, 200 lignes à la fois. Vous voyez ce qui sera ajouté, et les lignes qui n’ont pas pu être lues, avant tout enregistrement.`,
            text`${ui("collection.wanted.fill.open")} cherche les cartes qu’il faut à vos decks et que vous n’avez pas. Vous choisissez les decks et les cartes avant tout enregistrement. Recommencez plus tard pour mettre ces cartes à jour : une carte que vous avez ajoutée ou modifiée vous-même ne change jamais.`,
            text`${ui("collection.wanted.export.open")} donne toute la liste en texte. Le texte garde les cartes, les exemplaires, les éditions précises et le foil ou foil gravé, mais pas la langue, l’état ni les autres choix.`,
            text`La première carte est la dernière que vous avez ajoutée. Rangez les cartes dans l’ordre qui vous plaît. Une carte retirée par erreur revient avec ${ui("collection.wanted.undo")}, jusqu’à ce que vous en retiriez une autre ou quittiez la page.`,
            text`Personne d’autre ne voit cette liste, sauf si vous appuyez sur ${ui("collection.wanted.giftLink.open")} et activez un lien. Ceux qui ont ce lien voient les cartes ouvertes aux cadeaux, jamais votre nom. Vous pouvez remplacer le lien ou le désactiver : l’ancien cesse aussitôt de fonctionner.`,
            text`Ceux qui ont votre lien peuvent réserver une carte sans compte, pour que vous ne la receviez pas deux fois. Tant que vous êtes connecté, nous ne vous disons jamais ce qui est réservé. Si le lien est arrivé chez les mauvaises personnes, remplacez-le, puis appuyez sur ${ui("collection.wanted.giftLink.clear")}.`,
          ],
        },
      ],
    },
  ],
};
