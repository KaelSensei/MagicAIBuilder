/**
 * I-26: a signed-in player imports a collection file from the collection page.
 *
 * Sociable at the HTTP boundary: the real page, dialog, file reader, planner, collection store,
 * toasts and catalogs. MSW stands for Scryfall and for the collection routes, whose import answers
 * through the real handler on the in-memory store, so what the preview announces is compared with
 * what is stored.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { collectionImportHandler } from "@/app/api/collection/import/handle-import";
import { CollectionPageClient } from "@/components/collection/CollectionPageClient";
import { ToastContainer } from "@/components/ui/Toast";
import { useToastStore } from "@/hooks/useToast";
import { inMemoryImportStore } from "@/lib/collection/import/testing/in-memory-import-store";
import { aNewCard } from "@/lib/collection/import/testing/import-store-contract";
import { useCollectionStore } from "@/lib/collection/store";
import { resetScryfallQueue } from "@/lib/scryfall/request-queue";
import { aCollectionCard } from "@/test/builders/collection";
import { aScryfallCard } from "@/test/builders/scryfall";
import { aTextFile } from "@/test/builders/text-file";
import { setupMsw } from "@/test/msw";
import { noPanelDismissed } from "@/test/no-panel-dismissed";
import { renderWithProviders, type TestLocale } from "@/test/render";

const PLAYER_ID = "player-1";
const PLAYER = { user: { id: PLAYER_ID, name: "Kael" }, expires: "2099-01-01T00:00:00.000Z" };

const SOL_RING = "00000000-0000-4000-8000-00000000000a";
const OPT = "00000000-0000-4000-8000-00000000000b";
const BOLT = "00000000-0000-4000-8000-00000000000c";
const PRINTINGS = [
  aScryfallCard({ id: SOL_RING, name: "Sol Ring", set: "c21", collector_number: "263" }),
  aScryfallCard({ id: OPT, name: "Opt", set: "xln", collector_number: "65" }),
  aScryfallCard({ id: BOLT, name: "Lightning Bolt", set: "m11", collector_number: "149" }),
];

/** Sol Ring takes 4 copies, Opt is new and foil, and the last two rows cannot be imported. */
const MOXFIELD = `"Count","Tradelist Count","Name","Edition","Condition","Language","Foil","Tags","Last Modified","Collector Number","Alter","Proxy","Purchase Price"
"4","4","Sol Ring","c21","Near Mint","English","","","2026-06-01 10:00:00.000000","263","False","False",""
"2","2","Opt","xln","Played","French","foil","","2026-06-01 10:00:00.000000","65","False","False","1.20"
"1","1","Ghost Card","zzz","Near Mint","English","","","2026-06-01 10:00:00.000000","1","False","False",""
"x","0","Lightning Bolt","m11","Near Mint","English","","","2026-06-01 10:00:00.000000","149","False","False",""
`;

let collection: ReturnType<typeof inMemoryImportStore>;
const server = setupMsw(noPanelDismissed);

beforeEach(async () => {
  resetScryfallQueue();
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
  useToastStore.setState({ toasts: [] });
  collection = inMemoryImportStore();
  await collection.seedCard(PLAYER_ID, aNewCard({ scryfallId: SOL_RING, name: "Sol Ring", foil: false, quantity: 1, condition: "LP" }));
  await collection.seedCard(PLAYER_ID, aNewCard({ scryfallId: BOLT, name: "Lightning Bolt", foil: false, quantity: 3 }));
  const handle = collectionImportHandler({
    store: collection.store,
    requireAuth: () => Promise.resolve({ session: { user: { id: PLAYER_ID } } }),
    admit: async () => ({ allowed: true }),
  });
  server.use(
    http.get("*/api/collection", () => HttpResponse.json(collection.rowsOf(PLAYER_ID).map((row, index) => aCollectionCard({ ...row, id: `row-${index}` })))),
    http.post("*/api/collection/import", ({ request }) => handle(request)),
    http.post("https://api.scryfall.com/cards/collection", () => HttpResponse.json({ object: "list", not_found: [], data: PRINTINGS }))
  );
});

