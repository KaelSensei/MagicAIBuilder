/**
 * The wanted list filled from the player's decks, on its page (I-56 slice 2).
 *
 * Sociable: the real page, dialog and requests. MSW answers our routes with the real handlers on an
 * in-memory list and in-memory decks, counted by the real acquisition plan.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { wantedFillHandlers } from "@/app/api/wishlist/fill/wanted-fill-handlers";
import { wantedItemsHandlers } from "@/app/api/wishlist/items/wanted-items-handlers";
import { useToastStore } from "@/hooks/useToast";
import {
  inMemoryPlanReader,
  type InMemoryPlanReader,
} from "@/lib/collection/wanted/fill/testing/in-memory-plan-reader";
import { makeWantedFill } from "@/lib/collection/wanted/fill/wanted-fill";
import { inMemoryPrintings } from "@/lib/collection/wanted/testing/in-memory-printings";
import { inMemoryWantedItemStore } from "@/lib/collection/wanted/testing/in-memory-wanted-item-store";
import { WANTED_DEFAULTS } from "@/lib/collection/wanted/wanted-item";
import type { WantedItemStore } from "@/lib/collection/wanted/wanted-item-store";
import { makeWantedList } from "@/lib/collection/wanted/wanted-list";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { FillFromDecksDialog } from "./FillFromDecksDialog";
import { WantedListPageClient } from "@/components/collection/wanted/WantedListPageClient";

const aCard = (nth: number, name: string, set: string, setName: string) =>
  aScryfallCard({
    id: `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`,
    oracle_id: `oracle-${name}`,
    name,
    set,
    set_name: setName,
    collector_number: String(nth),
  });
const RING = aCard(1, "Sol Ring", "cmm", "Commander Masters");
const BOLT = aCard(2, "Lightning Bolt", "clu", "Ravnica: Clue Edition");
const OPT = aCard(3, "Opt", "dom", "Dominaria");
const CARDS = [RING, BOLT, OPT];
const GONE = "00000000-0000-4000-8000-000000000099";
const ANA = "player-1";

let store: WantedItemStore;
let decks: InMemoryPlanReader;
/** The bodies of the fills the server was sent. */
let sent: { readonly mode: string; readonly deckIds: unknown }[];

const allow = async () => ({ allowed: true }) as const;
const requireAuth = async () => ({
  session: {
    user: {
      id: ANA,
      createdAt: new Date("2026-12-25T09:00:00.000Z"),
      onboardingDone: true,
    },
  },
});
const list = () =>
  makeWantedList({ store, printings: inMemoryPrintings(CARDS) });
const fillRoutes = () =>
  wantedFillHandlers({
    requireAuth,
    spendRead: allow,
    spendFill: allow,
    fill: makeWantedFill({
      store,
      printings: inMemoryPrintings(CARDS),
      plan: decks.reader,
    }),
  });
const fillOnServer = async (request: Request) => {
  sent.push(await request.clone().json());
  return fillRoutes().POST(request);
};

const server = setupMsw(
  http.get("*/api/wishlist/items", ({ request }) =>
    wantedItemsHandlers({ requireAuth, list: list(), spendRead: allow }).GET(
      request
    )
  ),
  http.get("*/api/wishlist/fill", () => fillRoutes().GET()),
  http.post("*/api/wishlist/fill", ({ request }) => fillOnServer(request))
);

beforeEach(async () => {
  sent = [];
  store = inMemoryWantedItemStore().store;
  const names = new Map(CARDS.map(({ id, name }) => [id, name]));
  decks = inMemoryPlanReader((id) => names.get(id) ?? "Digital Card");
  await decks.seedPlayer();
  useToastStore.setState({ toasts: [] });
});
afterEach(() => useToastStore.setState({ toasts: [] }));

const seed = (
  name: string,
  cards: Readonly<Record<string, number>>,
  choices?: Readonly<Record<string, "proxy_now" | "buy_later">>
) => decks.seedDeck({ ownerId: ANA, name, cards, choices });
const said = async () =>
  (await store.all(ANA)).map(
    ({ cardName, quantity, source }) => `${quantity} ${cardName} ${source}`
  );
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const heading = (name: string | RegExp) =>
  screen.findByRole("heading", { name });
