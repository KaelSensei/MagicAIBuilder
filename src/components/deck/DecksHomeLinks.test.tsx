/** The ways from My Decks to the other lists of decks. */
import { screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { AppRouter } from "@/test/app-router";
import { renderWithProviders } from "@/test/render";
import { DecksHomeLinks } from "./DecksHomeLinks";

it("leads to the saved decks and to the official precons, each a thumb's size", () => {
  renderWithProviders(
    <AppRouter path="/fr/decks">
      <DecksHomeLinks />
    </AppRouter>,
    { locale: "fr" }
  );

  const links = screen.getAllByRole("link");
  expect(
    links.map((link) => [link.textContent, link.getAttribute("href")])
  ).toEqual([
    ["Decks enregistrés", "/fr/saved-decks"],
    ["Precons officiels", "/fr/precons"],
    ["Projets de decks", "/fr/projects"],
  ]);
  for (const link of links) {
    expect(link).toHaveClass(...TOUCH_MIN_HEIGHT.split(" "));
  }
});
