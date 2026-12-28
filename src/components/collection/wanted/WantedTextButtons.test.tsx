/**
 * The wanted list pasted in and taken out as text, on its page (I-56 1.6).
 *
 * Sociable: the real page, dialogs, card lookup and requests. MSW answers our routes with the real
 * handlers on an in-memory list, and Scryfall with a few cards.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { wantedItemsHandlers } from "@/app/api/wishlist/items/wanted-items-handlers";
import {
  wantedExportHandlers,
  wantedPasteHandlers,
} from "@/app/api/wishlist/wanted-text-handlers";
import { useToastStore } from "@/hooks/useToast";
import { MAX_PASTED_LINES } from "@/lib/collection/wanted/pasted-list";
import { collectionOf } from "@/lib/collection/wanted/testing/collection-stand-in";
import { inMemoryPrintings } from "@/lib/collection/wanted/testing/in-memory-printings";
import { inMemoryWantedItemStore } from "@/lib/collection/wanted/testing/in-memory-wanted-item-store";
import {
  WANTED_DEFAULTS,
  type WantedFields,
} from "@/lib/collection/wanted/wanted-item";
import {
  makeWantedList,
  WANTED_PAGE_SIZE,
  type WantedList,
} from "@/lib/collection/wanted/wanted-list";
import { logger } from "@/lib/logger";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { WantedListPageClient } from "./WantedListPageClient";

const aCard = (nth: number, name: string, set: string, setName: string) =>
  aScryfallCard({
    id: `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`,
    oracle_id: `oracle-${name}`,
    name,
    set,
    set_name: setName,
    collector_number: String(nth),
    finishes: ["nonfoil", "foil"],
  });
const RING = aCard(1, "Sol Ring", "cmm", "Commander Masters");
const BOLT = aCard(2, "Lightning Bolt", "clu", "Ravnica: Clue Edition");
const OPT = aCard(3, "Opt", "dom", "Dominaria");
const MANY = Array.from({ length: WANTED_PAGE_SIZE + 10 }, (_, nth) =>
  aCard(100 + nth, `Card ${nth}`, "tst", "Test Set")
);
const CARDS = [RING, BOLT, OPT, ...MANY];
const TEXT = "Your list, one card per line";

let list: WantedList;
/** The modes of the pastes the server was sent. */
let pastes: string[];

const session = {
  user: {
    id: "ana",
    createdAt: new Date("2026-12-25T09:00:00.000Z"),
    onboardingDone: true,
  },
};
const allow = async () => ({ allowed: true }) as const;
const ports = () => ({
  requireAuth: async () => ({ session }),
  list,
  spend: allow,
  spendRead: allow,
  spendEdit: allow,
});
const pasteOnServer = async (request: Request) => {
  const { mode } = await request.clone().json();
  pastes.push(mode);
  return wantedPasteHandlers(ports()).POST(request);
};

const server = setupMsw(
  http.get("*/api/wishlist/items", ({ request }) =>
    wantedItemsHandlers(ports()).GET(request)
  ),
  http.post("*/api/wishlist/paste", ({ request }) => pasteOnServer(request)),
  http.get("*/api/wishlist/export", () => wantedExportHandlers(ports()).GET()),
  collectionOf(CARDS)
);

beforeEach(() => {
  pastes = [];
  list = makeWantedList({
    store: inMemoryWantedItemStore().store,
    printings: inMemoryPrintings(CARDS),
  });
  useToastStore.setState({ toasts: [] });
});
afterEach(() => {
  vi.restoreAllMocks();
  useToastStore.setState({ toasts: [] });
});

const want = (card: ScryfallCard, fields: Partial<WantedFields> = {}) =>
  list.add("ana", { ...WANTED_DEFAULTS, ...fields, scryfallId: card.id });
const stored = () => list.text("ana");
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const names = () =>
  screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);

function open(locale: TestLocale = "en") {
  const user = userEvent.setup();
  renderWithProviders(<WantedListPageClient />, { locale });
  return user;
}

/** Opens the page and its paste dialog, with a text in it. */
async function pasting(text: string) {
  const user = open();
  await user.click(await button("Paste a list"));
  const field = await screen.findByRole("textbox", { name: TEXT });
  await user.click(field);
  await user.paste(text);
  return {
    user,
    check: async () => user.click(await button("Check the list")),
  };
}
/** jsdom's Blob has no `text()`. */
const readText = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
const refuse = (status: number, body: object = { error: "no" }) =>
  server.use(
    http.post("*/api/wishlist/paste", () => HttpResponse.json(body, { status }))
  );

