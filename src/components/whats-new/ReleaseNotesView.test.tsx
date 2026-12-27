/**
 * The release notes as a player reads and filters them (I-52 requirement 1.7).
 *
 * Sociable: real catalogs and the real next-intl `Link`, so an address carries
 * the locale prefix a player follows. The releases are the test's own, so that
 * the next real one breaks nothing here.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { LocalizedRelease } from "@/lib/whats-new/release-note";
import { renderWithProviders } from "@/test/render";
import { ReleaseNotesView } from "./ReleaseNotesView";

const RELEASES: readonly LocalizedRelease[] = [
  {
    version: "0.2.0",
    releasedOn: "2026-12-25",
    notes: [
      {
        kind: "new",
        text: "Importez votre collection.",
        link: { href: "/collection", label: "Ouvrir ma collection" },
      },
      { kind: "fixed", text: "Annuler rétablit les exemplaires." },
    ],
  },
  {
    version: "0.1.0",
    releasedOn: "2026-03-20",
    notes: [{ kind: "new", text: "Construisez un deck." }],
  },
];

function showFrench(releases = RELEASES) {
  renderWithProviders(
    <ReleaseNotesView releases={releases} feedHref="/feed" />,
    {
      locale: "fr",
    }
  );
}

/** What each release on screen says, from top to bottom. */
function shownReleases(): readonly (readonly (string | null)[])[] {
  return screen.getAllByRole("region").map((region) => [
    within(region).getByRole("heading", { level: 2 }).textContent,
    ...within(region)
      .getAllByRole("listitem")
      .map((note) => note.textContent),
  ]);
}

describe("the release notes page", () => {
  it("shows each version in the order given, its notes with their kind in words", () => {
    showFrench();

    expect(
      screen.getByRole("heading", { level: 1, name: "Nouveautés" })
    ).toBeVisible();
    expect(shownReleases()).toEqual([
      [
        "Version 0.2.0",
        "NouveauImportez votre collection. Ouvrir ma collection",
        "CorrigéAnnuler rétablit les exemplaires.",
      ],
      ["Version 0.1.0", "NouveauConstruisez un deck."],
    ]);
  });

  it("dates each version in the reader's language", () => {
    showFrench();

    const date = screen.getByText("25 décembre 2026");
    expect(date).toHaveAttribute("datetime", "2026-12-25");
  });

  it("gives each version the address its feed entry leads to", () => {
    showFrench();

    expect(
      screen.getByRole("region", { name: "Version 0.2.0" })
    ).toHaveAttribute("id", "v0.2.0");
  });

  it("leads to the page a note is about, in the reader's language", () => {
    showFrench();

    expect(
      screen.getByRole("link", { name: "Ouvrir ma collection" })
    ).toHaveAttribute("href", "/fr/collection");
  });

  it("offers the feed", () => {
    showFrench();

    expect(
      screen.getByRole("link", {
        name: "Suivre dans un lecteur de flux (Atom)",
      })
    ).toHaveAttribute("href", "/feed");
  });

  it("keeps one kind of change, leaves out a version with none, and shows all again", async () => {
    showFrench();
    const filter = screen.getByRole("group", {
      name: "Changements à afficher",
    });

    await userEvent.click(
      within(filter).getByRole("button", { name: "Corrigé" })
    );
    expect(shownReleases()).toEqual([
      ["Version 0.2.0", "CorrigéAnnuler rétablit les exemplaires."],
    ]);

    await userEvent.click(within(filter).getByRole("button", { name: "Tous" }));
    expect(shownReleases()).toHaveLength(2);
  });

  it("offers no kind that no version has", () => {
    showFrench();

    expect(
      screen.getAllByRole("button").map((button) => button.textContent)
    ).toEqual(["Tous", "Nouveau", "Corrigé"]);
  });
});
