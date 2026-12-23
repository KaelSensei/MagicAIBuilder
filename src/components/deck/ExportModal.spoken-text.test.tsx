/**
 * The export dialog's row for a screen reader: the player downloads the deck
 * as a page made to be heard, in their language (I-24 slice 3, AC-24-100).
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { viewerExportOffer } from "@/lib/deck/export-offer";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { ExportModal } from "./ExportModal";

const DECK: Deck = aDeck({
  name: "Tatyova",
  commander: aDeckCard({
    id: "cmd",
    name: "Tamiyo, Compleated Sage",
    manaCost: "{2}{G}{G/U/P}{U}",
    typeLine: "Legendary Planeswalker — Tamiyo",
    oracleText: "Compleated",
  }),
  cards: [
    aDeckCard({
      id: "c1",
      name: "Forest",
      typeLine: "Basic Land — Forest",
      oracleText: "({T}: Add {G}.)",
      quantity: 12,
    }),
    aDeckCard({ id: "c2", name: "Fog", zone: "maybeboard", manaCost: "{G}" }),
  ],
});

/** The files the browser saved: their names, and what is in them. */
function recordDownloads() {
  const blobs: Blob[] = [];
  const names: string[] = [];
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: (blob: Blob) => {
      blobs.push(blob);
      return "blob:spoken-text";
    },
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    names.push(this.download);
  });
  return { blobs, names };
}

/** The first saved file, read as the browser would open it; jsdom's `Blob` has no `text()`. */
async function savedPage(blobs: readonly Blob[]): Promise<Document> {
  const [blob = new Blob()] = blobs;
  const html = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });
  return new DOMParser().parseFromString(html, "text/html");
}

function textsOf(page: Document, selector: string): string[] {
  return [...page.querySelectorAll(selector)].map(
    (element) => element.textContent ?? ""
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ExportModal spoken text", () => {
  it("says the rules text is in English before the player downloads it", () => {
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />, {
      locale: "fr",
    });

    expect(
      screen.getByRole("button", {
        name: "Télécharger la liste pour lecteur d’écran",
      })
    ).toHaveAccessibleDescription(/texte de règles en anglais/);
  });

  it("downloads the deck as a page of headings, with costs in words", async () => {
    const user = userEvent.setup();
    const { blobs, names } = recordDownloads();
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);

    await user.click(
      screen.getByRole("button", { name: "Download the screen reader list" })
    );

    expect(names).toEqual(["tatyova_spoken.html"]);
    const page = await savedPage(blobs);
    expect(textsOf(page, "h2")).toEqual([
      "Commander, 1 card",
      "Main deck, 12 cards",
      "Considering, 1 card",
    ]);
    expect(textsOf(page, "h3")).toEqual([
      "Tamiyo, Compleated Sage",
      "Forest, 12 copies",
      "Fog",
    ]);
    expect(textsOf(page, "p")).toContain(
      "Mana cost: 2, Green, Green or Blue or 2 life, Blue"
    );
    expect(textsOf(page, "p")).toContain("(Tap: Add Green.)");
  });

  it("writes the page in the player's language, the rules text in English", async () => {
    const user = userEvent.setup();
    const { blobs } = recordDownloads();
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />, {
      locale: "fr",
    });

    await user.click(
      screen.getByRole("button", {
        name: "Télécharger la liste pour lecteur d’écran",
      })
    );

    const page = await savedPage(blobs);
    expect(page.documentElement.lang).toBe("fr");
    expect(textsOf(page, "h2")).toEqual([
      "Commandant, 1 carte",
      "Deck principal, 12 cartes",
      "À considérer, 1 carte",
    ]);
    expect(textsOf(page, '[lang="en"]')).toContain("(Engager: Add Vert.)");
    expect(textsOf(page, "p")).toContain(
      "Les noms, les types et le texte de règles des cartes sont en anglais. Les coûts et les symboles sont dits en français."
    );
  });

  it("is not offered to a visitor, whose page holds no rules text", () => {
    renderWithProviders(
      <ExportModal
        deck={DECK}
        offer={viewerExportOffer(DECK)}
        onClose={vi.fn()}
      />
    );

    expect(
      screen.queryByRole("button", { name: "Download the screen reader list" })
    ).not.toBeInTheDocument();
  });
});
