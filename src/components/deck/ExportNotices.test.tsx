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
