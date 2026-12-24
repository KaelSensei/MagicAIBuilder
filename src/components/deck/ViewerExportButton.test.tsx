/**
 * A visitor exports a public or shared deck from its page, with no account and
 * no copy of the deck (I-50 requirement 5.2).
 *
 * Sociable: the real dialog, exporters and catalogs. MSW answers
 * `GET /api/cards/platform` as the route does (`platformRouteStandIn`); the
 * dialog's own chunk is the real dynamic import, except where a test holds it
 * back or fails it (`controlledImport`).
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import type { ViewerExportRow } from "@/lib/deck/viewer-deck-card";
import type { ViewerExportSource } from "@/lib/deck/viewer-export-deck";
import { logger } from "@/lib/logger";
import { platformRouteStandIn } from "@/lib/scryfall/testing/platform-route-handler";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { ViewerExportButton } from "./ViewerExportButton";
import { ViewerExportDialog } from "./ViewerExportDialog";

const ATRAXA_ID = "d0d33d52-3d28-4635-b985-51e126289259";
const SOL_RING_ID = "fc817e07-c1f3-469f-9cf7-0945dea7400f";

const route = platformRouteStandIn([
  aScryfallCard({ id: ATRAXA_ID, name: "Atraxa, Praetors' Voice" }),
  aScryfallCard({ id: SOL_RING_ID, name: "Sol Ring" }),
]);
setupMsw(route.handler);

function aRow(
  id: string,
  name: string,
  overrides: Partial<ViewerExportRow> = {}
): ViewerExportRow {
  return {
    id,
    name,
    category: "artifact",
    quantity: 1,
    zone: "main",
    isCommander: false,
    isPartner: false,
    ...overrides,
  };
}

/** A deck as a share link gives it: no printing on any row. */
const SHARED_DECK: ViewerExportSource = {
  id: "deck-1",
  name: "Superfriends",
  format: "commander",
  cards: [
    aRow("a", "Atraxa, Praetors' Voice", {
      category: "commander",
      isCommander: true,
    }),
    aRow("b", "Sol Ring"),
  ],
};

/** The same deck as its public page gives it. */
const PUBLIC_DECK: ViewerExportSource = {
  ...SHARED_DECK,
  cards: [
    { ...SHARED_DECK.cards[0], scryfallId: ATRAXA_ID },
    { ...SHARED_DECK.cards[1], scryfallId: SOL_RING_ID },
  ],
};

const MOXFIELD_TEXT = [
  "// Commander",
  "1 Atraxa, Praetors' Voice",
  "",
  "// Deck",
  "1 Sol Ring",
].join("\n");

async function openExport(deck: ViewerExportSource, locale: TestLocale = "en") {
  const user = userEvent.setup();
  renderWithProviders(<ViewerExportButton deck={deck} />, { locale });
  const button = screen.getByRole("button", {
    name: locale === "fr" ? "Exporter" : "Export",
  });
  await user.click(button);
  const dialog = await screen.findByRole("dialog", {
    name: locale === "fr" ? "Options d’export" : "Export Options",
  });
  await within(dialog).findByRole("textbox");
  return { user, button, dialog };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("a visitor's export of a public deck", () => {
  it("copies the list for another site", async () => {
    const { user, dialog } = await openExport(PUBLIC_DECK);

    const copy = within(dialog).getByRole("button", {
      name: "Copy for Moxfield",
    });
    await waitFor(() => expect(copy).toBeEnabled());
    await user.click(copy);

    expect(await navigator.clipboard.readText()).toBe(MOXFIELD_TEXT);
  });

  it("offers the clients that need each card's printing, and the registration sheet", async () => {
    const { dialog } = await openExport(PUBLIC_DECK);

    for (const name of [
      "Copy for MTG Arena",
      "Copy for MTGO",
      "Copy for Cockatrice",
      "Copy for TableCommander",
      "Print registration sheet",
    ]) {
      expect(within(dialog).getByRole("button", { name })).toBeInTheDocument();
    }
    expect(within(dialog).queryByText(/Not offered here/)).toBeNull();
  });

  it("leaves out the proxy sheets, which need rules text the page does not hold", async () => {
    const { dialog } = await openExport(PUBLIC_DECK);

    expect(within(dialog).queryByRole("button", { name: /Proxy/ })).toBeNull();
  });
});

describe("a visitor's export of a shared deck", () => {
  it("copies the list for another site at once, with no card to look up", async () => {
    const before = route.requests.length;
    const { user, dialog } = await openExport(SHARED_DECK);

    await user.click(
      within(dialog).getByRole("button", { name: "Copy for Moxfield" })
    );

    expect(await navigator.clipboard.readText()).toBe(MOXFIELD_TEXT);
    expect(route.requests).toHaveLength(before);
  });

  it("names the files it cannot offer and says why", async () => {
    const { dialog } = await openExport(SHARED_DECK);

    expect(
      within(dialog).getByText(
        "Not offered here: MTG Arena, MTGO, Cockatrice, XMage, Forge, Tabletop Simulator, and TableCommander. These files need each card’s printing, which a share link does not include."
      )
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("button", { name: "Copy for MTGO" })
    ).toBeNull();
  });

  it("says so in French", async () => {
    const { dialog } = await openExport(SHARED_DECK, "fr");

    expect(
      within(dialog).getByText(
        "Non proposés ici : MTG Arena, MTGO, Cockatrice, XMage, Forge, Tabletop Simulator et TableCommander. Ces fichiers ont besoin de l’édition de chaque carte, qu’un lien de partage ne contient pas."
      )
    ).toBeInTheDocument();
  });

  // Every offered file writes the full name whatever the layout, so there is
  // no name to check and none that failed a check.
  it("does not say a two-faced card's name could not be checked", async () => {
    const { dialog } = await openExport({
      ...SHARED_DECK,
      cards: [...SHARED_DECK.cards, aRow("c", "Fire // Ice")],
    });

    expect(
      within(dialog).queryByText(/could not be checked/)
    ).not.toBeInTheDocument();
  });
});

describe("the Export button", () => {
  it("gives focus back when the dialog closes", async () => {
    const { user, button } = await openExport(SHARED_DECK);

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(button).toHaveFocus());
  });

  it("loads the dialog's code on the first press only, and says so when it fails", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const code = controlledImport<typeof ViewerExportDialog>();
    const user = userEvent.setup();
    renderWithProviders(
      <ViewerExportButton
        deck={SHARED_DECK}
        code={onDemandPart("ViewerExportDialog", code.importCode)}
      />
    );
    expect(code.calls).toHaveLength(0);
    const button = screen.getByRole("button", { name: "Export" });

    await user.click(button);
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
    await act(async () => code.calls[0].reject(aChunkLoadError()));

    expect(screen.getByRole("alert")).toHaveTextContent("This could not load.");
    expect(button).toHaveAttribute("aria-busy", "false");
  });

  it("tries again when pressed after a failure, and gives focus back on close", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const code = controlledImport<typeof ViewerExportDialog>();
    const user = userEvent.setup();
    renderWithProviders(
      <ViewerExportButton
        deck={SHARED_DECK}
        code={onDemandPart("ViewerExportDialog", code.importCode)}
      />
    );
    const button = screen.getByRole("button", { name: "Export" });
    await user.click(button);
    await act(async () => code.calls[0].reject(aChunkLoadError()));

    await user.click(button);
    await act(async () => code.calls[1].resolve(ViewerExportDialog));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Copy for Moxfield" })
    ).toBeEnabled();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(button).toHaveFocus());
  });
});
