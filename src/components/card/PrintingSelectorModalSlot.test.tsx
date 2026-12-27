/**
 * The builder's printing selector loads on demand (I-71 slice 7): a press
 * before its code arrives shows a loading dialog under the card's name, then
 * the selector, and focus returns to what opened it. MSW answers the search
 * for the card's printings.
 */
import { useState } from "react";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { expect, it, vi } from "vitest";
import { holdCode } from "@/lib/async/testing/held-code";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import {
  printingSelectorModalCode,
  PrintingSelectorModalSlot,
} from "./PrintingSelectorModalSlot";

const RING = aScryfallCard({
  id: "ring-1",
  name: "Sol Ring",
  set_name: "Commander Masters",
});

setupMsw(
  http.get("*/cards/search", () =>
    HttpResponse.json({
      object: "list",
      total_cards: 1,
      has_more: false,
      data: [RING],
    })
  ),
  http.get("*/cards/:id/rulings", () =>
    HttpResponse.json({ object: "list", has_more: false, data: [] })
  )
);

function SearchResult({
  onSelect,
}: {
  readonly onSelect: (card: ScryfallCard) => void;
}) {
  const [card, setCard] = useState<ScryfallCard | null>(null);
  return (
    <>
      <button type="button" onClick={() => setCard(RING)}>
        Sol Ring result
      </button>
      <PrintingSelectorModalSlot
        card={card}
        onSelect={onSelect}
        onClose={() => setCard(null)}
      />
    </>
  );
}

it("shows a loading dialog named after the card, then its printings, and gives focus back", async () => {
  const releaseCode = holdCode(printingSelectorModalCode);
  const user = userEvent.setup();
  const onSelect = vi.fn();
  renderWithProviders(<SearchResult onSelect={onSelect} />);
  const opener = screen.getByRole("button", { name: "Sol Ring result" });
  expect(screen.queryByRole("dialog")).toBeNull();

  const press = user.click(opener);
  const loading = await screen.findByText("Loading…");
  expect(screen.getByRole("dialog", { name: "Sol Ring" })).toContainElement(
    loading
  );
  await press;
  releaseCode();

  const printing = await screen.findByRole("button", { name: /^Sol Ring — / });
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  await waitFor(() => expect(opener).toHaveFocus());
  expect(printing).not.toBeInTheDocument();
  expect(onSelect).not.toHaveBeenCalled();

  await user.click(opener);
  const dialog = screen.getByRole("dialog", { name: "Sol Ring" });
  await user.click(
    await within(dialog).findByRole("button", { name: /^Sol Ring — / })
  );
  expect(onSelect).toHaveBeenCalledWith(
    expect.objectContaining({ id: RING.id })
  );
  expect(screen.queryByRole("dialog")).toBeNull();
});
