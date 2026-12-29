/**
 * What the printing selector says of each printing, and the one the player's rule picks (I-57
 * slice 12, requirement 7.3).
 *
 * Sociable: the real dialog, hooks, catalogs and rule client. MSW answers Scryfall's search, our
 * card cache and our rule route; each test counts what was asked.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCollectionStore } from "@/lib/collection/store";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { RuledPrintingsAnswer } from "@/lib/printing/ruled-printing";
import type { PrintingSource } from "@/lib/printing/printing-source";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { PrintingSelectorModal } from "./PrintingSelectorModal";

const bolt = (overrides: Partial<ScryfallCard>) =>
  aScryfallCard({ name: "Lightning Bolt", lang: "en", ...overrides });

const MAGIC_2010 = bolt({
  id: "m10",
  set: "m10",
  set_name: "Magic 2010",
  collector_number: "146",
  prices: { usd: "1.20", eur: "0.90" },
});
const SECRET_LAIR = bolt({
  id: "sld",
  set: "sld",
  set_name: "Secret Lair Drop",
  collector_number: "7★",
  prices: { usd: null, usd_foil: "12.50", eur: "11.00" },
});
const SECRET_LAIR_ETCHED = bolt({
  id: "sld-etched",
  set: "sld",
  set_name: "Secret Lair Drop",
  collector_number: "901a",
  prices: { usd: null, usd_foil: null, usd_etched: "8.00" },
});
const THE_LIST = bolt({
  id: "plst",
  set: "plst",
  set_name: "The List",
  collector_number: "M10-146",
  prices: { usd: null, usd_foil: null, eur: "3.00" },
});
const LISTED = [MAGIC_2010, SECRET_LAIR, SECRET_LAIR_ETCHED, THE_LIST];

/** The printing of 1993: the rule's pick when Scryfall's list does not hold it. */
const ALPHA = bolt({
  id: "lea",
  set: "lea",
  set_name: "Limited Edition Alpha",
  collector_number: "161",
  prices: { usd: "900.00" },
});

let listed: readonly ScryfallCard[] = [];
let ruleAnswer: () => Response | Promise<Response>;
let asked: { search: number; rule: number; card: string[] };

const picks = (scryfallId: string, printingSource: PrintingSource = "rule") => {
  const answer: RuledPrintingsAnswer = {
    hasRule: true,
    printings: [
      {
        name: "Lightning Bolt",
        columns: {
          scryfallId,
          imageUri: "",
          artCropUri: "",
          price: null,
          priceEur: null,
          printingSource,
        },
      },
    ],
  };
  return () => HttpResponse.json(answer);
};

const server = setupMsw(
  http.get("https://api.scryfall.com/cards/search", () => {
    asked.search += 1;
    return HttpResponse.json({
      object: "list",
      total_cards: listed.length,
      has_more: false,
      data: listed,
    });
  }),
  http.post("/api/printings/resolve", () => {
    asked.rule += 1;
    return ruleAnswer();
  }),
  http.get("*/api/cache/cards", ({ request }) => {
    const id = new URL(request.url).searchParams.get("id") ?? "";
    asked.card.push(id);
    return id === ALPHA.id
      ? HttpResponse.json({ hit: true, data: ALPHA })
      : new HttpResponse(null, { status: 503 });
  }),
  http.get("https://api.scryfall.com/cards/:id", () =>
    HttpResponse.json({ object: "error" }, { status: 503 })
  )
);

beforeEach(() => {
  // The rule client remembers when it last asked: a fresh one for each test.
  vi.resetModules();
  asked = { search: 0, rule: 0, card: [] };
  listed = LISTED;
  ruleAnswer = () => HttpResponse.json({ hasRule: false, printings: [] });
  useDeckStore.setState({ activeDeckId: "deck-1" });
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
});

function openSelector({
  locale = "en",
  isForDeck,
}: { readonly locale?: TestLocale; readonly isForDeck?: boolean } = {}) {
  const onSelect = vi.fn();
  renderWithProviders(
    <PrintingSelectorModal
      card={MAGIC_2010}
      isForDeck={isForDeck}
      onSelect={onSelect}
      onClose={vi.fn()}
    />,
    { locale }
  );
  return onSelect;
}

