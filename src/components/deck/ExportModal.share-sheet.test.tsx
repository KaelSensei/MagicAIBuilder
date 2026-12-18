/**
 * On a phone, the export dialog's copy opens the share sheet where the
 * browser offers one (I-50 requirement 5.4); a closed sheet is not an error,
 * a failed share falls back to the clipboard, and desktop copies as before.
 */
import { screen } from "@testing-library/react";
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
  cards: [aDeckCard({ id: "c1", name: "Sol Ring" })],
});

const TABLE_TEXT = [
  "Commander",
  "1 Sidar Kondo of Jamuraa",
  "",
  "Deck",
  "1 Sol Ring",
].join("\n");

/** A primary pointer that is a finger (`coarse`) or a mouse (`fine`). */
function stubPointer(pointer: "coarse" | "fine"): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === `(pointer: ${pointer})`,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
}

/**
 * Gives the browser a share sheet. jsdom has no `navigator.share`, and its
 * `navigator` cannot be swapped whole without breaking user-event, so the
 * method is defined on it and removed after each test.
 */
function stubShare(share: (data: ShareData) => Promise<void>) {
  const spy = vi.fn(share);
  Object.defineProperty(navigator, "share", { configurable: true, value: spy });
  return spy;
}

afterEach(() => {
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "canShare");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function copyTableText(): Promise<void> {
  const user = userEvent.setup();
  renderWithProviders(<ExportModal deck={DECK} onClose={vi.fn()} />);
  await user.click(
    screen.getByRole("button", { name: "Copy for TableCommander" })
  );
}

describe("ExportModal copy on a phone", () => {
  it("hands the text to the share sheet, titled with the deck's name, instead of the clipboard", async () => {
    stubPointer("coarse");
    const share = stubShare(() => Promise.resolve());

    await copyTableText();

    expect(share).toHaveBeenCalledWith({
      text: TABLE_TEXT,
      title: "Lim-Dûl's Vault",
    });
    expect(await navigator.clipboard.readText()).toBe("");
    expect(screen.queryByText("Copied!")).toBeNull();
  });

  it("does nothing when the player closes the sheet", async () => {
    stubPointer("coarse");
    const share = stubShare(() =>
      Promise.reject(new DOMException("closed", "AbortError"))
    );

    await copyTableText();

    expect(share).toHaveBeenCalledOnce();
    expect(await navigator.clipboard.readText()).toBe("");
    expect(screen.queryByText("Copied!")).toBeNull();
  });

  it("copies to the clipboard when the share fails for another reason", async () => {
    stubPointer("coarse");
    stubShare(() =>
      Promise.reject(new DOMException("no gesture", "NotAllowedError"))
    );

    await copyTableText();

    expect(await navigator.clipboard.readText()).toBe(TABLE_TEXT);
    expect(await screen.findByText("Copied!")).toBeInTheDocument();
  });

  it("copies to the clipboard when the share sheet refuses this text", async () => {
    stubPointer("coarse");
    const share = stubShare(() => Promise.resolve());
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: () => false,
    });

    await copyTableText();

    expect(share).not.toHaveBeenCalled();
    expect(await navigator.clipboard.readText()).toBe(TABLE_TEXT);
    expect(await screen.findByText("Copied!")).toBeInTheDocument();
  });
});

describe("ExportModal copy elsewhere", () => {
  it("copies to the clipboard with a mouse, even where a share sheet exists", async () => {
    stubPointer("fine");
    const share = stubShare(() => Promise.resolve());

    await copyTableText();

    expect(share).not.toHaveBeenCalled();
    expect(await navigator.clipboard.readText()).toBe(TABLE_TEXT);
    expect(await screen.findByText("Copied!")).toBeInTheDocument();
  });

  it("copies to the clipboard on a phone whose browser has no share sheet", async () => {
    stubPointer("coarse");

    await copyTableText();

    expect(await navigator.clipboard.readText()).toBe(TABLE_TEXT);
    expect(await screen.findByText("Copied!")).toBeInTheDocument();
  });
});
