/**
 * The offline page (I-19 slice 3): the saved deck, read at a table with no
 * connection.
 *
 * Sociable: the real use case, on a device held in memory, with only the
 * messages the page ships, so a text it lacks fails here.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { offlineMessagesOf } from "@/lib/offline/offline-messages";
import { createSavedCopy } from "@/lib/offline/saved-copy";
import { createDeckSaver } from "@/lib/offline/save-deck";
import { anApiDeck } from "@/lib/offline/testing/offline-copy-builder";
import { NOON, OfflineDevice } from "@/lib/offline/testing/offline-device";
import { testMessages } from "@/test/intl-catalogs";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { OfflineReader } from "./OfflineReader";

const DAY = 24 * 60 * 60 * 1000;
const KRENKO = "Krenko, Mob Boss";
const LANDING = "Legion's Landing // Adanto, the First Fort";

let device: OfflineDevice;

/** Saves the deck, then cuts the connection. */
async function saveAndDisconnect(): Promise<void> {
  const saver = createDeckSaver(device.saveDeckDeps());
  const answer = await saver.plan("deck-1");
  if (answer.kind !== "planned") throw new Error(answer.reason);
  await saver.save(answer.plan, {
    locale: "en",
    signal: new AbortController().signal,
    onProgress: () => undefined,
  });
  device.session = { kind: "unknown" };
}

function openPage(locale: TestLocale = "en") {
  renderWithIntl(
    <OfflineReader savedCopy={createSavedCopy(device.savedCopyDeps())} />,
    { locale, messages: offlineMessagesOf(testMessages(locale)) }
  );
  return userEvent.setup();
}

const heading = (name: string) => screen.findByRole("heading", { name });

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/offline/en");
  device = new OfflineDevice();
  let count = 0;
  URL.createObjectURL = vi.fn(() => `blob:picture-${++count}`);
  URL.revokeObjectURL = vi.fn();
});

describe("the saved deck without a connection", () => {
  it("shows its date first, then the commander, the list, the sideboard, the tokens and the primer", async () => {
    const cards = anApiDeck().cards;
    const [first] = cards;
    device.deck = anApiDeck({
      cards: [
        ...cards,
        ...(first
          ? [
              {
                ...first,
                id: "row-side",
                name: "Pyroblast",
                category: "instant" as const,
                isCommander: false,
                zone: "sideboard" as const,
              },
            ]
          : []),
      ],
    });
    await saveAndDisconnect();
    openPage();

    await heading("Goblin Night");
    expect(screen.getByText(/^Saved on Dec 25, 2026/)).toBeVisible();
    expect(screen.getByText(/since then are not here/)).toBeVisible();
    expect(screen.getByText("Read only")).toBeVisible();
    expect(
      screen.getByText(/Editing, prices and search .* need one/)
    ).toBeVisible();
    expect(screen.getByRole("button", { name: KRENKO })).toBeVisible();
    expect(screen.getByRole("button", { name: "30 Mountain" })).toBeVisible();
    expect(await heading("Sideboard")).toBeVisible();
    expect(screen.getByRole("button", { name: "Pyroblast" })).toBeVisible();
    expect(await heading("Tokens and emblems")).toBeVisible();
    expect(screen.getByText("Goblin · 1/1 · token")).toBeVisible();
    expect(await heading("Primer")).toBeVisible();
    expect(
      screen.getByText("Make tokens with Krenko, Mob Boss.")
    ).toBeVisible();
  });

  it("shows a primer's video as a link: no player, no play button", async () => {
    device.deck = anApiDeck({
      description: "[Piloting](https://youtu.be/dQw4w9WgXcQ)",
    });
    await saveAndDisconnect();
    openPage();

    expect(
      await screen.findByRole("link", { name: "Piloting" })
    ).toHaveAttribute("href", "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(screen.queryByRole("button", { name: /Play/ })).toBeNull();
  });

  it("offers no way to edit: the search box is the only field", async () => {
    await saveAndDisconnect();
    openPage();
    await heading("Goblin Night");

    expect(screen.getAllByRole("searchbox")).toHaveLength(1);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("spinbutton")).toBeNull();
    expect(
      screen.queryByRole("button", { name: /edit|add|remove|move/i })
    ).toBeNull();
    for (const link of screen.queryAllByRole("link")) {
      expect(link).toHaveAccessibleName(/needs a connection/);
    }
  });

  it("says what is missing in a deck without a primer or tokens", async () => {
    device.deck = anApiDeck({ cards: [], description: "" });
    await saveAndDisconnect();
    openPage();

    await heading("Goblin Night");
    expect(screen.getByText("No cards yet")).toBeVisible();
    expect(screen.getByText("This deck has no primer.")).toBeVisible();
    expect(screen.getByText(/names a token or an emblem/)).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Sideboard" })).toBeNull();
  });

  it("reads in French", async () => {
    await saveAndDisconnect();
    openPage("fr");

    expect(
      await screen.findByText(/^Enregistré le 25 déc. 2026/)
    ).toBeVisible();
    expect(screen.getByText("Lecture seule")).toBeVisible();
  });
});

