/**
 * The checklist of a project (I-113 4.3): what the player prints and downloads from its page.
 *
 * Sociable: the real page, its dialog, the hook, the requests and the catalogs, on the real handlers
 * over an in-memory store. The printer and the file link are doubles.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { OwnedDeck } from "@/lib/deck/projects/project-decks";
import { AppRouter } from "@/test/app-router";
import {
  projectMswHandlers,
  projectServer,
  SKIES,
  TALRAND,
  type ProjectServer,
} from "@/test/deck-project-server";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { checklistCode } from "./ChecklistButton";
import { ProjectPageClient } from "./ProjectPageClient";

const RATS: OwnedDeck = {
  ...SKIES,
  deckId: "rats",
  name: "Rats",
  colorIdentity: ["U", "B"],
};

let server: ProjectServer;
setupMsw(...projectMswHandlers(() => server));
beforeAll(() => checklistCode.load());
beforeEach(() => {
  server = projectServer();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** What reached the printer, as pages: jsdom has no print dialog. */
function catchPrints(): readonly Document[] {
  const printed: Document[] = [];
  const append = document.body.append.bind(document.body);
  vi.spyOn(document.body, "append").mockImplementation((...nodes) => {
    append(...nodes);
    for (const node of nodes) {
      if (!(node instanceof HTMLIFrameElement) || !node.contentWindow) continue;
      node.contentWindow.focus = () => undefined;
      node.contentWindow.print = () => {
        if (node.contentDocument) printed.push(node.contentDocument);
      };
    }
  });
  return printed;
}
/** Every file the page saves, by its name: jsdom has no object URLs and follows no download. */
function catchFiles(): ReadonlyMap<string, Blob> {
  const saved = new Map<string, Blob>();
  let last = new Blob();
  URL.createObjectURL = (file) => {
    if (file instanceof Blob) last = file;
    return "blob:test";
  };
  URL.revokeObjectURL = () => undefined;
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    saved.set(this.download, last);
  });
  return saved;
}
/** jsdom's Blob has no `text()`; a reader drops the byte order mark. */
const textOf = (file: Blob = new Blob()) =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsText(file);
  });
const texts = (from: ParentNode | undefined, selector: string) =>
  [...(from?.querySelectorAll(selector) ?? [])].map(
    (element) => element.textContent
  );
/** The cells of each line of the paper. */
const linesOf = (page: Document | undefined) =>
  [...(page?.querySelectorAll("tbody tr") ?? [])].map((row) =>
    texts(row, "th, td")
  );

/** Opens the page of a project, then its checklist. */
async function openChecklist(
  id: string,
  {
    locale = "en",
    button = "Checklist",
  }: { locale?: TestLocale; button?: string } = {}
) {
  const user = userEvent.setup();
  renderWithProviders(
    <AppRouter push={() => undefined}>
      <ProjectPageClient id={id} />
    </AppRouter>,
    { locale }
  );
  const opener = await screen.findByRole("button", { name: button });
  await user.click(opener);
  const dialog = within(await screen.findByRole("dialog"));
  return { user, dialog, opener };
}

it("prints blank: every slot with a box, and nothing of the player's decks or decisions", async () => {
  const id = await server.seed("identities32");
  await server.projects.decide(
    "ana",
    { projectId: id, key: "C" },
    { kind: "skip", skipped: true }
  );
  const printed = catchPrints();
  const { user, dialog } = await openChecklist(id);

  await user.click(dialog.getByRole("radio", { name: "Blank" }));
  await user.click(dialog.getByRole("button", { name: "Print" }));

  expect(printed).toHaveLength(1);
  const [page] = printed;
  expect(page?.documentElement.lang).toBe("en");
  expect(texts(page, "header > *")).toEqual([
    "One of each",
    "The 32 colour identities",
  ]);
  expect(texts(page, "thead th")).toEqual([
    "Done",
    "Colour identity",
    "Letters",
    "Deck and commander",
  ]);
  const lines = linesOf(page);
  expect(lines).toHaveLength(32);
  expect(lines[0]).toEqual(["", "Colourless", "C", ""]);
  expect(lines[6]).toEqual(["", "White, Blue", "WU", ""]);
  expect(lines[31]).toEqual([
    "",
    "White, Blue, Black, Red, Green",
    "WUBRG",
    "",
  ]);
  expect(page?.querySelectorAll(".box")).toHaveLength(32);
});

