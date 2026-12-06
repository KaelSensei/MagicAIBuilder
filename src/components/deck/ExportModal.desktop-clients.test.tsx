/**
 * The export dialog offers the Cockatrice, XMage and Forge desktop clients
 * (I-50 requirements 3.1 to 3.3): Cockatrice copies or downloads its `.cod`,
 * XMage downloads its `.dck` only, Forge copies or downloads its own `.dck`,
 * each named after the deck, and each lists the cards it leaves out before
 * the player downloads, in the player's language.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { ExportModal } from "./ExportModal";

const DECK: Deck = aDeck({
  name: "Lim-Dûl's Vault",
  commander: aDeckCard({ id: "cmd", name: "Sidar Kondo of Jamuraa" }),
  cards: [
    aDeckCard({ id: "c1", name: "Sol Ring" }),
    aDeckCard({ id: "c2", name: "Negate", quantity: 2, zone: "sideboard" }),
  ],
});

/** The MIME type and the file name of each download the dialog starts, in order. */
function recordDownloads(): string[] {
  const saved: string[] = [];
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: (blob: Blob) => {
      saved.push(blob.type);
      return "blob:desktop-client";
    },
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    saved.push(this.download);
  });
  return saved;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ExportModal desktop clients", () => {
  it.each([
    {
      client: "Cockatrice",
      extension: ".cod",
      mimeType: "application/xml",
      fileName: "lim_dul_s_vault.cod",
    },
    {
      client: "XMage",
      extension: ".dck",
      mimeType: "text/plain",
      fileName: "lim_dul_s_vault.dck",
    },
    {
      client: "Forge",
      extension: ".dck",
      mimeType: "text/plain",
      fileName: "lim_dul_s_vault_forge.dck",
    },
  ])(
    "downloads the $client file as $fileName",
    async ({ client, extension, mimeType, fileName }) => {
      const user = userEvent.setup();
      const saved = recordDownloads();
      renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);

      const download = screen.getByTitle(`Download ${client} file`);
      expect(download).toHaveTextContent(extension);
      await user.click(download);

      expect(saved).toEqual([mimeType, fileName]);
    }
  );

  // XMage's paste ("From clipboard") reads plain text, never a .dck, so a copied
  // .dck would import no card: XMage is offered its file only. Cockatrice's paste
  // reads a .cod as a native deck, so its copy stays.
  it("offers to copy the deck for Cockatrice, and only the .dck file for XMage, whose paste reads no .dck", () => {
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);

    expect(
      screen.getByRole("button", { name: "Copy for Cockatrice" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Copy for XMage" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download XMage file (.dck)" })
    ).toBeInTheDocument();
  });

  // Forge's Import dialog reads a pasted .dck's section headers and card lines
  // (DeckRecognizer), so Forge keeps its copy next to the download.
  it("offers to copy the deck for Forge, whose Import dialog reads a pasted .dck", () => {
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);

    expect(
      screen.getByRole("button", { name: "Copy for Forge" })
    ).toBeInTheDocument();
  });

  it("lists the sideboard card XMage leaves out before the download", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);

    await user.click(screen.getByText("XMage leaves out 2 cards"));
    const list = screen.getByRole("list", { name: "XMage leaves out 2 cards" });

    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual(["2 Negate (Sideboard)"]);
  });

  it("names Cockatrice's copy and both clients' downloads in French", () => {
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />, {
      locale: "fr",
    });

    expect(
      screen.getByRole("button", { name: "Copier pour Cockatrice" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Copier pour XMage" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByTitle("Télécharger le fichier Cockatrice")
    ).toHaveTextContent(".cod");
    expect(
      screen.getByRole("button", {
        name: "Télécharger le fichier XMage (.dck)",
      })
    ).toBeInTheDocument();
  });

  it("names Forge's copy and download in French", () => {
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />, {
      locale: "fr",
    });

    expect(
      screen.getByRole("button", { name: "Copier pour Forge" })
    ).toBeInTheDocument();
    expect(screen.getByTitle("Télécharger le fichier Forge")).toHaveTextContent(
      ".dck"
    );
  });
});