describe("a card at the table", () => {
  it("shows the saved picture and the text, and enlarges each on a press", async () => {
    await saveAndDisconnect();
    const user = openPage();
    await user.click(await screen.findByRole("button", { name: KRENKO }));

    const dialog = screen.getByRole("dialog", { name: KRENKO });
    const card = within(dialog);
    expect(card.getByRole("img", { name: KRENKO })).toHaveAttribute(
      "src",
      expect.stringMatching(/^blob:/)
    );
    expect(card.getByText("Legendary Creature — Goblin Warrior")).toBeVisible();
    expect(card.getByText(/^{T}: Create two 1\/1 red/)).toBeVisible();
    expect(card.getByText("Power and toughness: 3/3")).toBeVisible();

    for (const name of ["Larger image", "Larger text"]) {
      const control = card.getByRole("button", { name });
      expect(control).toHaveAttribute("aria-pressed", "false");
      await user.click(control);
      expect(control).toHaveAttribute("aria-pressed", "true");
    }
  });

  it("turns a double-faced card over, and starts the next card on its front", async () => {
    await saveAndDisconnect();
    const user = openPage();
    await user.click(await screen.findByRole("button", { name: LANDING }));
    const card = within(screen.getByRole("dialog"));
    expect(card.getByRole("img", { name: "Legion's Landing" })).toBeVisible();

    await user.click(card.getByRole("button", { name: "Show the other side" }));

    expect(
      card.getByRole("img", { name: "Adanto, the First Fort" })
    ).toBeVisible();
    expect(card.getByText("Legendary Land")).toBeVisible();

    await user.click(card.getByRole("button", { name: "Next card" }));
    expect(
      card.queryByRole("button", { name: "Show the other side" })
    ).toBeNull();
    await user.click(card.getByRole("button", { name: "Previous card" }));
    expect(card.getByRole("img", { name: "Legion's Landing" })).toBeVisible();
  });

  it("shows the text of a card whose picture was not saved, and counts such cards", async () => {
    const krenko = anApiDeck().cards[0]?.imageUri ?? "";
    device.failingPictures.add(krenko);
    await saveAndDisconnect();
    const user = openPage();

    expect(
      await screen.findByText(/^One card has no image in this copy/)
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: KRENKO }));
    const card = within(screen.getByRole("dialog"));
    expect(card.queryByRole("img")).toBeNull();
    expect(
      card.getByText("This image is not in the saved copy.")
    ).toBeVisible();
    expect(card.getByText(/^{T}: Create two/)).toBeVisible();
  });
});

describe("a page the player asked for", () => {
  it("is offered again, and said to need a connection", async () => {
    window.history.replaceState(
      null,
      "",
      "/offline/en?from=%2Fdecks%3Fsort%3Dname"
    );
    await saveAndDisconnect();
    openPage();

    expect(
      await screen.findByText(/^The page you asked for needs a connection/)
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: /^Try that page again/ })
    ).toHaveAttribute("href", "/decks?sort=name");
  });

  it.each([
    "https://evil.test/",
    "//evil.test",
    "/\\evil.test",
    "javascript:alert(1)",
  ])("never leads to another site: %s", async (from) => {
    window.history.replaceState(
      null,
      "",
      `/offline/en?from=${encodeURIComponent(from)}`
    );
    await saveAndDisconnect();
    openPage();
    await heading("Goblin Night");

    for (const link of screen.getAllByRole("link")) {
      expect(link).toHaveAttribute(
        "href",
        expect.stringMatching(/^\/(?![/\\])/)
      );
    }
  });
});

describe("a deck that may not be read", () => {
  it.each([
    [
      "its sign-in has ended",
      () => (device.time = NOON + 8 * DAY),
      "The saved deck was deleted",
    ],
    [
      "another account is signed in",
      () => (device.session = OfflineDevice.signedIn("player-b")),
      "The saved deck was deleted",
    ],
    [
      "nobody is signed in",
      () => (device.session = { kind: "signedOut" }),
      "The saved deck was deleted",
    ],
    [
      "the clock is behind",
      () => (device.time = NOON - DAY),
      "Check this device’s clock",
    ],
    [
      "the browser cleared it",
      () => void device.copies.keepOnly(null),
      "The saved deck cannot be opened",
    ],
  ])(
    "shows neither its name nor a card when %s",
    async (_when, change, title) => {
      await saveAndDisconnect();
      change();
      openPage();

      expect(await heading(title)).toBeVisible();
      expect(document.body).not.toHaveTextContent(/Goblin|Krenko|Mountain/);
    }
  );

  it("says how to save a deck when none is", async () => {
    device.session = { kind: "unknown" };
    openPage();

    expect(await heading("No deck is saved on this device")).toBeVisible();
    expect(screen.getByText(/choose “Save for offline”/)).toBeVisible();
  });

  it("leaves the screen at once when the account signs out in another tab", async () => {
    await saveAndDisconnect();
    openPage();
    await heading("Goblin Night");

    window.localStorage.clear();
    fireEvent(window, new StorageEvent("storage"));

    expect(await heading("No deck is saved on this device")).toBeVisible();
    expect(screen.queryByText(KRENKO)).toBeNull();
    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalled());
  });
});

it("ships every text it shows", async () => {
  const reported = vi.spyOn(console, "error");
  await saveAndDisconnect();
  const user = openPage();
  await user.click(await screen.findByRole("button", { name: LANDING }));

  expect(reported).not.toHaveBeenCalled();
  reported.mockRestore();
});

it("deletes the copy from the page once the player confirms", async () => {
  await saveAndDisconnect();
  const user = openPage();
  await user.click(
    await screen.findByRole("button", { name: "Delete from this device" })
  );
  await user.click(screen.getByRole("button", { name: "Delete" }));

  expect(await heading("No deck is saved on this device")).toBeVisible();
  expect(device.copies.ids()).toEqual([]);
});
