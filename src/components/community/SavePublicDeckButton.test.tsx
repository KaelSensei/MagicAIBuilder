import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import { PublicDeckActions } from "@/components/profile/PublicDeckActions";
import { SavePublicDeckButton } from "./SavePublicDeckButton";

vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

describe("SavePublicDeckButton", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("saves a public deck into the selected private folder", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            folders: [{ id: "f1", name: "Ideas", savedDecks: [] }],
            unfiled: [],
          })
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ saved: true, folderId: "f1" }), {
          status: 201,
        })
      );

    renderWithIntl(
      <SavePublicDeckButton deckId="deck-1" isSignedIn isOwner={false} />
    );
    fireEvent.click(screen.getByRole("button", { name: "Save to a folder" }));
    fireEvent.change(await screen.findByLabelText(/folder/i), {
      target: { value: "f1" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

    await waitFor(() => expect(screen.getByText(/saved/i)).toBeInTheDocument());
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/community/decks/deck-1/save",
      expect.objectContaining({ body: JSON.stringify({ folderId: "f1" }) })
    );
  });

  // The page's main actions hold a "Save" of their own, which files the deck
  // nowhere. With one name for both, one still read "Save" once the deck was saved.
  it.each([
    ["en", ["Save deck", "Save to a folder"]],
    ["fr", ["Enregistrer le deck", "Enregistrer dans un dossier"]],
  ] as const)(
    "has another name than the page's plain save, which says what it adds (%s)",
    (locale, names) => {
      renderWithIntl(
        <>
          <PublicDeckActions deckId="deck-1" deckName="Angels" isSignedIn />
          <SavePublicDeckButton deckId="deck-1" isSignedIn isOwner={false} />
        </>,
        { locale }
      );

      expect(
        screen
          .getAllByRole("button", { name: /^(Save|Enregistrer)/ })
          .map(
            (button) => button.getAttribute("aria-label") ?? button.textContent
          )
      ).toEqual(names);
    }
  );

  // I-117 requirement 6.1.
  it("is at least 44 px high under a finger", () => {
    renderWithIntl(
      <SavePublicDeckButton deckId="deck-1" isSignedIn isOwner={false} />
    );

    expect(
      screen.getByRole("button", { name: "Save to a folder" })
    ).toHaveClass("[@media(pointer:coarse)]:min-h-11");
  });

  it("stays hidden for anonymous viewers and deck owners", () => {
    const anonymous = renderWithIntl(
      <SavePublicDeckButton
        deckId="deck-1"
        isSignedIn={false}
        isOwner={false}
      />
    );
    expect(
      screen.queryByRole("button", { name: "Save to a folder" })
    ).toBeNull();
    anonymous.unmount();
    renderWithIntl(<SavePublicDeckButton deckId="deck-1" isSignedIn isOwner />);
    expect(
      screen.queryByRole("button", { name: "Save to a folder" })
    ).toBeNull();
  });
});
