/**
 * The collection's Copy button answers when the browser refuses the clipboard:
 * the page says the list was not copied and points to the CSV file beside it.
 *
 * Sociable at the HTTP boundary: the real page, collection store and catalogs.
 * MSW serves `GET /api/collection`; the browser's clipboard is the only double.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";
import { useCollectionStore } from "@/lib/collection/store";
import { setupMsw } from "@/test/msw";
import { renderWithIntl } from "@/test/render-with-intl";
import { CollectionPageClient } from "./CollectionPageClient";

setupMsw(
  http.get("/api/collection", () =>
    HttpResponse.json([
      {
        id: "owned-sol-ring",
        scryfallId: "printing-sol-ring",
        name: "Sol Ring",
        quantity: 2,
        price: 1.5,
        foil: false,
        condition: "NM",
        acquiredAt: null,
        imageUri: "",
        createdAt: "2026-12-01T00:00:00.000Z",
      },
    ])
  )
);

beforeEach(() => {
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
});

it("says the collection was not copied, and to take the file, when the browser refuses", async () => {
  const user = userEvent.setup();
  vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
    new DOMException("denied", "NotAllowedError")
  );
  renderWithIntl(<CollectionPageClient />, { locale: "fr" });

  await user.click(await screen.findByRole("button", { name: "Copier" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Impossible de copier. Téléchargez plutôt le fichier."
  );
  expect(screen.getByRole("button", { name: "Copier" })).toBeVisible();
});
