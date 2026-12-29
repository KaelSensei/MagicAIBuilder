/**
 * The wanted list page as its owner uses it (I-56 slice 1).
 *
 * Sociable: the real page, hook, requests and catalogs. MSW answers our routes with the real handlers
 * on an in-memory list, and Scryfall with two printings of one card.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  wantedItemHandlers,
  wantedItemsHandlers,
  wantedPlaceHandlers,
} from "@/app/api/wishlist/items/wanted-items-handlers";
import { useToastStore } from "@/hooks/useToast";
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
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { WantedListPageClient } from "./WantedListPageClient";

const id = (nth: number) =>
  `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`;
const RING = aScryfallCard({
  id: id(1),
  oracle_id: "oracle-ring",
  name: "Sol Ring",
  set: "cmm",
  set_name: "Commander Masters",
  collector_number: "396",
  finishes: ["nonfoil", "foil"],
  prices: { usd: "1.50", usd_foil: "4.00" },
  image_uris: { grid: "https://cards.scryfall.io/grid/front/ring.webp" },
});
const ALPHA_RING = {
  ...RING,
  id: id(2),
  set: "lea",
  set_name: "Limited Edition Alpha",
  collector_number: "270",
  finishes: ["nonfoil"],
};
const DELVER = aScryfallCard({
  id: id(3),
  oracle_id: "oracle-delver",
  name: "Delver of Secrets // Insectile Aberration",
  set: "mid",
  set_name: "Innistrad: Midnight Hunt",
  collector_number: "47",
  finishes: ["nonfoil", "foil"],
  prices: { usd: null },
});
const BOLT = aScryfallCard({
  id: id(4),
  oracle_id: "oracle-bolt",
  name: "Lightning Bolt",
  set: "clu",
  set_name: "Ravnica: Clue Edition",
  collector_number: "141",
  finishes: ["nonfoil"],
});

let list: WantedList;
let cards: readonly ScryfallCard[];
/** Every write the server was sent. */
let writes: string[];

const requireAuth = async () => ({
  session: {
    user: {
      id: "ana",
      createdAt: new Date("2026-12-25T09:00:00.000Z"),
      onboardingDone: true,
    },
  },
});
const allow = async () => ({ allowed: true }) as const;
const routes = () => {
  const ports = { requireAuth, list, spendRead: allow, spendEdit: allow };
  return {
    ...wantedItemsHandlers(ports),
    ...wantedItemHandlers(ports),
    ...wantedPlaceHandlers(ports),
  };
};
const at = (itemId: unknown) => ({
  params: Promise.resolve({ id: String(itemId) }),
});
const noted = (request: Request) => writes.push(request.method);

const server = setupMsw(
  http.get("*/api/wishlist/items", ({ request }) => routes().GET(request)),
  http.post("*/api/wishlist/items", ({ request }) => {
    noted(request);
    return routes().POST(request);
  }),
  http.patch("*/api/wishlist/items/:id", ({ request, params }) => {
    noted(request);
    return routes().PATCH(request, at(params.id));
  }),
  http.delete("*/api/wishlist/items/:id", ({ request, params }) => {
    noted(request);
    return routes().DELETE(request, at(params.id));
  }),
  http.put("*/api/wishlist/items/:id/place", ({ request, params }) => {
    noted(request);
    return routes().PUT(request, at(params.id));
  }),
  http.get("https://api.scryfall.com/cards/search", () =>
    HttpResponse.json({
      object: "list",
      total_cards: 2,
      has_more: false,
      data: [RING, ALPHA_RING],
    })
  ),
  // Nothing in the shared cache: Scryfall is asked.
  http.get("*/api/cache/:table", () => new HttpResponse(null, { status: 404 })),
  http.get("https://api.scryfall.com/cards/:id", ({ params }) =>
    HttpResponse.json(cards.find((card) => card.id === params.id))
  )
);

