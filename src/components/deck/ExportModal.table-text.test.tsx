/**
 * The export dialog offers the table text for TableCommander's paste box
 * (I-50 requirement 3.6): a copy with `Commander` and `Deck` headings, a
 * `.txt` download named after the deck, and the cards it leaves out listed
 * before the player copies, in the player's language.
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
      return "blob:table-text";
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

describe("ExportModal table text", () => {
  it("copies the deck for TableCommander under Commander and Deck headings", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);

    await user.click(
      screen.getByRole("button", { name: "Copy for TableCommander" })
    );

    expect(await navigator.clipboard.readText()).toBe(
      ["Commander", "1 Sidar Kondo of Jamuraa", "", "Deck", "1 Sol Ring"].join(
        "\n"
      )
    );
  });

  it("downloads the TableCommander text as a .txt file named after the deck", async () => {
    const user = userEvent.setup();
    const saved = recordDownloads();
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);

    const download = screen.getByTitle("Download TableCommander file");
    expect(download).toHaveTextContent(".txt");
    await user.click(download);

    expect(saved).toEqual(["text/plain", "lim_dul_s_vault_tabletext.txt"]);
  });

  it("lists the sideboard card TableCommander leaves out before the copy", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);

    await user.click(screen.getByText("TableCommander leaves out 2 cards"));
    const list = screen.getByRole("list", {
      name: "TableCommander leaves out 2 cards",
    });

    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual(["2 Negate (Sideboard)"]);
  });

  it("names TableCommander's copy and download in French", () => {
    renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />, {
      locale: "fr",
    });

    expect(
      screen.getByRole("button", { name: "Copier pour TableCommander" })
    ).toBeInTheDocument();
    expect(
      screen.getByTitle("Télécharger le fichier TableCommander")
    ).toHaveTextContent(".txt");
  });
});