describe("pasting a list", () => {
  it("shows what it would add and the lines it leaves out, then adds on top, in order", async () => {
    await want(OPT);
    const { check, user } = await pasting(
      "Deck\n2 Sol Ring (CMM) 1 *F*\n1 Lightning Bolt\n1 Sol Rang\n1 Opt (DOM) 77"
    );
    await check();

    const heading = await screen.findByRole("heading", {
      name: "2 cards to add",
    });
    expect(heading).toHaveFocus();
    const dialog = within(screen.getByRole("dialog"));
    expect(
      dialog.getByText("2 copies · Only Commander Masters, no. 1 · Foil")
    ).toBeVisible();
    expect(
      dialog.getByText("1 copy · Any printing · Any finish")
    ).toBeVisible();
    expect(
      dialog.getByRole("heading", { name: "2 lines left out" })
    ).toBeVisible();
    expect(dialog.getByText("Line 4: 1 Sol Rang")).toBeVisible();
    expect(dialog.getByText("We found no card with this name.")).toBeVisible();
    expect(dialog.getByText("Line 5: 1 Opt (DOM) 77")).toBeVisible();
    expect(dialog.getByText(/^This card has no such printing\./)).toBeVisible();
    expect(await stored()).toBe("1 Opt");

    await user.click(await button("Add 2 cards"));

    expect(
      await screen.findByRole("heading", {
        name: "2 cards are now on your wanted list.",
      })
    ).toHaveFocus();
    expect(screen.getByText("Line 4: 1 Sol Rang")).toBeVisible();
    await user.click(await button("Close"));
    await waitFor(() =>
      expect(names()).toEqual(["Sol Ring", "Lightning Bolt", "Opt"])
    );
    expect(pastes).toEqual(["preview", "apply"]);

    await user.click(await button("Paste a list"));
    expect(await screen.findByRole("textbox", { name: TEXT })).toHaveValue("");
  });

  it("says which cards the list holds already, and when a number of copies is cut", async () => {
    await want(RING, { quantity: 2 });
    const { check, user } = await pasting(
      "5 Sol Ring\n60 Lightning Bolt\n60 Lightning Bolt"
    );
    await check();

    expect(
      await screen.findByRole("heading", {
        name: "1 card already on your list",
      })
    ).toBeVisible();
    expect(
      screen.getByText(/99 copies is the most one card can have/)
    ).toBeVisible();
    await user.click(await button("Add 1 card"));

    expect(
      await screen.findByRole("heading", {
        name: "1 card is now on your wanted list. 1 was on it already and did not change.",
      })
    ).toBeVisible();
    expect(await stored()).toBe("99 Lightning Bolt\n2 Sol Ring");
  });

  it("offers nothing to add when no line can be, and goes back to the text", async () => {
    const { check, user } = await pasting("1 Sol Rang");
    await check();

    expect(
      await screen.findByRole("heading", { name: "Nothing to add" })
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Add \d/ })).toBeNull();
    await user.click(await button("Back to the text"));
    const field = screen.getByRole("textbox", { name: TEXT });
    expect(field).toHaveValue("1 Sol Rang");
    expect(field).toHaveFocus();
    expect(pastes).toEqual([]);
  });

  it("asks nobody about an empty text or one past the limit it states", async () => {
    const { check, user } = await pasting("Deck\n// nothing");
    expect(screen.getByText(/^Up to 200 lines at a time/)).toBeVisible();
    await check();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "There is no card to read here."
    );

    const field = screen.getByRole("textbox", { name: TEXT });
    await user.clear(field);
    await user.click(field);
    await user.paste("1 Sol Ring\n".repeat(MAX_PASTED_LINES + 1));
    await check();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your text has 201 lines of cards and we read 200 at a time."
    );
    expect(pastes).toEqual([]);
  });

  it.each([
    [401, {}, "you are no longer signed in here"],
    [429, {}, "that was a lot of requests"],
    [503, { reason: "notReady" }, "wanted lists are not open yet"],
    [424, { reason: "unknown" }, "Scryfall did not answer"],
    [500, {}, "could not be checked, and nothing was added"],
  ])(
    "keeps the text when a check is refused with %i",
    async (status, body, sentence) => {
      refuse(status, body);
      const { check } = await pasting("1 Sol Ring");
      await check();

      expect(await screen.findByRole("alert")).toHaveTextContent(sentence);
      expect(screen.getByRole("textbox", { name: TEXT })).toHaveValue(
        "1 Sol Ring"
      );
      server.resetHandlers();
      await check();
      expect(
        await screen.findByRole("heading", { name: "1 card to add" })
      ).toBeVisible();
    }
  );

  it("keeps the text when Scryfall is down", async () => {
    vi.spyOn(logger, "error").mockReturnValue();
    server.use(
      http.post(
        "https://api.scryfall.com/cards/collection",
        () => new HttpResponse(null, { status: 503 })
      )
    );
    const { check } = await pasting("1 Sol Ring");
    await check();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nothing was added: Scryfall did not answer."
    );
    expect(screen.getByRole("textbox", { name: TEXT })).toHaveValue(
      "1 Sol Ring"
    );
  });

  it("does not claim a success or a failure when the answer is lost, and adds nothing twice", async () => {
    const { check, user } = await pasting("1 Sol Ring");
    await check();
    const add = await button("Add 1 card");
    server.use(
      http.post(
        "*/api/wishlist/paste",
        async ({ request }) => {
          await pasteOnServer(request);
          return HttpResponse.error();
        },
        { once: true }
      )
    );
    await user.click(add);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^We got no confirmation/
    );
    await user.click(await button("Add 1 card"));
    expect(
      await screen.findByRole("heading", {
        name: "No card was added. 1 was on it already and did not change.",
      })
    ).toBeVisible();
    expect(await stored()).toBe("1 Sol Ring");
  });

  it("writes nothing, and keeps the text, when a printing left the catalogue since the preview", async () => {
    const { check, user } = await pasting("1 Sol Ring\n1 Opt");
    await check();
    const add = await button("Add 2 cards");
    refuse(404, { reason: "gone" });
    await user.click(add);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nothing was added: Scryfall no longer has one of these printings on paper."
    );
    await user.click(await button("Back to the text"));
    expect(screen.getByRole("textbox", { name: TEXT })).toHaveValue(
      "1 Sol Ring\n1 Opt"
    );
    expect(await stored()).toBe("");
  });

  it("says in a toast what an addition came to once its dialog is closed", async () => {
    const { check, user } = await pasting("1 Sol Ring");
    await check();
    const add = await button("Add 1 card");
    let answer = () => {};
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.post("*/api/wishlist/paste", async ({ request }) => {
        await held;
        return pasteOnServer(request);
      })
    );
    await user.click(add);
    await user.keyboard("{Escape}");
    act(() => answer());

    await waitFor(() =>
      expect(useToastStore.getState().toasts).toMatchObject([
        { type: "success", message: "1 card is now on your wanted list." },
      ])
    );
    await waitFor(() => expect(names()).toEqual(["Sol Ring"]));
  });
});

