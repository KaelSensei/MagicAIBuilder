/** The way from the collection to the wanted list (I-56 slice 1), for an empty collection too. */
import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { CollectionPageHeader } from "./CollectionPageHeader";

it.each([
  ["en", "Wanted list", "/collection/wanted"],
  ["fr", "Cartes recherchées", "/fr/collection/wanted"],
] as const)("links to the wanted list in %s", (locale, name, href) => {
  const dialog = { open: false, onOpenChange: vi.fn() };
  renderWithProviders(
    <CollectionPageHeader rows={[]} addDialog={dialog} importDialog={dialog} />,
    { locale }
  );

  expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
});