beforeEach(() => {
  cards = [RING, ALPHA_RING, DELVER, BOLT];
  writes = [];
  list = makeWantedList({
    store: inMemoryWantedItemStore().store,
    printings: inMemoryPrintings(cards),
  });
  useToastStore.setState({ toasts: [] });
});
afterEach(() => useToastStore.setState({ toasts: [] }));

const want = (card: ScryfallCard, fields: Partial<WantedFields> = {}) =>
  list.add("ana", { ...WANTED_DEFAULTS, ...fields, scryfallId: card.id });
const stored = async () => (await list.read("ana", null)).rows;
const storedNames = async () =>
  (await stored()).map(({ item }) => item.cardName);

function open(locale: TestLocale = "en") {
  const user = userEvent.setup();
  renderWithProviders(<WantedListPageClient />, { locale });
  return user;
}
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const field = (name: string) => screen.getByLabelText(name);
const lines = () =>
  screen
    .getAllByRole("listitem")
    .map((line) => within(line).queryByRole("heading")?.textContent ?? "—");
const toasts = () => useToastStore.getState().toasts.map((t) => t.message);
const fails = (method: "post" | "patch" | "delete" | "put", status = 500) =>
  server.use(
    http[method]("*/api/wishlist/items*", () =>
      HttpResponse.json({ error: "no" }, { status })
    ),
    http[method]("*/api/wishlist/items/:id", () =>
      HttpResponse.json({ error: "no" }, { status })
    ),
    http[method]("*/api/wishlist/items/:id/place", () =>
      HttpResponse.json({ error: "no" }, { status })
    )
  );

describe("the wanted list page", () => {
  it("says what an empty list is for, that who sees it, and how to fill it", async () => {
    open();

    expect(
      await screen.findByText(/^Your wanted list is empty\. It keeps/)
    ).toBeVisible();
    expect(
      screen.getByText(
        /Only you can see this list, unless you turn on a gift link/
      )
    ).toBeVisible();
    expect(screen.getByRole("link", { name: /^Help: / })).toHaveAttribute(
      "href",
      "/help/cards-you-own"
    );
    expect(await button("Add a wanted card")).toBeVisible();
  });

  it("says each wish in words, with the price of the finish wanted and its day", async () => {
    await want(RING, {
      quantity: 2,
      strictness: "exact",
      finish: "foil",
      language: "fr",
      minCondition: "LP",
      priority: "high",
      forGifts: false,
      forTrade: true,
    });
    open();

    expect(
      await screen.findByText(
        "2 copies · Only Commander Masters, no. 396 · Foil · French · Lightly Played (LP) or better · Most wanted · Not for gifts · Open to trades"
      )
    ).toBeVisible();
    expect(
      screen.getByText("This printing in foil: USD 4.00 on Dec 27, 2026")
    ).toBeVisible();
  });

  it("says that a price is unknown, and names a card with two faces whole", async () => {
    await want(DELVER);
    await want(ALPHA_RING, { strictness: "exact", finish: "foil" });
    open();

    expect(
      await screen.findByRole("heading", {
        name: "Delver of Secrets // Insectile Aberration",
      })
    ).toBeVisible();
    expect(screen.getByText("No known price for this printing")).toBeVisible();
    expect(
      screen.getByText(
        "Scryfall does not list this printing in the finish you want."
      )
    ).toBeVisible();
  });

  it("keeps showing a card whose printing Scryfall lost", async () => {
    await want(RING);
    cards = [];
    server.use(
      http.get("*/api/wishlist/items", async () => {
        const [row] = await stored();
        return HttpResponse.json({
          rows: [{ item: row.item, facts: { state: "gone" } }],
          total: 1,
          next: null,
        });
      })
    );
    open();

    expect(
      await screen.findByRole("heading", { name: "Sol Ring" })
    ).toBeVisible();
    expect(screen.getByText("Pictured: CMM, no. 396")).toBeVisible();
    expect(screen.getByText(/no longer lists this printing/)).toBeVisible();
  });
});