const tile = (name: string) => screen.findByRole("button", { name });
const marks = () => screen.queryAllByText("Your rule’s pick");
/** The rule was asked, and its answer has had the time to show. */
const ruleAnswered = async () => {
  await waitFor(() => expect(asked.rule).toBe(1));
  await new Promise((resolve) => setTimeout(resolve, 50));
};

describe("a printing in the selector", () => {
  it("is named by its set and collector number, so two printings of one set differ", async () => {
    openSelector();

    expect(
      await tile("Lightning Bolt — Secret Lair Drop, no. 7★")
    ).toBeVisible();
    expect(
      await tile("Lightning Bolt — Secret Lair Drop, no. 901a")
    ).toBeVisible();
    expect(screen.getByText("SLD no. 7★")).toBeVisible();
    expect(screen.getByText("PLST no. M10-146")).toBeVisible();
  });

  it("shows its price in dollars, the finish when it is not the ordinary one, and no zero for a missing one", async () => {
    openSelector();

    expect(
      await tile("Lightning Bolt — Magic 2010, no. 146")
    ).toHaveAccessibleDescription(/^USD\s1\.20$/u);
    expect(
      await tile("Lightning Bolt — Secret Lair Drop, no. 7★")
    ).toHaveAccessibleDescription(/^Foil: USD\s12\.50$/u);
    expect(
      await tile("Lightning Bolt — Secret Lair Drop, no. 901a")
    ).toHaveAccessibleDescription(/^Etched foil: USD\s8\.00$/u);
    // Its euro price is not a dollar price.
    expect(
      await tile("Lightning Bolt — The List, no. M10-146")
    ).toHaveAccessibleDescription("No known price");
  });

  it("reads in French", async () => {
    ruleAnswer = picks(MAGIC_2010.id);
    openSelector({ locale: "fr" });

    const picked = await tile("Lightning Bolt — Magic 2010, n° 146");
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Votre règle d’édition choisit Magic 2010, n° 146."
      )
    );
    expect(picked).toHaveAccessibleDescription(
      /^Choix de votre règle 1,20\sUSD$/u
    );
    expect(screen.getByText("Foil : 12,50 USD")).toBeVisible();
  });

  it("shows both Scryfall prices of the printing under the keyboard's focus", async () => {
    openSelector();
    (await tile("Lightning Bolt — Secret Lair Drop, no. 7★")).focus();

    const prices = within(
      screen.getByRole("region", { name: "Scryfall prices" })
    );
    expect(await prices.findByText(/^EUR\s11\.00$/u)).toBeVisible();
    expect(prices.getByText("No USD from Scryfall")).toBeVisible();
  });
});

