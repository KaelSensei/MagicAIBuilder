/**
 * What the bulk-edit dialog does over time once a save succeeds or it closes.
 *
 * A successful save closes the dialog 1.2 s later, and every close clears the
 * status line 200 ms later, once the closing animation is over. These tests
 * pin both delays, and that neither timer outlives the dialog: a timer that
 * fires after a test's environment is gone fails the whole run with an
 * unhandled error, and in the app it updates a dialog the player has left.
 *
 * Sociable: the real modal, the real deck store and the real deck client. The
 * deck API is the shared in-memory fake, served at the HTTP boundary by MSW
 * (`test/fake-deck-client.ts`, ADR 0005). An edit only removes a line, so no
 * card lookup is sent. Fake timers stand in for the delays. They also move on
 * with real time, because Testing Library's waits sleep on a `setTimeout`
 * that only a Jest clock would advance for them.
 */
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { installFakeDeckClient } from "@/test/fake-deck-client";
import { renderWithProviders } from "@/test/render";
import { BulkEditOpener } from "./testing/bulk-edit-opener";

installFakeDeckClient();

/** How long the saved line shows before the dialog closes itself. */
const CLOSE_AFTER_SAVE_MS = 1200;
/** The closing animation the status reset waits for. */
const RESET_AFTER_CLOSE_MS = 200;

/** The deck the player has open: two ramp cards. */
const DECK = aDeck({
  cards: [
    aDeckCard({ id: "sol-ring-row", name: "Sol Ring", category: "ramp" }),
    aDeckCard({ id: "signet-row", name: "Arcane Signet", category: "ramp" }),
  ],
});

/** Renders the modal over the open deck and opens it. */
function renderOpenDialog(): ReturnType<typeof renderWithProviders> {
  useDeckStore.setState({
    decks: { [DECK.id]: DECK },
    activeDeckId: DECK.id,
    undoStack: [],
  });
  const view = renderWithProviders(
    <BulkEditOpener deck={DECK} />
  );
  openDialog();
  return view;
}

function openDialog(): void {
  fireEvent.click(screen.getByRole("button", { name: "Open bulk edit" }));
}

function closeByHand(): void {
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
}

/** Keeps only the Sol Ring line, saves, and waits for the saved line. */
async function saveWithoutSignet(): Promise<void> {
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "1 Sol Ring" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByText("Saved 1 card successfully.");
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/**
 * Runs the zero-delay timers React and Radix queue for themselves, so a count
 * taken next sees only what outlives the dialog.
 */
function pendingTimersAfterUnmount(unmount: () => void): number {
  unmount();
  advance(0);
  return vi.getTimerCount();
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

describe("BulkEditModal — closing after a save", () => {
  it("closes itself 1.2 s after a successful save", async () => {
    renderOpenDialog();

    await saveWithoutSignet();
    advance(CLOSE_AFTER_SAVE_MS / 2);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    advance(CLOSE_AFTER_SAVE_MS / 2);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  // I-37 requirement 7.6: a tag the deck does not keep is reported, never dropped in silence.
  it("stays open after a save that left tags out, to name them", async () => {
    renderOpenDialog();
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "1 Sol Ring #Ramp" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText("Saved 1 card successfully.");
    advance(CLOSE_AFTER_SAVE_MS + RESET_AFTER_CLOSE_MS);

    expect(
      screen.getByText(
        "Tags and labels left out, a deck does not keep them (1 card): #Ramp"
      )
    ).toBeInTheDocument();
  });

  it("stays open after a save that left out lines with 0 copies, to name them", async () => {
    renderOpenDialog();
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "1 Sol Ring\n0 Island" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText("Saved 1 card successfully.");
    advance(CLOSE_AFTER_SAVE_MS + RESET_AFTER_CLOSE_MS);

    expect(
      screen.getByText("Lines with 0 copies, left out: Island")
    ).toBeInTheDocument();
  });

  it("clears the saved line once it has closed, so the next opening starts afresh", async () => {
    renderOpenDialog();
    await saveWithoutSignet();

    advance(CLOSE_AFTER_SAVE_MS + RESET_AFTER_CLOSE_MS);
    openDialog();

    expect(
      screen.queryByText("Saved 1 card successfully.")
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  });

  it("still clears the saved line from a dialog reopened before the reset ran", async () => {
    renderOpenDialog();
    await saveWithoutSignet();
    advance(CLOSE_AFTER_SAVE_MS + RESET_AFTER_CLOSE_MS / 2);

    openDialog();
    advance(RESET_AFTER_CLOSE_MS);

    expect(
      screen.queryByText("Saved 1 card successfully.")
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  });

  it("shows no saved line, and an enabled Save button, when reopened before the reset", async () => {
    renderOpenDialog();
    await saveWithoutSignet();

    closeByHand();
    advance(RESET_AFTER_CLOSE_MS / 2);
    openDialog();

    expect(
      screen.queryByText("Saved 1 card successfully.")
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  });

  it("stays open when reopened within 1.2 s of a save", async () => {
    renderOpenDialog();
    await saveWithoutSignet();

    closeByHand();
    advance(500);
    openDialog();
    advance(CLOSE_AFTER_SAVE_MS);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  // The list is saved as shown, so no request is sent: the deck client's
  // request timeout and the HTTP stack's own timers would stay in the count.
  it("leaves no close running once it is unmounted after a save, so nothing updates after it is gone", async () => {
    const consoleError = vi.spyOn(console, "error");
    const { unmount } = renderOpenDialog();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText("Saved 2 cards successfully.");

    expect(pendingTimersAfterUnmount(unmount)).toBe(0);
    advance(CLOSE_AFTER_SAVE_MS + RESET_AFTER_CLOSE_MS);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("leaves no status reset running once it is unmounted after a close", () => {
    const { unmount } = renderOpenDialog();

    closeByHand();

    expect(pendingTimersAfterUnmount(unmount)).toBe(0);
  });
});