it("prints filled: the state of each slot, its deck or its plan, the count and the day", async () => {
  const id = await server.seed();
  const slot = (key: string) => ({ projectId: id, key });
  await server.projects.decide("ana", slot("BR"), {
    kind: "skip",
    skipped: true,
  });
  server.give([
    SKIES,
    {
      ...SKIES,
      deckId: "pair",
      name: "Pair",
      commanders: ["Tymna the Weaver", "Thrasios, Triton Hero"],
      colorIdentity: ["U", "B"],
    },
  ]);
  vi.useFakeTimers({
    now: new Date("2026-12-29T10:00:00Z"),
    toFake: ["Date"],
  });
  const printed = catchPrints();
  const { user, dialog } = await openChecklist(id);

  expect(dialog.getByRole("radio", { name: "Filled" })).toBeChecked();
  await user.click(dialog.getByRole("button", { name: "Print" }));

  const [page] = printed;
  expect(texts(page, "header > *")).toEqual([
    "One of each",
    "The 10 colour pairs",
    "2 of 9 built, 0 planned, 7 empty, 1 skipped",
    "December 29, 2026",
  ]);
  expect(texts(page, "thead th")[0]).toBe("State");
  expect(linesOf(page).slice(0, 4)).toEqual([
    ["Built", "White, Blue", "WU", "SkiesBrago, King Eternal"],
    [
      "Built",
      "Blue, Black",
      "UB",
      "PairTymna the Weaver and Thrasios, Triton Hero",
    ],
    ["Skipped", "Black, Red", "BR", ""],
    ["Empty", "Red, Green", "RG", ""],
  ]);
  expect(page?.querySelectorAll(".box")).toHaveLength(0);
});

it("prints in French why a chosen deck no longer fits, by its identity or its format", async () => {
  const id = await server.seed();
  const slot = (key: string) => ({ projectId: id, key });
  server.give([SKIES, RATS]);
  await server.projects.decide("ana", slot("WU"), {
    kind: "pin",
    deckId: "skies",
  });
  await server.projects.decide("ana", slot("UB"), {
    kind: "pin",
    deckId: "rats",
  });
  server.give([
    { ...SKIES, colorIdentity: ["B", "G"] },
    { ...RATS, isCommanderDeck: false },
  ]);
  const printed = catchPrints();
  const { user, dialog } = await openChecklist(id, {
    locale: "fr",
    button: "Liste à cocher",
  });
  await user.click(dialog.getByRole("button", { name: "Imprimer" }));

  const [page] = printed;
  expect(page?.documentElement.lang).toBe("fr");
  expect(texts(page, "tbody tr:first-child td:last-child div")).toEqual([
    "Skies",
    "Brago, King Eternal",
    "Ne convient plus : son identité de couleur est maintenant Noir, Vert.",
  ]);
  expect(texts(page, "tbody tr:nth-child(2) td:last-child div")).toEqual([
    "Rats",
    "Brago, King Eternal",
    "Ne convient plus : ce n’est plus un deck Commander.",
  ]);
});

it("prints the commander planned for a slot, with the player's note as they typed it", async () => {
  const id = await server.seed("identities32");
  await server.projects.decide(
    "ana",
    { projectId: id, key: "U" },
    {
      kind: "plan",
      plan: { commanderOracleId: TALRAND.oracle_id ?? "", note: "<b>=1+1</b>" },
    }
  );
  const printed = catchPrints();
  const { user, dialog } = await openChecklist(id);
  await user.click(dialog.getByRole("button", { name: "Print" }));

  const planned = printed[0]?.querySelectorAll("tbody tr")[2];
  expect(texts(planned, "td:first-child, th")).toEqual(["Planned", "Blue"]);
  expect(texts(planned, "td:last-child div")).toEqual([
    "Talrand, Sky Summoner",
    "<b>=1+1</b>",
  ]);
});

it("downloads either as a CSV in English, under the project's name", async () => {
  const id = await server.seed("shards5", "Écran & Cie");
  server.give([{ ...SKIES, name: "=1+1", colorIdentity: ["W", "U", "B"] }]);
  const saved = catchFiles();
  const { user, dialog } = await openChecklist(id, {
    locale: "fr",
    button: "Liste à cocher",
  });
  const download = dialog.getByRole("button", { name: "Télécharger en CSV" });

  await user.click(download);
  await user.click(dialog.getByRole("radio", { name: "Vierge" }));
  await user.click(download);

  expect([...saved.keys()]).toEqual([
    "Ecran-Cie-liste-a-cocher.csv",
    "Ecran-Cie-liste-vierge.csv",
  ]);
  const [filled, blank] = await Promise.all([...saved.values()].map(textOf));
  expect(filled).toContain(
    `"White, Blue, Black","WUB","Built","'=1+1","Brago, King Eternal","",""`
  );
  expect(blank).toContain('"White, Blue, Black","WUB","","","",""');
  expect(blank).not.toContain("=1+1");
});

it("gives the focus back to its button, which the keyboard opens", async () => {
  const { user, opener } = await openChecklist(await server.seed());

  await user.keyboard("{Escape}");
  await waitFor(() => expect(opener).toHaveFocus());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

  await user.keyboard("{Enter}");
  expect(
    await screen.findByRole("dialog", { name: "Checklist of the project" })
  ).toBeVisible();
});