describe("a deck row whose printings could not be loaded", () => {
  it("is offered by its name alone, and nothing is made up", async () => {
    server.use(
      http.get("https://api.scryfall.com/cards/search", () =>
        HttpResponse.json({ object: "error" }, { status: 404 })
      )
    );
    renderWithProviders(
      <PrintingSelectorModal
        card={aScryfallCard({ id: "row", name: "Lightning Bolt" })}
        onSelect={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(
      await screen.findByRole("button", { name: "Lightning Bolt" })
    ).toHaveAccessibleDescription("No known price");
    expect(screen.queryByText(/undefined/iu)).not.toBeInTheDocument();
  });
});

describe("the rule's pick", () => {
  it("is marked on its printing and named above the list, and changes no order", async () => {
    ruleAnswer = picks(SECRET_LAIR.id);
    openSelector();

    expect(await screen.findByText("Your rule’s pick")).toBeVisible();
    expect(marks()).toHaveLength(1);
    expect(
      await tile("Lightning Bolt — Secret Lair Drop, no. 7★")
    ).toHaveAccessibleDescription(/^Your rule’s pick Foil: USD\s12\.50$/u);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Your printing rule picks Secret Lair Drop, no. 7★."
    );
    expect(
      screen
        .getAllByRole("button", { name: /^Lightning Bolt — / })
        .map((button) => button.getAttribute("aria-label"))
    ).toEqual([
      "Lightning Bolt — Magic 2010, no. 146",
      "Lightning Bolt — Secret Lair Drop, no. 7★",
      "Lightning Bolt — Secret Lair Drop, no. 901a",
      "Lightning Bolt — The List, no. M10-146",
    ]);
    // The list already loaded holds it: nothing more is asked.
    expect(asked).toEqual({ search: 1, rule: 1, card: [] });
  });

  it("is reached from its sentence, in a list of hundreds", async () => {
    listed = [
      ...Array.from({ length: 174 }, (_, index) =>
        bolt({ id: `p${index}`, set: "sld", collector_number: `${index}` })
      ),
      THE_LIST,
    ];
    ruleAnswer = picks(THE_LIST.id);
    const user = userEvent.setup();
    openSelector();

    await user.click(await screen.findByRole("button", { name: "Show it" }));

    expect(await tile("Lightning Bolt — The List, no. M10-146")).toHaveFocus();
  });

  it("says so when the rule leaves out every printing of the card", async () => {
    ruleAnswer = picks(MAGIC_2010.id, "fallback");
    openSelector();

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Your printing rule leaves out every printing of this card. The best one left is Magic 2010, no. 146."
      )
    );
    expect(marks()).toHaveLength(1);
  });

  // Scryfall's first page holds 175 printings, and a French player's list the French ones only.
  it("joins the end of a list that does not hold it, with one request", async () => {
    ruleAnswer = picks(ALPHA.id);
    const onSelect = openSelector();

    const picked = await tile(
      "Lightning Bolt — Limited Edition Alpha, no. 161"
    );
    expect(picked).toHaveAccessibleDescription(
      /^Your rule’s pick USD\s900\.00$/u
    );
    expect(
      screen.getAllByRole("button", { name: /^Lightning Bolt — / }).at(-1)
    ).toBe(picked);
    expect(asked).toEqual({ search: 1, rule: 1, card: [ALPHA.id] });

    await userEvent.click(picked);
    expect(onSelect).toHaveBeenCalledWith(ALPHA);
  });

  it("does not keep the player from choosing another printing", async () => {
    ruleAnswer = picks(MAGIC_2010.id);
    const onSelect = openSelector();
    await screen.findByText("Your rule’s pick");

    await userEvent.click(await tile("Lightning Bolt — The List, no. M10-146"));

    expect(onSelect).toHaveBeenCalledWith(THE_LIST);
  });
});

describe("no mark and no sentence", () => {
  const nothingIsSaid = () => {
    expect(marks()).toHaveLength(0);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.queryByText(/\brule\b/u)).not.toBeInTheDocument();
  };

  // The owner's decision D-46.
  it("for a player who saved no rule", async () => {
    openSelector();
    await tile("Lightning Bolt — Magic 2010, no. 146");
    await ruleAnswered();
    nothingIsSaid();
  });

  it.each([
    ["our server fails", () => new HttpResponse(null, { status: 500 })],
    ["our server is out of reach", () => HttpResponse.error()],
    [
      "Scryfall gave the rule no answer",
      () => HttpResponse.json({ hasRule: true, printings: [] }),
    ],
  ])("when %s", async (_, answer) => {
    ruleAnswer = answer;
    openSelector();
    await tile("Lightning Bolt — Magic 2010, no. 146");
    await ruleAnswered();
    nothingIsSaid();
  });

  it("when the picked printing cannot be described", async () => {
    ruleAnswer = picks("unknown-printing");
    openSelector();
    await tile("Lightning Bolt — Magic 2010, no. 146");
    await waitFor(() => expect(asked.card).toEqual(["unknown-printing"]));
    await ruleAnswered();
    nothingIsSaid();
  });

  it("for a guest, whose rule is not even asked", async () => {
    ruleAnswer = picks(MAGIC_2010.id);
    useDeckStore.setState({ activeDeckId: GUEST_DECK_ID });
    openSelector();
    await tile("Lightning Bolt — Magic 2010, no. 146");
    nothingIsSaid();
    expect(asked.rule).toBe(0);
  });

  it("where the printing does not enter a deck, as in the collection", async () => {
    ruleAnswer = picks(MAGIC_2010.id);
    openSelector({ isForDeck: false });
    await tile("Lightning Bolt — Magic 2010, no. 146");
    nothingIsSaid();
    expect(asked.rule).toBe(0);
  });

  it("while the rule's answer is awaited: the printings are already there to choose", async () => {
    let answerNow = () => {};
    const held = new Promise<void>((resolve) => (answerNow = resolve));
    ruleAnswer = async () => {
      await held;
      return picks(MAGIC_2010.id)();
    };
    openSelector();

    expect(await tile("Lightning Bolt — Magic 2010, no. 146")).toBeEnabled();
    nothingIsSaid();

    answerNow();
    expect(await screen.findByText("Your rule’s pick")).toBeVisible();
  });
});
