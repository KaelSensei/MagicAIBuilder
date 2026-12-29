/**
 * What the tests of the project pages share: our routes answered by the real handlers on an
 * in-memory store, and Scryfall's search by two cards (I-113 slice 2).
 *
 * @module test/deck-project-server
 */
import { http, HttpResponse } from "msw";
import {
  projectHandlers,
  projectsHandlers,
  projectSlotHandlers,
} from "@/app/api/projects/project-handlers";
import {
  makeDeckProjects,
  type DeckProjects,
} from "@/lib/deck/projects/deck-projects";
import type { OwnedDeck } from "@/lib/deck/projects/project-decks";
import type { ProjectTemplate } from "@/lib/deck/project-templates";
import { inMemoryDeckProjectStore } from "@/lib/deck/projects/testing/in-memory-deck-project-store";
import {
  anOwnedDeck,
  inMemoryProjectCommanders,
  inMemoryProjectDecks,
} from "@/lib/deck/projects/testing/in-memory-project-decks";
import { aScryfallCard } from "@/test/builders/scryfall";

const id = (nth: number) =>
  `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`;

export const TALRAND = aScryfallCard({
  id: id(1),
  oracle_id: id(11),
  name: "Talrand, Sky Summoner",
  type_line: "Legendary Creature — Merfolk Wizard",
  color_identity: ["U"],
});
export const KRENKO = aScryfallCard({
  id: id(2),
  oracle_id: id(12),
  name: "Krenko, Mob Boss",
  type_line: "Legendary Creature — Goblin Warrior",
  color_identity: ["R"],
});

export const SKIES = anOwnedDeck({
  deckId: "skies",
  name: "Skies",
  createdAt: new Date("2026-01-10T00:00:00Z"),
});
export const BLINK = anOwnedDeck({
  deckId: "blink",
  name: "Blink",
  createdAt: new Date("2026-05-10T00:00:00Z"),
});

const allow = async () => ({ allowed: true }) as const;

/** The server of one test: Ana's decks and projects. */
export interface ProjectServer {
  readonly projects: DeckProjects;
  /** Ana's decks from now on. */
  readonly give: (decks: readonly OwnedDeck[]) => void;
  /** @returns the id of a new project of hers */
  readonly seed: (template?: ProjectTemplate, name?: string) => Promise<string>;
}

/** @returns a server where Ana has two white-blue decks and no project */
export function projectServer(): ProjectServer {
  let owned: readonly OwnedDeck[] = [SKIES, BLINK];
  const projects = makeDeckProjects({
    store: inMemoryDeckProjectStore().store,
    decks: inMemoryProjectDecks(() => owned),
    commanders: inMemoryProjectCommanders([TALRAND, KRENKO]),
  });
  return {
    projects,
    give(decks) {
      owned = decks;
    },
    async seed(template = "pairs10", name = "One of each") {
      const created = await projects.create("ana", { name, template });
      if (created === null) throw new Error("the project was refused");
      return created;
    },
  };
}

/** The MSW handlers over the server `current` gives at each request. */
export function projectMswHandlers(current: () => ProjectServer) {
  const ports = () => ({
    requireAuth: async () => ({
      session: {
        user: {
          id: "ana",
          createdAt: new Date("2026-12-25T09:00:00.000Z"),
          onboardingDone: true,
        },
      },
    }),
    projects: current().projects,
    spendRead: allow,
    spendEdit: allow,
    spendPlan: allow,
  });
  const at = (projectId: unknown, key: unknown = "") => ({
    params: Promise.resolve({ id: String(projectId), key: String(key) }),
  });
  return [
    http.get("*/api/projects", () => projectsHandlers(ports()).GET()),
    http.post("*/api/projects", ({ request }) =>
      projectsHandlers(ports()).POST(request)
    ),
    http.get("*/api/projects/:id", ({ request, params }) =>
      projectHandlers(ports()).GET(request, at(params.id))
    ),
    http.patch("*/api/projects/:id", ({ request, params }) =>
      projectHandlers(ports()).PATCH(request, at(params.id))
    ),
    http.delete("*/api/projects/:id", ({ request, params }) =>
      projectHandlers(ports()).DELETE(request, at(params.id))
    ),
    http.patch("*/api/projects/:id/slots/:key", ({ request, params }) =>
      projectSlotHandlers(ports()).PATCH(request, at(params.id, params.key))
    ),
    // The shared cache does not answer: the search then reaches Scryfall.
    http.get(
      "*/api/cache/:table",
      () => new HttpResponse(null, { status: 404 })
    ),
    http.get("https://api.scryfall.com/cards/search", () =>
      HttpResponse.json({
        object: "list",
        total_cards: 2,
        has_more: false,
        data: [TALRAND, KRENKO],
      })
    ),
  ];
}
