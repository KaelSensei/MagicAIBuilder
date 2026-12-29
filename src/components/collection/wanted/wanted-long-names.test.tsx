/**
 * A long card name on the wanted list is broken over two lines, never cut (I-56 slice 1). jsdom lays
 * nothing out, so this holds the classes; `e2e/wanted-list.spec.ts` measures the page on a phone.
 */
import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { WANTED_DEFAULTS } from "@/lib/collection/wanted/wanted-item";
import { renderWithProviders } from "@/test/render";
import { WantedCard } from "./WantedCard";

const LONG_NAME =
  "Asmoranomardicadaistinaculdacar // Our Market Research Shows That Players Like Really Long Card Names";

it("breaks a long name instead of cutting it", () => {
  renderWithProviders(
    <WantedCard
      row={{
        item: {
          ...WANTED_DEFAULTS,
          id: "item-1",
          oracleId: "oracle-1",
          cardName: LONG_NAME,
          scryfallId: "printing-1",
          setCode: "mh2",
          collectorNumber: "186",
          position: 0,
          source: "manual",
        },
        facts: { state: "unknown" },
      }}
      editButtonId="edit"
      isFirst
      isLast
      onMove={vi.fn()}
      onEdit={vi.fn()}
      onRemove={vi.fn()}
    />
  );

  const name = screen.getByRole("heading", { name: LONG_NAME });
  expect(name).not.toHaveClass("truncate");
  expect(name.parentElement).toHaveClass("break-words", "min-w-0");
  expect(
    screen.getByText(/^Scryfall did not describe this printing just now/)
  ).toBeVisible();
});