describe("taking the list out as text", () => {
  const openText = async (locale: TestLocale = "en") => {
    const user = open(locale);
    await user.click(
      await button(
        locale === "fr" ? "Copier ou télécharger" : "Copy or download"
      )
    );
    return user;
  };

  it("offers none for an empty list", async () => {
    open();
    await button("Paste a list");
    expect(
      screen.queryByRole("button", { name: "Copy or download" })
    ).toBeNull();
  });

  it("copies and downloads the whole list, past what the page shows, and says what text cannot", async () => {
    for (const card of MANY.toReversed()) await want(card);
    const whole = MANY.map(({ name }) => `1 ${name}`).join("\n");
    const saved: Blob[] = [];
    // jsdom has neither.
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: (file: Blob) => {
        saved.push(file);
        return "blob:list";
      },
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockReturnValue();
    const user = await openText();

    expect(
      await screen.findByRole("textbox", {
        name: "The whole list, in your order",
      })
    ).toHaveValue(whole);
    expect(
      screen.getByText(
        /cannot say the language, the condition, .*gifts and trades, “any printing from a set” or “not foil”/
      )
    ).toBeVisible();
    await user.click(await button("Copy"));
    expect(await button("Copied")).toBeVisible();
    expect(await navigator.clipboard.readText()).toBe(whole);

    await user.click(await button("Download"));
    expect(saved).toHaveLength(1);
    expect(await readText(saved[0])).toBe(whole);
  });

  it("says so when the browser refuses the copy", async () => {
    await want(RING);
    const user = await openText();
    await screen.findByRole("textbox");
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
      new Error("denied")
    );
    await user.click(await button("Copy"));
    expect(await screen.findByRole("alert")).toBeVisible();
  });

  it.each([
    [401, {}, "You are no longer signed in here."],
    [429, {}, "That was a lot of requests."],
    [503, { reason: "notReady" }, "Wanted lists are not open yet."],
    [500, {}, "Your wanted list could not be read."],
  ])(
    "says why it cannot be read after a %i",
    async (status, body, sentence) => {
      await want(RING);
      server.use(
        http.get("*/api/wishlist/export", () =>
          HttpResponse.json(body, { status })
        )
      );
      const user = await openText();

      expect(
        await screen.findByText((text) => text.startsWith(sentence))
      ).toBeVisible();
      if (status === 503) return;
      server.resetHandlers();
      await user.click(await button("Try again"));
      expect(await screen.findByRole("textbox")).toHaveValue("1 Sol Ring");
    }
  );

  it("speaks French", async () => {
    await want(RING, { strictness: "exact" });
    await openText("fr");
    expect(
      await screen.findByRole("textbox", {
        name: "Toute la liste, dans votre ordre",
      })
    ).toHaveValue("1 Sol Ring (CMM) 1");
  });
});
