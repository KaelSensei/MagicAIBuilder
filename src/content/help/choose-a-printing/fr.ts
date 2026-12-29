/**
 * Choosing a card's printing, in French. How to change it: `../articles.ts`.
 *
 * @module content/help/choose-a-printing/fr
 */
import type { ArticleText } from "@/lib/help/article";
import { link, term, text, ui, type RichText } from "@/lib/help/rich-text";
import type { PrintingOrder } from "@/lib/printing/printing-rule";

/** One line per order a rule can have: a new order does not compile without one. */
const ORDERS: Readonly<Record<PrintingOrder["kind"], RichText>> = {
  newest: text`l’édition la plus récente ;`,
  oldest: text`l’édition d’origine ;`,
  cheapest: text`l’édition la moins chère, en dollars américains ;`,
  bling: text`une version spéciale, par exemple sans bordure ou pleine illustration ;`,
  frame: text`un cadre que vous préférez, par exemple l’ancien.`,
};

export const fr: ArticleText = {
  title: "Choisir l’édition d’une carte",
  summary:
    "Changez l’édition d’une carte, épinglez celle que vous voulez toujours, ou enregistrez une règle qui choisit pour les cartes que vous ajoutez.",
  checkedOn: "2026-12-28",
  sections: [
    {
      id: "change-one-card",
      title: "Changer une carte",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Ouvrez votre deck. Si les cartes sont des images, appuyez sur la carte. Dans la liste, appuyez sur le bouton en forme d’image de sa ligne ; sur un téléphone, appuyez d’abord sur la flèche au bout de la ligne.`,
            text`Comparez les ${term("printing", "éditions")} : chacune montre son extension, son numéro et son prix. Celles que vous possédez viennent en premier, et ${ui("card.ownedPrintingsOnly")} cache les autres.`,
            text`Appuyez sur celle que vous voulez. Le nombre d’exemplaires et votre note restent.`,
          ],
        },
      ],
    },
    {
      id: "save-a-rule",
      title: "Enregistrer une règle",
      blocks: [
        {
          kind: "paragraph",
          text: text`Une règle vous évite de choisir à chaque fois. Elle fait partie de votre compte : connectez-vous d’abord. Ouvrez ${link("/settings/printings", "votre règle d’édition")}, ou appuyez sur ${ui("settings.printings.open")} dans la page ${ui("auth.userMenu.account")}. Dites ensuite ce que vous voulez en premier :`,
        },
        { kind: "list", items: Object.values(ORDERS) },
        {
          kind: "paragraph",
          text: text`Vous pouvez écarter Universes Beyond, Secret Lair, The List et les cartes promotionnelles. Une carte qui n’existe nulle part ailleurs reçoit quand même une édition. Cochez ${ui("settings.printings.fields.ownedFirst")} pour utiliser vos exemplaires, puis appuyez sur ${ui("settings.printings.save")}.`,
        },
      ],
    },
    {
      id: "what-the-rule-does",
      title: "Ce que fait la règle",
      blocks: [
        {
          kind: "list",
          items: [
            text`Une fois enregistrée, elle choisit l’édition d’une carte que vous ajoutez par son seul nom.`,
            text`Elle ne remplace pas une édition que vous avez choisie, ou qu’une liste précise, sauf si vous demandez à l’import de suivre votre règle pour chaque carte.`,
            text`Quand vous choisissez une édition pour un deck, ${ui("card.printing.rulePick")} signale celle qu’elle prendrait.`,
            text`Un deck peut suivre sa propre règle à la place : ouvrez-le et appuyez sur ${ui("deck.ownPrintingRule.title")}, sous son prix dans les statistiques.`,
            text`Les cartes que l’IA propose la suivent aussi. Le prix affiché est celui de l’édition que vous recevez, et l’app vous prévient quand il dépasse votre limite par carte ou n’est pas connu.`,
            text`Elle ne touche pas aux cartes déjà dans vos decks.`,
          ],
        },
      ],
    },
    {
      id: "pin-a-printing",
      title: "Épingler une édition",
      blocks: [
        {
          kind: "list",
          items: [
            text`Quand vous choisissez une édition pour un deck, appuyez sur ${ui("card.printing.pin")} sous celle que vous voulez. Vous la recevez alors chaque fois que vous ajoutez cette carte à un deck par son seul nom.`,
            text`Une épingle passe avant votre règle et avant les exemplaires que vous possédez. Elle fonctionne sans règle, et il faut un compte.`,
            text`Elle ne touche pas aux cartes déjà dans vos decks.`,
            text`Vos épingles sont dans ${link("/settings/printings", "la page de votre règle")}, sous ${ui("settings.printings.pins.heading")}. Appuyez sur ${ui("settings.printings.pins.remove")} à côté de l’une d’elles pour l’enlever.`,
          ],
        },
      ],
    },
    {
      id: "apply-it-to-a-deck",
      title: "L’appliquer à un deck existant",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Ouvrez le deck et appuyez sur ${ui("deck.printingRule.title")}, sous son prix dans les statistiques.`,
            text`Lisez la liste des changements et décochez les cartes à garder telles quelles.`,
            text`Confirmez. Pour revenir en arrière, appuyez sur ${ui("deck.printingRule.undo.button")}.`,
          ],
        },
      ],
    },
  ],
};