function counts(): Record<string, number> {
  return Object.fromEntries(collection.rowsOf(PLAYER_ID).map(({ name, foil, quantity }) => [foil ? `${name} (foil)` : name, quantity]));
}

const BEFORE = { "Sol Ring": 1, "Lightning Bolt": 3 };
const AFTER = { "Sol Ring": 4, "Lightning Bolt": 3, "Opt (foil)": 2 };

/** Opens the page and its import dialog, and chooses `content`. */
async function chooseFile(content = MOXFIELD, name = "moxfield.csv", locale: TestLocale = "en") {
  const user = userEvent.setup();
  renderWithProviders(
    <>
      <CollectionPageClient />
      <ToastContainer />
    </>,
    { session: PLAYER, locale }
  );
  await user.click(await screen.findByRole("button", { name: locale === "fr" ? "Importer une collection" : "Import a collection" }));
  await user.upload(await screen.findByLabelText(locale === "fr" ? "Fichier de collection" : "Collection file"), aTextFile(name, content));
  return { user, dialog: screen.getByRole("dialog") };
}

async function openPreview(content = MOXFIELD) {
  const { user, dialog } = await chooseFile(content);
  await user.click(await within(dialog).findByRole("button", { name: "Preview" }));
  await within(dialog).findByText("Use the file’s counts");
  return { user, dialog };
}

/** The rows under a heading of the preview, as text. */
function rowsUnder(dialog: HTMLElement, heading: RegExp): (string | null)[] {
  const section = within(dialog).getByText(heading).closest("details");
  if (!section) throw new Error(`no section ${heading}`);
  return within(section).getAllByRole("listitem").map((row) => row.textContent);
}

