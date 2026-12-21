/**
 * The export dialog's Tabletop Simulator row (I-50 slice 7): a `.json` file
 * the game spawns from its Saved Objects folder, each card shown by
 * Scryfall's picture of its printing. The row says where the file goes (4.8),
 * which cards have no picture (4.7), and offers the sideboard and the
 * Considering cards in piles of their own (4.6).
 *
 * MSW serves `GET /api/cards/platform` with the route's own answer
 * (`platformRouteStandIn`) over a printing read on Scryfall's API on
 * 2026-12-20 (https://api.scryfall.com/cards/inr/60).
 */
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { platformRouteStandIn } from "@/lib/scryfall/testing/platform-route-handler";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { ExportModal } from "./ExportModal";

const DELVER_ID = "6904ea20-e504-47da-95a0-08739fdde260";
const UNPICTURED_ID = "00000000-0000-4000-8000-000000000777";
const DELVER_FRONT = `https://cards.scryfall.io/normal/front/6/9/${DELVER_ID}.jpg?1783908173`;
const DELVER_BACK = `https://cards.scryfall.io/normal/back/6/9/${DELVER_ID}.jpg?1783908173`;

const server = setupMsw(
  platformRouteStandIn([
    aScryfallCard({
      id: DELVER_ID,
      name: "Delver of Secrets // Insectile Aberration",
      layout: "transform",
      image_status: "highres_scan",
      image_uris: undefined,
      card_faces: [
        {
          name: "Delver of Secrets",
          artist: "Nils Hamm",
          image_uris: { jpeg: DELVER_FRONT },
        },
        {
          name: "Insectile Aberration",
          artist: "Nils Hamm",
          image_uris: { jpeg: DELVER_BACK },
        },
      ],
    }),
    aScryfallCard({
      id: UNPICTURED_ID,
      name: "Unpictured Card",
      image_status: "missing",
    }),
  ]).handler
);

const DELVER = aDeckCard({
  id: "delver",
  name: "Delver of Secrets // Insectile Aberration",
  scryfallId: DELVER_ID,
});
const UNPICTURED = aDeckCard({
  id: "unpictured",
  name: "Unpictured Card",
  scryfallId: UNPICTURED_ID,
});
const PILED: Deck = aDeck({
  name: "Blue Tempo",
  cards: [
    DELVER,
    UNPICTURED,
    aDeckCard({
      id: "negate",
      name: "Negate",
      quantity: 2,
      zone: "sideboard",
    }),
    aDeckCard({ id: "ponder", name: "Ponder", zone: "maybeboard" }),
  ],
});

/** Each file the dialog saves: its name and its text. */
interface SavedFile {
  readonly name: string;
  readonly text: Promise<string>;
}

/** The text of a saved file; jsdom's `Blob` has no `text()`. */
function textOf(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

function recordDownloads(): SavedFile[] {
  const saved: SavedFile[] = [];
  let pending: Promise<string> = Promise.resolve("");
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: (blob: Blob) => {
      pending = textOf(blob);
      return "blob:tabletop";
    },
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    saved.push({ name: this.download, text: pending });
  });
  return saved;
}

afterEach(() => {
  vi.restoreAllMocks();
});

/** Opens the dialog and waits until it offers the Tabletop Simulator file. */
async function openDialog(
  deck: Deck,
  locale: TestLocale,
  downloadName: string
): Promise<HTMLElement> {
  renderWithProviders(<ExportModal deck={deck} onClose={vi.fn()} />, {
    locale,
  });
  const download = screen.getByRole("button", { name: downloadName });
  await waitFor(() => expect(download).toBeEnabled());
  return download;
}

const DOWNLOAD = "Download Tabletop Simulator file (.json)";