describe("adding a card", () => {
  async function chooseRing(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await button("Add a wanted card"));
    await user.type(field("Search for a card…"), "Sol Ring");
    const [first] = await screen.findAllByRole("button", {
      name: /^Sol Ring/,
    });
    await user.click(first);
  }

  it("adds it with every choice, then waits for the next card", async () => {
    const user = open();
    await chooseRing(user);

    expect(screen.getByRole("heading", { name: "Sol Ring" })).toHaveFocus();
    expect(field("Open to gifts")).toBeChecked();
    expect(field("Open to trades")).not.toBeChecked();
    expect(
      screen.getByText(
        /Your gift link, if you turn one on, shows the cards open to gifts/
      )
    ).toBeVisible();
    await user.clear(field("Copies"));
    await user.type(field("Copies"), "3");
    await user.selectOptions(
      field("Which printing will do"),
      "Any printing from Commander Masters"
    );
    await user.selectOptions(field("Finish"), "Foil");
    await user.selectOptions(field("Language"), "French");
    await user.selectOptions(
      field("Worst condition you accept"),
      "Near Mint (NM) only"
    );
    await user.selectOptions(field("How much you want it"), "Nice to have");
    await user.click(field("Open to trades"));
    await user.click(await button("Add to wanted list"));

    expect(
      await screen.findByText("Sol Ring is on your wanted list.")
    ).toBeVisible();
    expect(field("Search for a card…")).toHaveFocus();
    expect((await stored())[0].item).toMatchObject({
      quantity: 3,
      strictness: "set",
      finish: "foil",
      language: "fr",
      minCondition: "NM",
      priority: "low",
      forGifts: true,
      forTrade: true,
    });
    await user.click(await button("Close"));
    expect(lines()).toEqual(["Sol Ring"]);
    expect(screen.getByText("1 card on your list")).toBeVisible();
  });

  it("says when the list held the same wish already", async () => {
    await want(RING);
    const user = open();
    await chooseRing(user);
    await user.click(await button("Add to wanted list"));

    expect(
      await screen.findByText(/^Sol Ring was already on your list with these/)
    ).toBeVisible();
    expect(await storedNames()).toEqual(["Sol Ring"]);
  });

  it("refuses a number of copies it cannot keep, before anything is sent", async () => {
    const user = open();
    await chooseRing(user);
    await user.clear(field("Copies"));
    await user.type(field("Copies"), "0");
    await user.click(await button("Add to wanted list"));

    expect(field("Copies")).toHaveAccessibleDescription(
      "Enter a whole number from 1 to 99."
    );
    expect(writes).toEqual([]);
  });

  it.each([
    [500, "Not saved. Try again in a moment."],
    [401, /^Not saved: you are no longer signed in here/],
    [429, /^Not saved: that was a lot of changes/],
  ])("keeps every choice when the answer is %i", async (status, words) => {
    fails("post", status);
    const user = open();
    await chooseRing(user);
    await user.clear(field("Copies"));
    await user.type(field("Copies"), "4");
    await user.selectOptions(field("Finish"), "Foil");
    await user.click(await button("Add to wanted list"));

    expect(await screen.findByText(words)).toBeVisible();
    expect(field("Copies")).toHaveValue("4");
    expect(field("Finish")).toHaveValue("foil");

    server.resetHandlers();
    await user.click(await button("Add to wanted list"));
    await screen.findByText("Sol Ring is on your wanted list.");
    expect((await stored())[0].item).toMatchObject({
      quantity: 4,
      finish: "foil",
    });
  });
});

