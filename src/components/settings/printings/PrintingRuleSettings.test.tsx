/**
 * Settings → Printings (I-57 slice 4): the rule in one sentence, its Scryfall
 * search, three previewed cards, and a save that keeps it.
 *
 * Sociable: the real screen, rule and catalogs. MSW stands in for the two
 * routes, with the answers their own tests pin.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import {
  preferenceOf,
  type PrintingPreferenceFields,
} from "@/lib/printing/printing-preference";
import type { PreviewedCard } from "@/lib/printing/printing-preview";
import { DEFAULT_PRINTING_RULE } from "@/lib/printing/printing-rule";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { PrintingRuleSettings } from "./PrintingRuleSettings";

const SAVE = "/api/user/printing-preference";
const PREVIEW = "/api/printings/preview";
const DEFAULT = preferenceOf(DEFAULT_PRINTING_RULE);

const CARDS: readonly PreviewedCard[] = [
  {
    kind: "chosen",
    name: "Sol Ring",
    imageUri: "https://cards.scryfall.io/grid/front/sol.webp",
    setCode: "fdc",
    setName: "Foundations Commander",
    collectorNumber: "286",
    priceUsd: 1.57,
    treatments: [],
    brokenExclusions: [],
  },
  { kind: "none", name: "Lightning Bolt" },
  {
    kind: "chosen",
    name: "Delighted Halfling",
    imageUri: "https://cards.scryfall.io/grid/front/halfling.webp",
    setCode: "hoc",
    setName: "The Hobbit Commander",
    collectorNumber: "25",
    priceUsd: null,
    treatments: ["borderless", "universesBeyond"],
    brokenExclusions: ["universesBeyond"],
  },
];

let saved: unknown[] = [];
let previewed: unknown[] = [];

const server = setupMsw(
  http.put(SAVE, async ({ request }) => {
    const body = await request.json();
    saved.push(body);
    return HttpResponse.json({ isSaved: true, preference: body });
  }),
  http.post(PREVIEW, async ({ request }) => {
    previewed.push(await request.json());
    return HttpResponse.json({ cards: CARDS });
  })
);

beforeEach(() => {
  saved = [];
  previewed = [];
});

function show({
  isSaved = false,
  preference = DEFAULT,
  locale = "en",
}: {
  readonly isSaved?: boolean;
  readonly preference?: PrintingPreferenceFields;
  readonly locale?: TestLocale;
} = {}) {
  return renderWithProviders(
    <PrintingRuleSettings isSaved={isSaved} preference={preference} />,
    { locale }
  );
}

const choose = (role: "radio" | "checkbox", name: string | RegExp) =>
  userEvent.click(screen.getByRole(role, { name }));
const pressSave = () =>
  userEvent.click(screen.getByRole("button", { name: "Save" }));

/** The query of the link to Scryfall. */
const scryfallQuery = () =>
  new URL(
    screen
      .getByRole("link", { name: "Check this rule on Scryfall" })
      .getAttribute("href") ?? ""
  ).searchParams.get("q");

describe("the rule in words", () => {
  it.each<[TestLocale, string]>([
    [
      "en",
      "Newest printing, no Universes Beyond, Secret Lair, The List, or promos, my copies first.",
    ],
    [
      "fr",
      "L’édition la plus récente, sans Universes Beyond, Secret Lair, The List ou cartes promotionnelles, mes exemplaires d’abord.",
    ],
  ])("says the default in one sentence (%s)", (locale, sentence) => {
    show({ locale });

    expect(screen.getByText(sentence)).toBeVisible();
    expect(screen.getAllByRole("radio", { checked: true })).toHaveLength(1);
  });

  it("follows the choices, and the Scryfall search with them", async () => {
    show();
    expect(screen.getByText(/still gets a printing/)).toBeVisible();

    await choose("radio", "The original");
    for (const group of ["Secret Lair", "The List", "promos"]) {
      await choose("checkbox", group);
    }
    await choose("checkbox", /If I own a printing/);

    expect(
      screen.getByText("Original printing, no Universes Beyond.")
    ).toBeVisible();
    expect(scryfallQuery()).toBe(
      '(!"Sol Ring" or !"Lightning Bolt" or !"Delighted Halfling") game:paper not:universesbeyond prefer:oldest'
    );

    await choose("checkbox", "Universes Beyond");
    expect(screen.getByText("Original printing.")).toBeVisible();
    expect(screen.queryByText(/still gets a printing/)).toBeNull();
  });

  it("asks which frame only when a frame goes first", async () => {
    show();
    expect(screen.queryByRole("group", { name: "Which frame?" })).toBeNull();

    await choose("radio", "A frame I prefer");
    const frames = screen.getByRole("group", { name: "Which frame?" });
    expect(
      within(frames).getByRole("radio", { name: "Ordinary" })
    ).toBeChecked();
    await choose("radio", "Borderless");
    expect(
      screen.getByText(/^A borderless printing if there is one, otherwise/)
    ).toBeVisible();
    await pressSave();

    await waitFor(() =>
      expect(saved).toEqual([
        { ...DEFAULT, order: "frame", frame: "borderless" },
      ])
    );

    await choose("radio", "The newest");
    await pressSave();
    await waitFor(() => expect(saved.at(-1)).toEqual(DEFAULT));
  });
});