describe("ExportModal Tabletop Simulator row", () => {
  it("downloads a file named after the deck that shows a two-sided card by both of its pictures", async () => {
    const user = userEvent.setup();
    const saved = recordDownloads();

    await user.click(await openDialog(PILED, "en", DOWNLOAD));

    expect(saved.map(({ name }) => name)).toEqual(["blue_tempo.json"]);
    const text = await saved[0]?.text;
    expect(text).toContain(DELVER_FRONT);
    expect(text).toContain(DELVER_BACK);
    expect(text).toContain("Illustrated by Nils Hamm");
  });

  // The game reads a file from its folder, never a pasted text.
  it("offers no copy", async () => {
    await openDialog(PILED, "en", DOWNLOAD);

    expect(
      screen.queryByRole("button", { name: "Copy for Tabletop Simulator" })
    ).not.toBeInTheDocument();
  });

  it.each([
    {
      locale: "en",
      download: DOWNLOAD,
      where:
        "Put the file in Tabletop Simulator’s Saves/Saved Objects folder, then open it in the game from Saved Objects. The tokens, emblems and markers the cards make lie face up in a pile of their own.",
    },
    {
      locale: "fr",
      download: "Télécharger le fichier Tabletop Simulator (.json)",
      where:
        "Placez le fichier dans le dossier Saves/Saved Objects de Tabletop Simulator, puis ouvrez-le dans le jeu depuis Saved Objects. Les jetons, emblèmes et marqueurs que créent les cartes sont posés face visible dans une pile à part.",
    },
  ] as const)(
    "says where the file goes, and where the tokens the cards make lie ($locale)",
    async ({ locale, download, where }) => {
      await openDialog(PILED, locale, download);

      expect(screen.getByText(where)).toBeInTheDocument();
    }
  );

  it.each([
    {
      locale: "en",
      download: DOWNLOAD,
      summary:
        "1 card without a picture; Tabletop Simulator shows a plain back with its name",
    },
    {
      locale: "fr",
      download: "Télécharger le fichier Tabletop Simulator (.json)",
      summary:
        "1 carte sans image ; Tabletop Simulator montre un dos neutre avec son nom",
    },
  ] as const)(
    "lists the cards Scryfall has no picture of ($locale)",
    async ({ locale, download, summary }) => {
      const user = userEvent.setup();
      await openDialog(PILED, locale, download);

      await user.click(await screen.findByText(summary));

      expect(
        within(screen.getByRole("list", { name: summary }))
          .getAllByRole("listitem")
          .map((item) => item.textContent)
      ).toEqual(["1 Unpictured Card"]);
    }
  );

  it.each([
    {
      locale: "en",
      download: DOWNLOAD,
      failed:
        "The cards’ pictures could not be read, so Tabletop Simulator would show their backs.",
      retry: "Try again",
    },
    {
      locale: "fr",
      download: "Télécharger le fichier Tabletop Simulator (.json)",
      failed:
        "Les images des cartes n’ont pas pu être lues : Tabletop Simulator montrerait leur dos.",
      retry: "Réessayer",
    },
  ] as const)(
    "says the pictures could not be read, not that the cards have none, and reads them again on Try again ($locale)",
    async ({ locale, download, failed, retry }) => {
      const user = userEvent.setup();
      let refused = true;
      server.use(
        http.get("*/api/cards/platform", () =>
          refused
            ? HttpResponse.json({ error: "rate-limited" }, { status: 429 })
            : undefined
        )
      );
      await openDialog(PILED, locale, download);

      expect(screen.getByRole("alert")).toHaveTextContent(failed);
      expect(screen.queryByText(/without a picture|sans image/)).toBeNull();

      refused = false;
      await user.click(screen.getByRole("button", { name: retry }));

      await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
      expect(
        await screen.findByText(/^1 (card without a picture|carte sans image)/)
      ).toBeInTheDocument();
    }
  );

  it("says nothing of pictures while the printings are still being read", () => {
    renderWithProviders(<ExportModal deck={PILED} onClose={vi.fn()} />);

    expect(screen.queryByText(/without a picture/)).not.toBeInTheDocument();
  });

  it("adds the sideboard and the Considering cards to this file alone, once ticked", async () => {
    const user = userEvent.setup();
    const saved = recordDownloads();
    const download = await openDialog(PILED, "en", DOWNLOAD);
    const sideboard = screen.getByRole("checkbox", {
      name: "Include the sideboard in the Tabletop Simulator file, in a pile of its own",
    });
    const considering = screen.getByRole("checkbox", {
      name: "Include the Considering cards in the Tabletop Simulator file, in a pile of their own",
    });
    expect(sideboard).not.toBeChecked();
    expect(considering).not.toBeChecked();
    expect(
      screen.getByText("Tabletop Simulator leaves out 3 cards")
    ).toBeInTheDocument();

    await user.click(sideboard);
    await user.click(considering);
    await user.click(download);

    const text = await saved[0]?.text;
    expect(text).toContain("Blue Tempo (sideboard)");
    expect(text).toContain("Ponder");
    expect(
      screen.queryByText(/Tabletop Simulator leaves out/)
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("TableCommander leaves out 3 cards")
    ).toBeInTheDocument();
  });

  it("offers neither choice for a deck with nothing to add", async () => {
    await openDialog(aDeck({ name: "Plain", cards: [DELVER] }), "en", DOWNLOAD);

    expect(
      screen.queryByRole("checkbox", { name: /Tabletop Simulator file/ })
    ).not.toBeInTheDocument();
  });
});
