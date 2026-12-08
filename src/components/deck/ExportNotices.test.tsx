/**
 * The notices under an export target's row (I-50 requirements 1.2 and 3.5).
 * Two notices of one kind may name one card: two Plains rows in printings MTG
 * Arena does not have, two sideboard rows of one card, or a commander that
 * also sits in the main deck. Each is its own list item, with a key of its
 * own, so React neither warns nor drops one.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExportNotice } from "@/lib/deck/export";
import { renderWithProviders } from "@/test/render";
import { ExportNotices } from "./ExportNotices";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ExportNotices", () => {
  it("sums the cards a target writes without a printing, and lists each with its copies", async () => {
    renderWithProviders(
      <ExportNotices
        format="XMage"
        notices={[
          { kind: "printingMissing", cardName: "Sol Ring", quantity: 2 },
          { kind: "printingMissing", cardName: "Plains", quantity: 10 },
        ]}
      />
    );
    const summary =
      "12 cards written without a printing; XMage picks one by card name";

    await userEvent.setup().click(screen.getByText(summary));

    const list = screen.getByRole("list", { name: summary });
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual(["2 Sol Ring", "10 Plains"]);
  });

  it("says in French that one card is written without its printing", () => {
    renderWithProviders(
      <ExportNotices
        format="Cockatrice"
        notices={[
          { kind: "printingMissing", cardName: "Sol Ring", quantity: 1 },
        ]}
      />,
      { locale: "fr" }
    );

    expect(
      screen.getByText(
        "1 carte écrite sans son édition ; Cockatrice en choisit une d’après son nom"
      )
    ).toBeInTheDocument();
  });

  it.each<[string, ExportNotice]>([
    [
      "2 cards in a printing MTG Arena does not have, written by name only",
      { kind: "notOnPlatform", cardName: "Plains", quantity: 1 },
    ],
    [
      "MTG Arena leaves out 2 cards",
      {
        kind: "cardDropped",
        cardName: "Plains",
        quantity: 1,
        from: "sideboard",
      },
    ],
  ])(
    "lists two notices for one card under “%s”, each once, with keys of their own",
    async (summary, notice) => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => undefined);
      renderWithProviders(
        <ExportNotices format="MTG Arena" notices={[notice, { ...notice }]} />
      );

      await userEvent.setup().click(screen.getByText(summary));

      const list = screen.getByRole("list", { name: summary });
      expect(within(list).getAllByRole("listitem")).toHaveLength(2);
      const duplicateKeyWarnings = consoleError.mock.calls.filter((call) =>
        call.some((arg) => typeof arg === "string" && arg.includes("same key"))
      );
      expect(duplicateKeyWarnings).toEqual([]);
    }
  );
});