describe("what the page claims", () => {
  it("says which cards follow the rule, which do not, and that no card in a deck changes", () => {
    show();

    expect(
      screen.getByRole("heading", {
        name: "Cards you add follow this rule",
      })
    ).toBeVisible();
    expect(
      screen.getByText(/^Once you have saved a rule, it chooses/)
    ).toHaveTextContent(
      /search, quick add, drag, a suggestion, Considering.*commander, partner or companion.*decklist.*Bulk Edit.*AI wizard.*basic lands.*another deck/
    );
    expect(screen.getByText(/^It does not choose for/)).toHaveTextContent(
      /from your collection.*complete a deck or replace a card.*deck you copy keeps its printings.*card package follows your rule/
    );
    expect(screen.getByText(/cards already in a deck change only when you ask/)).toBeVisible();
  });

  it("says that the rule is the site's default until one is saved", async () => {
    show();
    expect(screen.getByText(/this is the site’s default/)).toBeVisible();

    await pressSave();

    expect(await screen.findByText("Your rule is saved.")).toBeVisible();
    expect(screen.queryByText(/this is the site’s default/)).toBeNull();
  });

  it("sends one save at a time, and stays busy when a choice changes meanwhile", async () => {
    let answer: () => void = () => undefined;
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.put(SAVE, async ({ request }) => {
        saved.push(await request.json());
        await answered;
        return HttpResponse.json({});
      })
    );
    show();

    await pressSave();
    await choose("radio", "The original");

    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
    answer();
    expect(await screen.findByRole("button", { name: "Save" })).toBeEnabled();
    expect(saved).toEqual([DEFAULT]);
    // The rule on screen is not the one that was saved.
    expect(screen.queryByText("Your rule is saved.")).toBeNull();
  });

  it("says that nothing was saved when the network fails", async () => {
    server.use(http.put(SAVE, () => HttpResponse.error()));
    show();

    await pressSave();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your rule was not saved. Try again in a moment."
    );
  });

  it("no longer says saved once the rule on screen is another one", async () => {
    show({ isSaved: true });
    await pressSave();
    await screen.findByText("Your rule is saved.");

    await choose("radio", "The original");

    expect(screen.queryByText("Your rule is saved.")).toBeNull();
  });

  it.each([
    [500, "Your rule was not saved. Try again in a moment."],
    [401, "You are no longer signed in here. Your rule was not saved."],
  ])("says why nothing was saved, after a %i", async (status, message) => {
    server.use(http.put(SAVE, () => new HttpResponse(null, { status })));
    show();

    await pressSave();

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByText(/this is the site’s default/)).toBeVisible();
  });
});

describe("the preview", () => {
  it("names each printing in words, and what a fallback breaks", async () => {
    show();

    expect(
      await screen.findByRole("img", {
        name: "Sol Ring, Foundations Commander, Ordinary version",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: "Delighted Halfling, The Hobbit Commander, Borderless and Universes Beyond",
      })
    ).toBeInTheDocument();
    const [ring, bolt, halfling] = screen
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    expect(ring).toContain("Foundations Commander (FDC) no. 286");
    expect(ring).toContain("$1.57");
    expect(ring).not.toContain("Printed only");
    expect(bolt).toContain("This card has no paper printing.");
    expect(halfling).toContain("No known price");
    expect(halfling).toContain(
      "Printed only in what you leave out: Universes Beyond."
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("asks once for a run of choices, for the last one, and not for owned copies", async () => {
    show();
    await choose("radio", "The original");
    await choose("radio", /The cheapest/);
    await screen.findByText("$1.57");

    expect(previewed).toEqual([
      { ...DEFAULT, order: "cheapest", ownedFirst: false },
    ]);

    await choose("checkbox", /If I own a printing/);
    expect(screen.getByRole("list")).toHaveAttribute("aria-busy", "false");
  });

  it("keeps the three places while it loads", async () => {
    server.use(
      http.post(PREVIEW, async () => {
        await delay("infinite");
        return HttpResponse.json({ cards: [] });
      })
    );
    show();

    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByRole("list")).toHaveAttribute("aria-busy", "true");
    expect(screen.getAllByText("Loading…")).toHaveLength(3);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    [502, "The preview is not complete. You can still save your rule."],
    [
      429,
      "That was a lot of previews. Wait a minute, then try again. You can still save your rule.",
    ],
  ])(
    "keeps them after a %i, says so, and tries again",
    async (status, words) => {
      server.use(
        http.post(PREVIEW, () => new HttpResponse(null, { status }), {
          once: true,
        })
      );
      show();

      expect(await screen.findByRole("alert")).toHaveTextContent(words);
      expect(screen.getAllByRole("listitem")).toHaveLength(3);

      await pressSave();
      expect(await screen.findByText("Your rule is saved.")).toBeVisible();

      await userEvent.click(screen.getByRole("button", { name: "Try again" }));
      expect(await screen.findByText("$1.57")).toBeVisible();
      expect(screen.queryByRole("alert")).toBeNull();
    }
  );

  it.each([[null], [{ cards: "none" }], [{ cards: [{ kind: "none" }] }]])(
    "takes an answer it cannot read for a failure: %j",
    async (body) => {
      server.use(http.post(PREVIEW, () => HttpResponse.json(body)));
      show();

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "The preview is not complete."
      );
      expect(screen.getAllByRole("listitem")).toHaveLength(3);
    }
  );

  it("offers to try again when Scryfall answered for some cards only", async () => {
    server.use(
      http.post(PREVIEW, () =>
        HttpResponse.json({
          cards: [CARDS[0], { kind: "unavailable", name: "Lightning Bolt" }],
        })
      )
    );
    show();

    expect(
      await screen.findByText("Scryfall gave no answer for this card.")
    ).toBeVisible();
    expect(screen.getByText("$1.57")).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});
