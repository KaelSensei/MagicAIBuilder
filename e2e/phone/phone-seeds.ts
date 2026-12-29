/**
 * The data the phone gate's pages show, seeded through the app's own API: long
 * names, so a name too long for 360 px shows in the check (I-117).
 *
 * @module e2e/phone/phone-seeds
 */
import type { APIRequestContext } from "@playwright/test";
import type { SeededCollection, SeededDecks } from "../fixtures";
import {
  getThroughApi,
  publishDeckThroughApi,
  setCommanderThroughApi,
  type DeckSeed,
} from "../helpers";

/** What a page whose address depends on its data seeds that data with. */
export interface PhonePageSeeds {
  readonly request: APIRequestContext;
  /** Decks created here are deleted after the test. */
  readonly seededDeck: SeededDecks;
  /** Collection rows added here are deleted after the test. */
  readonly seededCollection: SeededCollection;
}

/**
 * The deck behind the public deck's page and the table views: a long deck
 * name, a commander, which stands beside the page's actions and narrows them,
 * a card name that is one long word, and a count of two digits.
 */
export const LONG_NAMES_DECK: DeckSeed = {
  name: "Phone Gate Table View of a Deck With a Long Name",
  cards: [
    {
      scryfallId: "00000000-0000-4000-8000-000000000621",
      name: "Rograkh, Son of Rohgahh",
      category: "commander",
      isCommander: true,
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000622",
      name: "Asmoranomardicadaistinaculdacar",
      category: "creature",
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000623",
      name: "Mountain",
      typeLine: "Basic Land — Mountain",
      category: "land",
      quantity: 35,
    },
  ],
};

/** Seeds {@link LONG_NAMES_DECK} and makes it public. */
export async function seedPublishedDeck({
  request,
  seededDeck,
}: Pick<PhonePageSeeds, "request" | "seededDeck">): Promise<string> {
  const deckId = await seededDeck.create(LONG_NAMES_DECK);
  await publishDeckThroughApi(request, deckId);
  return deckId;
}

/** Seeds two public decks of one commander, so the page also offers to compare them. */
export async function seedCommanderListing(
  seeds: PhonePageSeeds
): Promise<string> {
  for (const deckId of [
    await seedPublishedDeck(seeds),
    await seedPublishedDeck(seeds),
  ]) {
    await setCommanderThroughApi(
      seeds.request,
      deckId,
      "Rograkh, Son of Rohgahh"
    );
  }
  return "/commanders/rograkh-son-of-rohgahh/decks";
}

/** The folder of the saved decks page: one long word, which has to wrap. */
const SAVED_FOLDER = "Phone Gate Kommandeursturnierdeckzusammenstellungen";

const SAVED_FOLDERS_API = "/api/community/deck-folders";

/** Removes the gate's folder of saved decks, if a run left one. */
export async function removeSavedFolder(
  request: APIRequestContext
): Promise<void> {
  const library: {
    readonly folders: readonly { readonly id: string; readonly name: string }[];
  } = await (await getThroughApi(request, SAVED_FOLDERS_API)).json();
  for (const { id, name } of library.folders) {
    if (name === SAVED_FOLDER)
      await request.delete(`${SAVED_FOLDERS_API}/${id}`);
  }
}

/** Seeds a public deck saved in a folder. */
export async function seedSavedDeck(seeds: PhonePageSeeds): Promise<string> {
  const { request } = seeds;
  await removeSavedFolder(request);
  const deckId = await seedPublishedDeck(seeds);
  const folder: { readonly id: string } = await (
    await request.post(SAVED_FOLDERS_API, { data: { name: SAVED_FOLDER } })
  ).json();
  const saved = await request.post(`/api/community/decks/${deckId}/save`, {
    data: { folderId: folder.id },
  });
  if (!saved.ok()) throw new Error(`save failed: ${saved.status()}`);
  return "/saved-decks";
}

/**
 * Seeds a deck with two free slots and three owned cards for them. The cards
 * are in the Scryfall stand-in's recorded answers.
 */