describe("changing a card", () => {
  it("saves only what changed, and gives the focus back to Edit", async () => {
    await want(RING, { quantity: 2 });
    const [{ item }] = await stored();
    const user = open();
    await user.click(await button("Edit: Sol Ring"));
    expect(
      screen.getByRole("heading", { name: "Edit Sol Ring" })
    ).toHaveFocus();
    // Another tab changes another field meanwhile.
    await list.change("ana", item.id, { fields: { priority: "high" } });

    await user.selectOptions(field("Language"), "Japanese");
    await user.click(await button("Save"));

    await waitFor(async () =>
      expect(await button("Edit: Sol Ring")).toHaveFocus()
    );
    expect((await stored())[0].item).toMatchObject({
      quantity: 2,
      language: "ja",
      priority: "high",
    });
    expect(screen.getByText(/Japanese · .* · Most wanted/)).toBeVisible();
  });

  it("sends nothing when nothing changed, or when it is cancelled", async () => {
    await want(RING);
    const user = open();
    await user.click(await button("Edit: Sol Ring"));
    await user.click(await button("Save"));
    await user.click(await button("Edit: Sol Ring"));
    await user.selectOptions(field("Finish"), "Foil");
    await user.click(await button("Cancel"));

    expect(await button("Edit: Sol Ring")).toHaveFocus();
    expect(screen.getByText(/Any finish/)).toBeVisible();
    expect(writes).toEqual([]);
  });

  it("keeps what the player chose when another line says the same wish", async () => {
    await want(RING, { finish: "foil" });
    await want(RING);
    const user = open();
    const [first] = await screen.findAllByRole("button", {
      name: "Edit: Sol Ring",
    });
    await user.click(first);
    await user.selectOptions(field("Finish"), "Foil");
    await user.click(await button("Save"));

    expect(
      await screen.findByText(/^Not saved: another line of your list already/)
    ).toBeVisible();
    expect(field("Finish")).toHaveValue("foil");
  });

  it("takes another printing from the printing selector, where nothing can be wanted again", async () => {
    await want(RING, { strictness: "exact" });
    const user = open();
    await user.click(await button("Edit: Sol Ring"));
    await user.click(await button("Choose another printing"));
    await user.click(await button("Sol Ring — Limited Edition Alpha, no. 270"));
    expect(screen.queryByRole("button", { name: /^I want it/ })).toBeNull();

    expect(
      await screen.findByText("Pictured: Limited Edition Alpha, no. 270")
    ).toBeVisible();
    await user.click(await button("Save"));
    await screen.findByText(/Only Limited Edition Alpha, no\. 270/);
    expect((await stored())[0].item.scryfallId).toBe(ALPHA_RING.id);
  });
});

describe("the order", () => {
  it("moves a card by keyboard, keeps the focus and says its place", async () => {
    await want(RING);
    await want(DELVER);
    await want(BOLT);
    const user = open();
    (await button("Down: Lightning Bolt")).focus();
    await user.keyboard("{Enter}{Enter}");

    expect(lines()).toEqual([DELVER.name, "Sol Ring", "Lightning Bolt"]);
    expect(
      screen.getByText("Lightning Bolt is now number 3 of 3.")
    ).toBeInTheDocument();
    expect(await button("Down: Lightning Bolt")).toHaveFocus();
    expect(await button("Down: Lightning Bolt")).toHaveAttribute(
      "aria-disabled",
      "true"
    );
    expect(await button(`Up: ${DELVER.name}`)).toHaveAttribute(
      "aria-disabled",
      "true"
    );
    await waitFor(async () =>
      expect(await storedNames()).toEqual([
        DELVER.name,
        "Sol Ring",
        "Lightning Bolt",
      ])
    );

    // Past the end, nothing moves and nothing is sent.
    await user.keyboard("{Enter}");
    expect(writes).toEqual(["PUT", "PUT"]);
  });

  it("goes back to the saved order when a move is refused, and says so", async () => {
    await want(RING);
    await want(BOLT);
    fails("put");
    const user = open();
    await user.click(await button("Up: Sol Ring"));

    await waitFor(() =>
      expect(toasts()).toEqual(["Sol Ring — Not saved. Try again in a moment."])
    );
    await waitFor(() =>
      expect(lines()).toEqual(["Lightning Bolt", "Sol Ring"])
    );
  });
});

