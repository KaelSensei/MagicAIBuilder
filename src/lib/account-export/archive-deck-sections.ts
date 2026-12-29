/**
 * The deckbuilding sections of the account archive: decks with their cards,
 * snapshots, change sets, builds and plain text, folders, and card packages (I-38 requirement 7.1
 * and 7.2).
 *
 * Identity context, pure. Every field is copied by name, never spread from a
 * row, so the archive holds exactly what `archive-schema.ts` publishes.
 *
 * @module account-export/archive-deck-sections
 */
import type { AccountArchive } from "./archive-schema";
import type { AccountRows, RowOf } from "./account-row-selects";
import { buildOf } from "./archive-builds";
import { printingRuleOf } from "./archive-printing-rule";
import { deckPlainText } from "./deck-plain-text";
import { snapshotCardCopies } from "@/lib/deck/snapshot-card-count";

/** @returns the rows grouped by the id of the row that owns them */
function groupBy<Item>(
  items: readonly Item[],
  keyOf: (item: Item) => string
): ReadonlyMap<string, readonly Item[]> {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

/**
 * @param rows - The account's rows; reads its decks and what belongs to them.
 * @returns Each deck with its cards, snapshots, change sets, builds and plain-text list.
 */
export function decksOf(rows: AccountRows): AccountArchive["decks"] {
  const cardsByDeck = groupBy(rows.deckCards, (card) => card.deckId);
  const snapshotsByDeck = groupBy(rows.snapshots, (shot) => shot.deckId);
  const changeSetsByDeck = groupBy(rows.changeSets, (set) => set.deckId);
  const buildsByDeck = groupBy(rows.deckBuilds, (build) => build.deckId);
  const changesByBuild = groupBy(
    rows.deckBuildChanges,
    (change) => change.buildId
  );
  const ruleByDeck = new Map(
    rows.deckPrintingRules.map((rule) => [rule.deckId, rule])
  );
  return rows.decks.map((deck) => {
    const cards = cardsByDeck.get(deck.id) ?? [];
    const ownRule = ruleByDeck.get(deck.id);
    return {
      id: deck.id,
      name: deck.name,
      description: deck.description,
      tags: [...deck.tags],
      format: deck.format,
      targetBracket: deck.targetBracket,
      manualBracket: deck.manualBracket,
      budget: deck.budget,
      pairingType: deck.pairingType,
      isPublic: deck.isPublic,
      shareEnabled: deck.shareEnabled,
      seekingFeedback: deck.seekingFeedback,
      feedbackQuestion: deck.feedbackQuestion,
      isAIGenerated: deck.isAIGenerated,
      forkedFromDeckId: deck.forkedFromDeckId,
      forkedFromDeckName: deck.forkedFromDeckName,
      forkedFromUserName: deck.forkedFromUserName,
      folderId: deck.folderId,
      theme: deck.theme,
      printingRule: ownRule ? printingRuleOf(ownRule) : null,
      createdAt: deck.createdAt.toISOString(),
      updatedAt: deck.updatedAt.toISOString(),
      cards: cards.map(deckCardOf),
      snapshots: (snapshotsByDeck.get(deck.id) ?? []).map(snapshotOf),
      changeSets: (changeSetsByDeck.get(deck.id) ?? []).map(changeSetOf),
      builds: (buildsByDeck.get(deck.id) ?? []).map((build) =>
        buildOf(build, changesByBuild.get(build.id) ?? [])
      ),
      plainText: deckPlainText(cards, deck.format),
    };
  });
}

function deckCardOf(
  card: RowOf<"deckCards">
): AccountArchive["decks"][number]["cards"][number] {
  return {
    scryfallId: card.scryfallId,
    name: card.name,
    quantity: card.quantity,
    zone: card.zone,
    category: card.category,
    isCommander: card.isCommander,
    isPartner: card.isPartner,
    notes: card.notes,
    printingSource: card.printingSource,
  };
}

/**
 * @param snapshot - One stored snapshot of the deck.
 * @returns The snapshot as the archive carries it; `cardCount` counts its
 *   card list as the history list does (`snapshotCardCopies`), so a snapshot
 *   saved when the column held its row count exports its copies.
 */
function snapshotOf(
  snapshot: RowOf<"snapshots">
): AccountArchive["decks"][number]["snapshots"][number] {
  return {
    id: snapshot.id,
    name: snapshot.name,
    commander: snapshot.commander,
    cardCount: snapshotCardCopies(snapshot.deckId, snapshot),
    cardList: snapshot.cardList,
    createdAt: snapshot.createdAt.toISOString(),
  };
}

function changeSetOf(
  row: RowOf<"changeSets">
): AccountArchive["decks"][number]["changeSets"][number] {
  return {
    id: row.id,
    kind: row.kind,
    appliedAt: row.appliedAt.toISOString(),
    revertedAt: row.revertedAt?.toISOString() ?? null,
    beforeSnapshotId: row.beforeSnapshotId,
    changeSet: row.changeSet,
  };
}

/** @returns a deck folder or a public deck folder, which share their columns */
export function folderOf(
  folder: RowOf<"deckFolders">
): AccountArchive["deckFolders"][number] {
  return {
    id: folder.id,
    name: folder.name,
    createdAt: folder.createdAt.toISOString(),
    updatedAt: folder.updatedAt.toISOString(),
  };
}

/**
 * @param rows - The account's rows; reads its packages and their cards.
 * @returns Each card package the account authored, with its cards.
 */
export function cardPackagesOf(
  rows: AccountRows
): AccountArchive["cardPackages"] {
  const cardsByPackage = groupBy(rows.packageCards, (card) => card.packageId);
  return rows.cardPackages.map((cardPackage) => ({
    id: cardPackage.id,
    name: cardPackage.name,
    description: cardPackage.description,
    category: cardPackage.category,
    isPublic: cardPackage.isPublic,
    createdAt: cardPackage.createdAt.toISOString(),
    updatedAt: cardPackage.updatedAt.toISOString(),
    cards: (cardsByPackage.get(cardPackage.id) ?? []).map((card) => ({
      scryfallId: card.scryfallId,
      name: card.name,
      quantity: card.quantity,
    })),
  }));
}