export async function seedDeckToComplete({
  seededDeck,
  seededCollection,
}: PhonePageSeeds): Promise<string> {
  for (const card of [
    { scryfallId: "fc817e07-c1f3-469f-9cf7-0945dea7400f", name: "Sol Ring" },
    {
      scryfallId: "daafd816-f7c1-4630-9e5c-a1e5db570a35",
      name: "Solemn Simulacrum",
    },
    {
      scryfallId: "4f616706-ec97-4923-bb1e-11a69fbaa1f8",
      name: "Counterspell",
    },
  ]) {
    await seededCollection.add(card);
  }
  const deckId = await seededDeck.create({
    name: LONG_NAMES_DECK.name,
    cards: [
      {
        scryfallId: "1be3ed47-072e-481a-b3d9-dc232ac4b24f",
        name: "Talrand, Sky Summoner",
        typeLine: "Legendary Creature — Merfolk Wizard",
        category: "commander",
        colorIdentity: ["U"],
        cmc: 4,
        isCommander: true,
      },
      {
        scryfallId: "1335d293-3dd2-4f13-bd2c-22181f4528ee",
        name: "Island",
        typeLine: "Basic Land — Island",
        category: "land",
        quantity: 97,
      },
    ],
  });
  return `/decks/${deckId}/complete`;
}

const WANTED_API = "/api/wishlist/items";

/**
 * The longest a row of the wanted list gets: a card with two faces and every choice made, and an
 * exact printing. The stand-in's recorded cards, as the server reads each printing from Scryfall.
 */
const WANTED_CARDS = [
  {
    scryfallId: "228e551e-023a-4c9a-8f32-58dae6ffdf7f",
    quantity: 12,
    strictness: "set",
    finish: "nonfoil",
    language: "pt",
    minCondition: "MP",
    priority: "high",
    forTrade: true,
  },
  {
    scryfallId: "409f9b88-f03e-40b6-9883-68c14c37c0de",
    strictness: "exact",
  },
] as const;

/** Empties the wanted list of the gate's player. */
export async function clearWantedList(
  request: APIRequestContext
): Promise<void> {
  const list: {
    readonly rows: readonly { readonly item: { readonly id: string } }[];
  } = await (await getThroughApi(request, WANTED_API)).json();
  for (const { item } of list.rows) {
    const removed = await request.delete(`${WANTED_API}/${item.id}`);
    if (!removed.ok()) throw new Error(`wanted card kept: ${removed.status()}`);
  }
}

/** Seeds {@link WANTED_CARDS}, from a clean slate. */
export async function seedWantedList(
  request: APIRequestContext
): Promise<void> {
  await clearWantedList(request);
  for (const card of WANTED_CARDS) {
    const added = await request.post(WANTED_API, { data: card });
    if (!added.ok()) throw new Error(`wanted card: ${added.status()}`);
  }
}

/** The project of the two project pages: one long word, which has to wrap. */
const PROJECT_NAME = "Phone Gate Kommandeursturnierdeckzusammenstellungen";

const PROJECTS_API = "/api/projects";

/** Removes the gate's deck projects, if a run left one. */
export async function removeDeckProjects(
  request: APIRequestContext
): Promise<void> {
  const list: {
    readonly projects: readonly {
      readonly id: string;
      readonly name: string;
    }[];
  } = await (await getThroughApi(request, PROJECTS_API)).json();
  for (const { id, name } of list.projects) {
    if (name === PROJECT_NAME) await request.delete(`${PROJECTS_API}/${id}`);
  }
}

/** Seeds a project with a long deck name in a slot and another slot skipped; answers its address. */
export async function seedDeckProject({
  request,
  seededDeck,
}: PhonePageSeeds): Promise<string> {
  await removeDeckProjects(request);
  await seededDeck.create(LONG_NAMES_DECK);
  const created = await request.post(PROJECTS_API, {
    data: { name: PROJECT_NAME, template: "identities32" },
  });
  if (!created.ok()) throw new Error(`project failed: ${created.status()}`);
  const { id }: { readonly id: string } = await created.json();
  const skipped = await request.patch(`${PROJECTS_API}/${id}/slots/WU`, {
    data: { kind: "skip", skipped: true },
  });
  if (!skipped.ok()) throw new Error(`skip failed: ${skipped.status()}`);
  return `/projects/${id}`;
}

/**
 * Seeds {@link WANTED_CARDS} and turns their gift link on.
 *
 * @returns the path of the gift page, without a locale
 */
export async function seedGiftPage(
  request: APIRequestContext
): Promise<string> {
  await seedWantedList(request);
  const opened = await request.put("/api/wishlist/settings", {
    data: { action: "open" },
  });
  if (!opened.ok()) throw new Error(`gift link: ${opened.status()}`);
  const { link }: { readonly link: { readonly token: string } } =
    await opened.json();
  return `/wishlist/${link.token}`;
}
