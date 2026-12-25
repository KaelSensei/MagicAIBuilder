/**
 * Saving a deck on the device, as its owner sees it (I-19 slices 2 and 5): the
 * cost before, the progress, what happens when it fails, the replacement of
 * another deck, and the deletion.
 *
 * Sociable: the real use case and texts, on a device held in memory.
 */
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { offlineDeckOf, pictureUrlsOf } from "@/lib/offline/offline-deck";
import { createDeckSaver } from "@/lib/offline/save-deck";
import { anApiDeck } from "@/lib/offline/testing/offline-copy-builder";
import { OfflineDevice } from "@/lib/offline/testing/offline-device";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { OfflineDeckDialog } from "./OfflineDeckDialog";

const PICTURES = [...pictureUrlsOf(offlineDeckOf(anApiDeck()))];

let device: OfflineDevice;
const onClose = vi.fn();

/** Opens the dialog on a deck of the player. */
function openDialog(
  deck = { id: "deck-1", name: "Goblin Night" },
  locale: TestLocale = "en"
) {
  const user = userEvent.setup();
  const view = renderWithIntl(
    <OfflineDeckDialog
      deck={deck}
      onClose={onClose}
      saver={createDeckSaver(device.saveDeckDeps())}
    />,
    { locale }
  );
  return { user, ...view };
}

const button = (name: string) => screen.findByRole("button", { name });

/** Saves the deck from start to end. */
async function saveDeck(): Promise<void> {
  const { user, unmount } = openDialog();
  await user.click(await button("Download"));
  await screen.findByRole("link", { name: "Open the saved deck" });
  unmount();
}

/** Holds every picture back until the returned function is called. */
function holdPictures(): () => void {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  device.onPicture = () => held;
  return release;
}

beforeEach(() => {
  window.localStorage.clear();
  device = new OfflineDevice();
});

afterEach(() => {
  onClose.mockClear();
});

describe("before the download", () => {
  it("says what it costs, calls it an estimate, and downloads nothing yet", async () => {
    openDialog();

    expect(
      screen.getByRole("dialog", { name: "Read Goblin Night offline" })
    ).toBeInTheDocument();
    // Four images of 47 kB and the page's 1.3 MB.
    expect(await screen.findByText("About 1.5 MB to download")).toBeVisible();
    expect(
      screen.getByText(/estimate for 4 card images and the page/)
    ).toBeVisible();
    expect(screen.getByText(/signing out deletes it/)).toBeVisible();
    expect(screen.getByText(/until Jan 1, 2027/)).toBeVisible();
    expect(device.picturesAsked).toEqual([]);
    expect(device.copies.ids()).toEqual([]);
  });

  it("names the deck it would replace, on the button too", async () => {
    await saveDeck();
    device.deck = anApiDeck({ id: "deck-2", name: "Elves" });
    const { user } = openDialog({ id: "deck-2", name: "Elves" });

    expect(
      await screen.findByText(/^Goblin Night is saved on this device now/)
    ).toBeVisible();
    expect(device.leases.current()?.deckId).toBe("deck-1");

    await user.click(await button("Replace and download"));
    await screen.findByText("Elves is saved on this device.");
    expect(device.leases.current()?.deckId).toBe("deck-2");
  });

  it("reads in French", async () => {
    openDialog(undefined, "fr");

    expect(
      await screen.findByText(/^Environ 1,5\sMo à télécharger$/)
    ).toBeVisible();
    expect(await button("Télécharger")).toBeVisible();
  });
});

