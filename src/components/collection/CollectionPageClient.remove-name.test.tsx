/**
 * The collection's Remove buttons name the card they remove (I-04, AC-04-07
 * and AC-04-08; WCAG 2.2 SC 2.4.6, https://www.w3.org/TR/WCAG22/#headings-and-labels,
 * read 2026-12-06). Each was named "Remove from collection", the same on every
 * card, so a screen reader listing the page's buttons could not tell which
 * card each one removes. The Change art button beside it already says
 * "Change art for <card>". The grid's button shows the word "Remove", which
 * its name keeps, so a speech user can still say it (SC 2.5.3).
 *
 * Rendered with the real catalogues, which `CollectionPageClient.test.tsx`
 * replaces with bare keys, and no module stand-ins: `fetch` serves one owned
 * card and answers every other request with a 404.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/render";
import { useCollectionStore } from "@/lib/collection/store";
import { CollectionPageClient } from "./CollectionPageClient";

/** One owned card as `GET /api/collection` sends it. */
const GRIZZLY_BEARS = {
  id: "owned-bears",
  scryfallId: "bears-1",
  name: "Grizzly Bears",
  quantity: 1,
  foil: false,
  condition: "NM",
  acquiredAt: null,
  price: 0.25,
  imageUri: "",
  createdAt: "2024-01-01T00:00:00.000Z",
};

/** Serves a collection of Grizzly Bears alone; every other request gets a 404. */
function serveGrizzlyBears(): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input);
      return url === "/api/collection"
        ? Response.json([GRIZZLY_BEARS])
        : new Response(null, { status: 404 });
    })
  );
}

beforeEach(() => {
  // The page remembers the layout an earlier test chose.
  localStorage.clear();
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
  serveGrizzlyBears();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CollectionPageClient Remove button name", () => {
  it("names a list row's Remove button after its card", async () => {
    renderWithProviders(<CollectionPageClient />);
    await screen.findByRole("button", { name: "Change art for Grizzly Bears" });

    expect(
      screen.getByRole("button", {
        name: "Remove Grizzly Bears from collection",
      })
    ).toBeInTheDocument();
  });

  it("names a grid card's Remove button after its card, keeping its visible word", async () => {
    renderWithProviders(<CollectionPageClient />);
    await screen.findByRole("button", { name: "Change art for Grizzly Bears" });

    await userEvent.click(screen.getByRole("button", { name: "Grid view" }));

    expect(
      screen.getByRole("button", {
        name: "Remove Grizzly Bears from collection",
      })
    ).toHaveTextContent("Remove");
  });

  it("names the Remove button in the player's language", async () => {
    renderWithProviders(<CollectionPageClient />, { locale: "fr" });
    await screen.findByRole("button", {
      name: "Changer l'art pour Grizzly Bears",
    });

    expect(
      screen.getByRole("button", {
        name: "Retirer Grizzly Bears de la collection",
      })
    ).toBeInTheDocument();
  });
});