describe("removing a card", () => {
  it("leaves a line to undo it from, and puts it back as it was, where it was", async () => {
    await want(RING, { quantity: 4, forGifts: false });
    await want(BOLT);
    const before = await stored();
    const user = open();
    await user.click(await button("Remove: Sol Ring"));

    const undo = await button("Undo: put Sol Ring back");
    expect(undo).toHaveFocus();
    expect(screen.getByText("Sol Ring is off your wanted list.")).toBeVisible();
    expect(screen.getByText("1 card on your list")).toBeVisible();
    expect(await storedNames()).toEqual(["Lightning Bolt"]);

    await user.click(undo);
    await waitFor(async () =>
      expect(await button("Edit: Sol Ring")).toHaveFocus()
    );
    const { id: _id, position: _position, ...said } = before[1].item;
    expect((await stored())[1].item).toMatchObject(said);
    expect(lines()).toEqual(["Lightning Bolt", "Sol Ring"]);
  });

  it("puts a card of the plan back as one of the plan", async () => {
    await list.add("ana", {
      ...WANTED_DEFAULTS,
      scryfallId: RING.id,
      source: "plan",
    });
    const user = open();
    await user.click(await button("Remove: Sol Ring"));
    await user.click(await button("Undo: put Sol Ring back"));

    await waitFor(async () =>
      expect(await stored()).toMatchObject([{ item: { source: "plan" } }])
    );
  });

  it("keeps the line, and says why, when the undo fails", async () => {
    await want(RING);
    const user = open();
    await user.click(await button("Remove: Sol Ring"));
    fails("post");
    await user.click(await button("Undo: put Sol Ring back"));

    expect(
      await screen.findByText("Not saved. Try again in a moment.")
    ).toBeVisible();
    server.resetHandlers();
    await user.click(await button("Undo: put Sol Ring back"));
    expect(await button("Edit: Sol Ring")).toBeVisible();
  });

  it("keeps the card when the removal fails, and says so", async () => {
    await want(RING);
    fails("delete");
    const user = open();
    await user.click(await button("Remove: Sol Ring"));

    await waitFor(() => expect(toasts()).toHaveLength(1));
    expect(lines()).toEqual(["Sol Ring"]);
  });
});

describe("a list that cannot be read", () => {
  it.each([
    [500, {}, "Your wanted list could not be read. It has not changed."],
    [401, {}, /^You are no longer signed in here/],
  ])("answers %i: says so and reads it again", async (status, body, words) => {
    await want(RING);
    server.use(
      http.get(
        "*/api/wishlist/items",
        () => HttpResponse.json(body, { status }),
        { once: true }
      )
    );
    const user = open();

    expect(await screen.findByText(words)).toBeVisible();
    expect(screen.queryByText(/is empty/)).toBeNull();
    await user.click(await button("Try again"));
    expect(await button("Edit: Sol Ring")).toBeVisible();
  });

  it("is not open yet before its table exists", async () => {
    server.use(
      http.get("*/api/wishlist/items", () =>
        HttpResponse.json({ reason: "notReady" }, { status: 503 })
      )
    );
    open();

    expect(
      await screen.findByText(/^Wanted lists are not open yet/)
    ).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows a long list part by part", async () => {
    const many = Array.from({ length: WANTED_PAGE_SIZE + 1 }, (_, nth) => ({
      ...BOLT,
      id: id(100 + nth),
      oracle_id: `oracle-${nth}`,
      name: `Card ${nth}`,
    }));
    list = makeWantedList({
      store: inMemoryWantedItemStore().store,
      printings: inMemoryPrintings(many),
    });
    for (const card of many) await want(card);
    const user = open();

    const more = await button("Show more cards");
    expect(lines()).toHaveLength(WANTED_PAGE_SIZE);
    await user.click(more);
    await waitFor(() => expect(lines()).toHaveLength(WANTED_PAGE_SIZE + 1));
    expect(
      screen.queryByRole("button", { name: "Show more cards" })
    ).toBeNull();
  });
});

describe("in French", () => {
  it("reads as the French page", async () => {
    await want(RING, { strictness: "set", language: "fr" });
    open("fr");

    expect(
      await screen.findByText(
        /^1 exemplaire · N’importe quelle édition de Commander Masters · Foil ou non · Français · /
      )
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Cartes recherchées" })
    ).toBeVisible();
    expect(await button(/^Descendre : Sol Ring$/)).toBeVisible();
  });
});