describe("the download", () => {
  it("shows how far it is, then the size and the date of the copy", async () => {
    const release = holdPictures();
    const { user } = openDialog();
    await user.click(await button("Download"));

    const bar = await screen.findByRole("progressbar", {
      name: "Download progress",
    });
    expect(bar).toHaveAttribute("max", "4");
    expect(bar).toHaveAttribute("value", "0");
    expect(screen.getByText("0 of 4 card images")).toBeVisible();

    await act(async () => release());

    expect(
      await screen.findByText("Goblin Night is saved on this device.")
    ).toBeVisible();
    expect(screen.getByText(/^Saved on Dec 25, 2026/)).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Open the saved deck" })
    ).toHaveAttribute("href", "/offline/en");
  });

  it("stops when the player cancels, and says that nothing changed", async () => {
    const release = holdPictures();
    const { user } = openDialog();
    await user.click(await button("Download"));
    await user.click(await button("Cancel the download"));
    await act(async () => release());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The download was cancelled. Nothing changed on this device."
    );
    expect(device.copies.ids()).toEqual([]);
    expect(onClose).not.toHaveBeenCalled();

    await user.click(await button("Try again"));
    expect(await button("Download")).toBeVisible();
  });

  it("is cancelled, not hidden, by the dialog's close button", async () => {
    const release = holdPictures();
    const { user } = openDialog();
    await user.click(await button("Download"));
    await user.click(await button("Close"));
    await act(async () => release());

    expect(await screen.findByRole("alert")).toHaveTextContent("cancelled");
    expect(onClose).not.toHaveBeenCalled();

    await user.click(await button("Close"));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("stops when the player leaves the page", async () => {
    const release = holdPictures();
    const { user, unmount } = openDialog();
    await user.click(await button("Download"));
    unmount();
    await act(async () => release());

    await vi.waitFor(() => expect(device.copies.ids()).toEqual([]));
    expect(device.leases.current()).toBeNull();
  });

  it("says which images are missing, and fetches only those again", async () => {
    device.failingPictures.add(PICTURES[0] ?? "");
    const { user } = openDialog();
    await user.click(await button("Download"));

    expect(
      await screen.findByText(/^One card image could not be downloaded/)
    ).toBeVisible();

    device.failingPictures.clear();
    device.picturesAsked.length = 0;
    await user.click(await button("Download the missing images"));

    await vi.waitFor(() =>
      expect(screen.queryByText(/could not be downloaded/)).toBeNull()
    );
    await screen.findByText("Goblin Night is saved on this device.");
    expect(device.picturesAsked).toEqual([PICTURES[0]]);
  });
});

describe("a deck that cannot be saved", () => {
  it.each([
    ["the device is full", () => device.copies.fillAfter(2), "no room left"],
    [
      "the connection drops",
      () => (device.pageFailure = new TypeError("Failed to fetch")),
      "Check your connection",
    ],
  ])("says what to do when %s", async (_when, fail, advice) => {
    const { user } = openDialog();
    const start = await button("Download");
    fail();
    await user.click(start);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(advice);
    expect(alert).toHaveTextContent("Nothing changed on this device.");
    expect(await button("Try again")).toBeVisible();
  });

  it("says that the browser cannot, before it offers a download", async () => {
    device.isSupported = false;
    openDialog();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This browser cannot keep a deck"
    );
    expect(screen.queryByRole("button", { name: "Download" })).toBeNull();
  });
});

describe("a deck saved already", () => {
  it("shows its date, and offers to download it again or to open it", async () => {
    await saveDeck();
    openDialog();

    expect(await screen.findByText(/^Saved on Dec 25, 2026/)).toBeVisible();
    expect(await button("Download again")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Open the saved deck" })
    ).toBeVisible();
  });

  it("is deleted once the player confirms, and not before", async () => {
    await saveDeck();
    const { user } = openDialog();
    await user.click(await button("Delete from this device"));

    const question = await screen.findByRole("dialog", {
      name: "Delete the saved deck?",
    });
    expect(question).toHaveTextContent(
      "Your deck on the site does not change."
    );
    await user.click(within(question).getByRole("button", { name: "Cancel" }));
    expect(device.copies.ids()).toEqual(["copy-1"]);

    await user.click(await button("Delete from this device"));
    await user.click(await button("Delete"));

    expect(
      await screen.findByText("The saved deck was deleted from this device.")
    ).toBeVisible();
    expect(device.copies.ids()).toEqual([]);
    expect(device.leases.current()).toBeNull();
  });
});
