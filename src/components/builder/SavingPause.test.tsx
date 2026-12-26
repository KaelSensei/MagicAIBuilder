/**
 * The "Saving is paused" notice: what the player reads and hears while the
 * site cannot save, and once it can again (I-71 slice 11).
 *
 * Sociable: the real store, its keeper, the deck client over the in-memory
 * deck API, the toasts and the catalogues.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Modal } from "@/components/ui/Modal";
import { ToastContainer } from "@/components/ui/Toast";
import { useToastStore } from "@/hooks/useToast";
import { useDeckStore } from "@/lib/deck/store";
import {
  DeckApiRefusal,
  emptyApiDeck,
  installFakeDeckClient,
} from "@/test/fake-deck-client";
import { renderWithIntl } from "@/test/render-with-intl";
import { SavingPause } from "./SavingPause";

const api = installFakeDeckClient();
const DECK_ID = "deck-1";
const DATABASE_DOWN = new DeckApiRefusal(503, "Unavailable");

const store = () => useDeckStore.getState();

/** Renames the deck while the site cannot save, and waits for the pause. */
async function renameWhileDown(): Promise<void> {
  api.updateDeck.mockRejectedValueOnce(DATABASE_DOWN);
  act(() => {
    void store().renameDeck(DECK_ID, "Goblins");
  });
  await waitFor(() => expect(store().isSavingPaused).toBe(true));
}

beforeEach(async () => {
  api.seedDeck({ ...emptyApiDeck(DECK_ID, "Artifacts"), version: 1 });
  useDeckStore.setState({ decks: {}, activeDeckId: null, undoStack: [] });
  await store().setActiveDeck(DECK_ID);
});

afterEach(() => {
  useToastStore.setState({ toasts: [] });
});

describe("SavingPause", () => {
  it("says nothing while saving works", () => {
    renderWithIntl(<SavingPause />);

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it.each([
    {
      locale: "en",
      title: "Saving is paused",
      unsaved: "Not saved yet: the deck’s name",
      retry: "Try again now",
      recovered: "Saving works again. All your changes are saved.",
    },
    {
      locale: "fr",
      title: "Enregistrement en pause",
      unsaved: "Pas encore enregistré : le nom du deck",
      retry: "Réessayer maintenant",
      recovered:
        "L’enregistrement a repris. Toutes vos modifications sont enregistrées.",
    },
  ] as const)(
    "names what is not saved, tries again on the button and says when it is saved ($locale)",
    async ({ locale, title, unsaved, retry, recovered }) => {
      renderWithIntl(
        <>
          <SavingPause />
          <ToastContainer />
        </>,
        { locale }
      );
      await renameWhileDown();

      const heard = screen.getByRole("status");
      expect(within(heard).getByText(title)).toBeVisible();
      // The list changes as edits wait, so it stays out of what is announced.
      expect(heard).not.toHaveTextContent(unsaved);
      expect(screen.getByText(unsaved)).toBeVisible();
      expect(screen.queryByText(recovered)).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: retry }));

      expect(await screen.findByText(recovered)).toBeVisible();
      expect(screen.queryByText(title)).not.toBeInTheDocument();
      expect(api.savedDeck(DECK_ID)?.name).toBe("Goblins");
      // The button is gone: the focus stays at the notice's place.
      expect(document.body).not.toHaveFocus();
    }
  );

  it("tells the player who goes to another page that the edits still wait, until they are saved", async () => {
    const { rerender } = renderWithIntl(
      <>
        <SavingPause />
        <ToastContainer />
      </>
    );
    await renameWhileDown();

    rerender(<ToastContainer />);
    const waiting = /your last changes are not saved yet/;
    expect(await screen.findByText(waiting)).toBeVisible();

    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(
      await screen.findByText("Saving works again. All your changes are saved.")
    ).toBeVisible();
    await waitFor(() =>
      expect(screen.queryByText(waiting)).not.toBeInTheDocument()
    );
  });

  it("tells the player whose last edit fails just after they left the builder", async () => {
    const { rerender } = renderWithIntl(
      <>
        <SavingPause />
        <ToastContainer />
      </>
    );
    let fail: (error: Error) => void = () => undefined;
    api.updateDeck.mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        fail = reject;
      })
    );
    act(() => {
      void store().renameDeck(DECK_ID, "Goblins");
    });
    await waitFor(() => expect(api.updateDeck).toHaveBeenCalled());

    rerender(<ToastContainer />);
    fail(DATABASE_DOWN);

    expect(
      await screen.findByText(/your last changes are not saved yet/)
    ).toBeVisible();
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(store().isSavingPaused).toBe(false));
  });

  it("tells it over an open dialog, which covers the notice", async () => {
    renderWithIntl(
      <>
        <SavingPause />
        <Modal open onClose={() => undefined} title="Import">
          <p>A deck list</p>
        </Modal>
        <ToastContainer />
      </>
    );

    await renameWhileDown();

    expect(
      await screen.findByText(/Keep this page open, they are sent again/)
    ).toBeVisible();
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(store().isSavingPaused).toBe(false));
  });
});