describe("importing a collection file", () => {
  it("says which app wrote the file and which column is read as what, before anything else", async () => {
    const { dialog } = await chooseFile();

    expect(await within(dialog).findByText("Read as a Moxfield export.")).toBeVisible();
    expect(within(dialog).getByText("moxfield.csv, 4 rows")).toBeVisible();
    expect(within(dialog).getByLabelText("Copies")).toHaveDisplayValue("Count");
    expect(within(dialog).getByLabelText("Collector number")).toHaveDisplayValue("Collector Number");
    expect(within(dialog).getByLabelText("Scryfall ID")).toHaveDisplayValue("Not read");
  });

  it("previews exactly what will change, writes nothing before the confirmation, then stores just that", async () => {
    const { user, dialog } = await openPreview();

    expect(rowsUnder(dialog, /^1 new card$/)).toEqual(["OptFoil, MP2 copies"]);
    expect(rowsUnder(dialog, /^1 card changes its count$/)).toEqual(["Sol Ring1 → 4"]);
    expect(rowsUnder(dialog, /^2 rows left out$/)).toEqual([
      "Ghost CardNot found on ScryfallLine 4",
      "Lightning BoltThe number of copies is not a whole number from 1 to 99,999Line 5",
    ]);
    expect(within(dialog).getByText("1 row: condition “Played” read as MP")).toBeVisible();
    expect(within(dialog).getByText("1 card you own keeps its condition, although the file writes another")).toBeVisible();
    expect(within(dialog).getByText(/^Language is not kept/)).toBeVisible();
    expect(counts()).toEqual(BEFORE);

    await user.click(within(dialog).getByRole("button", { name: "Import 2 changes" }));

    expect(await screen.findByText("Import finished: 1 new card, 1 count changed.")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(counts()).toEqual(AFTER);
    expect(screen.getByRole("spinbutton", { name: "Quantity owned for Sol Ring" })).toHaveValue(4);
  });

  it("finds nothing to import when the same file comes a second time", async () => {
    const first = await openPreview();
    await first.user.click(within(first.dialog).getByRole("button", { name: "Import 2 changes" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await first.user.click(screen.getByRole("button", { name: "Import a collection" }));
    await first.user.upload(await screen.findByLabelText("Collection file"), aTextFile("moxfield.csv", MOXFIELD));
    await first.user.click(await screen.findByRole("button", { name: "Preview" }));

    expect(await screen.findByText("There is nothing to import: your collection already has these cards and counts.")).toBeVisible();
    expect(screen.getByText("2 cards already have this count")).toBeVisible();
    expect(screen.getByRole("button", { name: "Import 0 changes" })).toBeDisabled();
    expect(counts()).toEqual(AFTER);
  });

  it("follows the mode: adding puts the file's copies on top of the player's", async () => {
    const { user, dialog } = await openPreview();

    await user.click(within(dialog).getByRole("radio", { name: "Add to what I have" }));
    expect(rowsUnder(dialog, /^1 card changes its count$/)).toEqual(["Sol Ring1 → 5"]);
    await user.click(within(dialog).getByRole("button", { name: "Import 2 changes" }));

    await waitFor(() => expect(counts()).toEqual({ ...AFTER, "Sol Ring": 5 }));
  });

  it("writes nothing when the collection changed since the preview, and shows the new preview", async () => {
    const { user, dialog } = await openPreview();
    await collection.setCountElsewhere(PLAYER_ID, { scryfallId: SOL_RING, foil: false, quantity: 2 });

    await user.click(within(dialog).getByRole("button", { name: "Import 2 changes" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("so nothing was imported");
    expect(counts()).toEqual({ ...BEFORE, "Sol Ring": 2 });
    expect(rowsUnder(dialog, /^1 card changes its count$/)).toEqual(["Sol Ring2 → 4"]);

    await user.click(within(dialog).getByRole("button", { name: "Import 2 changes" }));
    await waitFor(() => expect(counts()).toEqual(AFTER));
  });

  it("says that the import failed and that the collection is as it was", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { user, dialog } = await openPreview();
    collection.failNextSetCounts();

    await user.click(within(dialog).getByRole("button", { name: "Import 2 changes" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("The import failed. Your collection is as it was.");
    expect(counts()).toEqual(BEFORE);
    expect(within(dialog).getByRole("button", { name: "Import 2 changes" })).toBeEnabled();
  });

  it("asks for the columns of a table it does not know, and reads the ones the player picks", async () => {
    const { user, dialog } = await chooseFile("Mine,Exp,No\n2,xln,65\n", "sheet.csv");

    expect(await within(dialog).findByText(/^Read as a plain table/)).toBeVisible();
    expect(within(dialog).getByRole("button", { name: "Preview" })).toBeDisabled();
    await user.selectOptions(within(dialog).getByLabelText("Copies"), "Mine");
    await user.selectOptions(within(dialog).getByLabelText("Set code"), "Exp");
    await user.selectOptions(within(dialog).getByLabelText("Collector number"), "No");
    await user.click(within(dialog).getByRole("button", { name: "Preview" }));

    await within(dialog).findByText("1 new card");
    expect(rowsUnder(dialog, /^1 new card$/)).toEqual(["Opt2 copies"]);
  });

  it("shows the text of a file as text", async () => {
    const { dialog } = await openPreview('Count,Name,Edition,Collector Number\nx,"<img src=x onerror=alert(1)>",xln,65\n');

    expect(rowsUnder(dialog, /^1 row left out$/)[0]).toContain("<img src=x onerror=alert(1)>");
    expect(dialog.querySelector("img")).toBeNull();
  });

  it("offers to try again when Scryfall does not answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    server.use(http.post("https://api.scryfall.com/cards/collection", () => new HttpResponse(null, { status: 500 }), { once: true }));
    const { user, dialog } = await chooseFile();

    await user.click(await within(dialog).findByRole("button", { name: "Preview" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Nothing was imported.");
    await user.click(within(dialog).getByRole("button", { name: "Try again" }));

    expect(await within(dialog).findByText("1 new card")).toBeVisible();
  });

  it("refuses a file with no row, in the player's language", async () => {
    const { dialog } = await chooseFile("", "vide.csv", "fr");

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Ce fichier est vide.");
  });
});
