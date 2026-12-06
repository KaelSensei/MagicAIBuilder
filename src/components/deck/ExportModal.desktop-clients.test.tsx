/**
 * The export dialog offers the Cockatrice and XMage desktop clients (I-50
 * requirements 3.1 and 3.2): each copies or downloads its own file, a `.cod`
 * or a `.dck` named after the deck, and lists the cards it leaves out before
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

  it("offers to copy the deck for Cockatrice and for XMage", () => {
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);

    expect(
      screen.getByRole("button", { name: "Copy for Cockatrice" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Copy for XMage" })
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

  it("names both clients' copy and download buttons in French", () => {
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />, {
      locale: "fr",
    });

    expect(
      screen.getByRole("button", { name: "Copier pour Cockatrice" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Copier pour XMage" })
    ).toBeInTheDocument();
    expect(
      screen.getByTitle("Télécharger le fichier Cockatrice")
    ).toHaveTextContent(".cod");
    expect(screen.getByTitle("Télécharger le fichier XMage")).toHaveTextContent(
      ".dck"
    );
  });
});
