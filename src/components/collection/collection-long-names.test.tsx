/**
 * A long card name on the collection page is read in full, in the grid and in
 * the list: one long word is broken over two lines, never cut (I-117). jsdom
 * lays nothing out, so this holds the classes;
 * `e2e/phone/collection-grid.authed.spec.ts` measures the names on a phone.
 */
import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { aCollectionCard } from "@/test/builders/collection";
import { renderWithProviders } from "@/test/render";
import { CollectionGridCard } from "./CollectionGridCard";
import { CollectionListRow } from "./CollectionListRow";

const LONG_NAME = "Asmoranomardicadaistinaculdacar";

it.each([
  { layout: "grid", Row: CollectionGridCard },
  { layout: "list", Row: CollectionListRow },
])("breaks a long name instead of cutting it in the $layout", ({ Row }) => {
  renderWithProviders(
    <Row
      card={aCollectionCard({ name: LONG_NAME })}
      orderedBy="name"
      onRemove={vi.fn()}
      onQuantityChange={vi.fn()}
      onOpenPrintings={vi.fn()}
    />
  );

  for (const name of screen.getAllByText(LONG_NAME)) {
    expect(name).toHaveClass("break-words");
    expect(name).not.toHaveClass("truncate");
  }
});