const box = (name: string) => screen.getByRole("checkbox", { name });
const lineOf = (name: string) =>
  within(
    screen
      .getAllByRole("listitem")
      .filter((line) => within(line).queryByRole("checkbox", { name }))[0]
  );

/** Opens the page and its dialog. */
async function filling(locale: TestLocale = "en") {
  const user = userEvent.setup();
  renderWithProviders(<WantedListPageClient />, { locale });
  await user.click(
    await button(
      locale === "fr" ? "Remplir depuis mes decks" : "Fill from my decks"
    )
  );
  return {
    user,
    check: async () => user.click(await button("Check what is missing")),
  };
}

describe("filling the wanted list from the decks", () => {
  it("shows each change with its reasons, writes nothing before the confirmation, then only what is ticked", async () => {
    await seed("Artifacts", { [RING.id]: 2, [BOLT.id]: 1 });
    await seed(
      "Spells",
      { [RING.id]: 1, [OPT.id]: 3 },
      { [RING.id]: "buy_later", [OPT.id]: "proxy_now" }
    );
    await decks.seedOwned(ANA, RING.id, 1);
    const { check, user } = await filling();
    await check();

    expect(await heading("3 changes to your list")).toHaveFocus();
    expect(await heading("3 cards to add")).toBeVisible();
    const ring = lineOf("Sol Ring");
    expect(ring.getByText("2 copies")).toBeVisible();
    expect(ring.getByText("Only Commander Masters, no. 1")).toBeVisible();
    expect(
      ring.getByText((_text, element) =>
        /^Needed by: Artifacts \(2 copies\) · Spells \(1 copy\)$/.test(
          element?.textContent ?? ""
        )
      )
    ).toBeVisible();
    expect(ring.getByText("You own 1 copy")).toBeVisible();
    expect(ring.getByText("Spells: 1 copy you buy later")).toBeVisible();
    expect(box("Sol Ring")).toBeChecked();
    expect(box("Opt")).not.toBeChecked();
    expect(
      lineOf("Opt").getByText(/^You proxy every missing copy\./)
    ).toBeVisible();
    expect(await said()).toEqual([]);

    await user.click(box("Lightning Bolt"));
    await user.click(await button("Save 1 change"));

    expect(
      await heading("Your list is saved. 1 card was added.")
    ).toHaveFocus();
    expect(await said()).toEqual(["2 Sol Ring plan"]);
    await user.click(await button("Close"));
    expect(
      await screen.findByRole("heading", { level: 2, name: "Sol Ring" })
    ).toBeVisible();
    await waitFor(async () =>
      expect(await button("Fill from my decks")).toHaveFocus()
    );
  });

  it("follows the plan for its own cards, and says which stay as they are", async () => {
    const deckId = await seed("Deck", { [RING.id]: 1, [BOLT.id]: 2 });
    const { check, user } = await filling();
    await check();
    await user.click(await button("Save 2 changes"));
    await heading(/^Your list is saved/);
    await list().add(ANA, { ...WANTED_DEFAULTS, scryfallId: OPT.id });
    decks.changeDeck(deckId, { cards: { [RING.id]: 4, [OPT.id]: 2 } });

    await user.click(await button("Fill again"));
    expect(await heading("Choose other decks")).toHaveFocus();
    await check();

    expect(await heading("1 number of copies to change")).toBeVisible();
    expect(
      lineOf("Sol Ring").getByText("1 on your list now, 4 after")
    ).toBeVisible();
    expect(await heading("1 card no longer needed")).toBeVisible();
    expect(
      lineOf("Lightning Bolt").getByText("2 copies on your list now")
    ).toBeVisible();
    expect(await heading("1 card already on your list")).toBeVisible();
    expect(
      screen.getByText("Opt: your list asks for 1, these decks need 2")
    ).toBeVisible();

    await user.click(await button("Save 2 changes"));
    expect(
      await heading(
        "Your list is saved. 1 number of copies changed. 1 card left the list."
      )
    ).toBeVisible();
    expect(await said()).toEqual(["1 Opt manual", "4 Sol Ring plan"]);
  });

  it("counts only the decks chosen, by keyboard, and asks for one at least", async () => {
    await seed("Artifacts", { [RING.id]: 1 });
    const spells = await seed("Spells", { [BOLT.id]: 1 });
    const { check, user } = await filling();
    const some = await screen.findByRole("radio", {
      name: "Only some of them",
    });
    await user.click(some);
    await check();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Choose at least one deck."
    );
    expect(sent).toEqual([]);

    expect(screen.getByText(/nothing goes down or leaves/)).toBeVisible();
    box("Spells").focus();
    await user.keyboard(" ");
    expect(screen.queryByRole("alert")).toBeNull();
    await check();

    expect(await heading("1 change to your list")).toBeVisible();
    expect(box("Lightning Bolt")).toBeChecked();
    expect(sent).toEqual([{ mode: "preview", deckIds: [spells] }]);
  });

  it("asks for a line at least before it saves", async () => {
    await seed("Deck", { [RING.id]: 1 });
    const { check, user } = await filling();
    await check();
    await heading("1 change to your list");
    await user.click(box("Sol Ring"));
    await user.click(await button("Save"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Tick at least one line"
    );
    expect(sent).toHaveLength(1);
  });

  it("shows the new preview, with a sentence and the player's ticks, when the decks changed meanwhile", async () => {
    const deckId = await seed("Deck", { [RING.id]: 1, [BOLT.id]: 1 });
    const { check, user } = await filling();
    await check();
    await heading("2 changes to your list");
    await user.click(box("Lightning Bolt"));
    decks.changeDeck(deckId, { cards: { [RING.id]: 5, [BOLT.id]: 1 } });
    await user.click(await button("Save 1 change"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /so nothing was saved\. This is what would change now\./
    );
    expect(await heading("2 changes to your list")).toHaveFocus();
    expect(lineOf("Sol Ring").getByText("5 copies")).toBeVisible();
    expect(box("Lightning Bolt")).not.toBeChecked();
    expect(await said()).toEqual([]);

    await user.click(await button("Save 1 change"));
    await heading(/^Your list is saved/);
    expect(await said()).toEqual(["5 Sol Ring plan"]);
  });

  it("says when copies are cut, and which printing is on no paper", async () => {
    await seed("Rats", { [RING.id]: 120, [GONE]: 1 });
    const { check } = await filling();
    await check();
    await heading("1 change to your list");
    expect(
      lineOf("Sol Ring").getByText(/99 copies is the most one card can have/)
    ).toBeVisible();
    expect(await heading("1 card left out")).toBeVisible();
    expect(screen.getByText("Digital Card")).toBeVisible();
  });
});

describe("reading the decks", () => {
  it("waits for the player to open the dialog, whose code loads before that", async () => {
    let reads = 0;
    server.use(
      http.get("*/api/wishlist/fill", () => {
        reads += 1;
        return fillRoutes().GET();
      })
    );
    const dialog = (open: boolean) => (
      <FillFromDecksDialog
        open={open}
        onClose={() => {}}
        writeMany={(write) => write()}
      />
    );
    const { rerender } = renderWithProviders(dialog(false));
    // Time enough for a request sent on mount to arrive.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(reads).toBe(0);

    rerender(dialog(true));
    expect(await screen.findByText(/^You have no deck yet\./)).toBeVisible();
    expect(reads).toBe(1);
  });

  it("knows a deck made since the last time it was open", async () => {
    const { user } = await filling();
    await screen.findByText(/^You have no deck yet\./);
    await user.click(await button("Close"));
    await seed("Deck", { [RING.id]: 1 });
    await user.click(await button("Fill from my decks"));
    expect(
      await screen.findByRole("radio", { name: "All my decks (1)" })
    ).toBeVisible();
  });
});

describe("when there is nothing to fill in", () => {
  it("sends a player without a deck to their decks", async () => {
    await filling();
    expect(await screen.findByText(/^You have no deck yet\./)).toBeVisible();
    expect(screen.getByRole("link", { name: "Open My Decks" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Check what is missing" })
    ).toBeNull();
  });

  it("says that nothing is missing, or that the list has it all", async () => {
    const deckId = await seed("Deck", {});
    const { check, user } = await filling();
    await check();
    expect(await heading("Nothing to change")).toBeVisible();
    expect(
      screen.getByText(/^Your collection has every card these decks need\./)
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Save/ })).toBeNull();

    await list().add(ANA, { ...WANTED_DEFAULTS, scryfallId: OPT.id });
    decks.changeDeck(deckId, { cards: { [OPT.id]: 1 } });
    await user.click(await button("Choose other decks"));
    await check();
    expect(
      await screen.findByText(/^Every card these decks are missing is on your/)
    ).toBeVisible();
  });
});

describe("when it fails", () => {
  const refuse = (status: number, body: object = {}) =>
    server.use(
      http.post("*/api/wishlist/fill", () =>
        HttpResponse.json({ error: "no", ...body }, { status })
      )
    );

  it.each([
    [401, {}, "you are no longer signed in here"],
    [429, {}, "that was a lot of requests"],
    [503, { reason: "notReady" }, "wanted lists are not open yet"],
    [424, { reason: "unknown" }, "Scryfall did not answer"],
    [404, { reason: "notFound" }, "one of these decks is no longer yours"],
    [409, { reason: "busy" }, "your list keeps changing"],
    [500, {}, "could not be checked, and nothing was saved"],
  ])("says why a check is refused with %i", async (status, body, sentence) => {
    await seed("Deck", { [RING.id]: 1 });
    refuse(status, body);
    const { check } = await filling();
    await check();
    expect(await screen.findByRole("alert")).toHaveTextContent(sentence);
    server.resetHandlers();
    await check();
    expect(await heading("1 change to your list")).toBeVisible();
  });

  it("reads the decks again when they could not be read", async () => {
    await seed("Deck", { [RING.id]: 1 });
    server.use(
      http.get(
        "*/api/wishlist/fill",
        () => HttpResponse.json({}, { status: 500 }),
        { once: true }
      )
    );
    const { user } = await filling();
    await user.click(await button("Try again"));
    expect(
      await screen.findByRole("radio", { name: "All my decks (1)" })
    ).toBeChecked();
  });

  it("claims neither a success nor a failure when the answer is lost, and changes nothing twice", async () => {
    await seed("Deck", { [RING.id]: 1 });
    const { check, user } = await filling();
    await check();
    const save = await button("Save 1 change");
    server.use(
      http.post(
        "*/api/wishlist/fill",
        async ({ request }) => {
          await fillOnServer(request);
          return HttpResponse.error();
        },
        { once: true }
      )
    );
    await user.click(save);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^We got no confirmation/
    );
    await user.click(await button("Save 1 change"));
    await heading("Your list is saved. 1 card was added.");
    expect(await said()).toEqual(["1 Sol Ring plan"]);
  });

  it("says in a toast what a confirmation came to once its dialog is closed", async () => {
    await seed("Deck", { [RING.id]: 1 });
    const { check, user } = await filling();
    await check();
    const save = await button("Save 1 change");
    let answer = () => {};
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.post("*/api/wishlist/fill", async ({ request }) => {
        await held;
        return fillOnServer(request);
      })
    );
    await user.click(save);
    await user.keyboard("{Escape}");
    act(() => answer());

    await waitFor(() =>
      expect(useToastStore.getState().toasts).toMatchObject([
        {
          type: "success",
          message: "Your list is saved. 1 card was added.",
        },
      ])
    );
    expect(
      await screen.findByRole("heading", { level: 2, name: "Sol Ring" })
    ).toBeVisible();
  });
});

it("speaks French", async () => {
  await seed("Artefacts", { [RING.id]: 2 }, { [RING.id]: "buy_later" });
  const { user } = await filling("fr");
  await user.click(await button("Vérifier ce qui manque"));
  expect(await heading("1 changement dans votre liste")).toHaveFocus();
  expect(
    screen.getByText("Artefacts : 2 exemplaires à acheter plus tard")
  ).toBeVisible();
  await user.click(await button("Enregistrer 1 changement"));
  expect(
    await heading("Votre liste est enregistrée. 1 carte ajoutée.")
  ).toBeVisible();
});
