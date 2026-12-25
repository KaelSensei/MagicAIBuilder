import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { renderInBuilder } from "@/components/search/testing/render-in-builder";
import { setupMsw } from "@/test/msw";
import { QuickAddPaletteHost } from "./QuickAddPaletteHost";
import { quickAddPaletteCode } from "./QuickAddPaletteSlot";
import type { ScryfallCard } from "@/lib/scryfall/types";

const SIMIC = { legality: "commander", identityClause: "id<=UG" };
const searched: string[] = [];

const SOL_RING: ScryfallCard = {
  id: "sol",
  name: "Sol Ring",
  mana_cost: "{1}",
  cmc: 1,
  type_line: "Artifact",
  color_identity: [],
  prices: { usd: "1.50", usd_foil: null, eur: null },
};

function searchPage(cards: readonly ScryfallCard[]) {
  return {
    object: "list" as const,
    total_cards: cards.length,
    has_more: false,
    data: cards,
  };
}

const server = setupMsw(
  http.get("/api/cache/search", ({ request }) => {
    searched.push(new URL(request.url).searchParams.get("query") ?? "");
    const query = new URL(request.url).searchParams.get("query") ?? "";
    const cards = query.includes("name:/Sol/") ? [SOL_RING] : [];
    return HttpResponse.json({ hit: true, data: searchPage(cards) });
  })
);

// The palette's code loads on demand; here it has arrived, so it opens at once.
beforeAll(() => quickAddPaletteCode.load());

describe("QuickAddPaletteHost", () => {
  beforeEach(() => {
    searched.length = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens with Ctrl+K and does not search a one-letter line", async () => {
    const user = userEvent.setup();
    renderInBuilder(<QuickAddPaletteHost scope={SIMIC} onAdd={vi.fn()} />);

    await user.keyboard("{Control>}k{/Control}");
    expect(screen.getByRole("dialog", { name: "Quick add" })).toBeTruthy();

    await user.type(screen.getByRole("combobox", { name: "Quick add" }), "s");
    expect(searched).toEqual([]);
    expect(screen.getByText("Type at least two letters.")).toBeTruthy();
  });

  it("starts on the line, and typing replaces what an earlier opening left", async () => {
    const user = userEvent.setup();
    renderInBuilder(<QuickAddPaletteHost scope={SIMIC} onAdd={vi.fn()} />);
    const line = () => screen.getByRole("combobox", { name: "Quick add" });

    await user.keyboard("{Control>}k{/Control}s");
    expect(line()).toHaveValue("s");

    await user.keyboard("{Escape}{Control>}k{/Control}x");
    expect(line()).toHaveValue("x");
  });

  it("runs the name query inside the commander's colours and adds on Enter", async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    renderInBuilder(<QuickAddPaletteHost scope={SIMIC} onAdd={onAdd} />);

    await user.click(screen.getByRole("button", { name: "Quick add" }));
    await user.type(screen.getByRole("combobox", { name: "Quick add" }), "Sol");

    expect(
      await screen.findByRole("option", { name: /Sol Ring/ })
    ).toBeTruthy();
    expect(searched.at(-1)).toBe("name:/Sol/ legal:commander id<=UG");

    await user.keyboard("{Enter}");
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Sol Ring" }),
      "main"
    );
    expect(screen.getByRole("dialog", { name: "Quick add" })).toBeTruthy();
  });

  it("opens with ⌘K on macOS and closes with ⌘K again", async () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"
    );
    const user = userEvent.setup();
    renderInBuilder(<QuickAddPaletteHost scope={SIMIC} onAdd={vi.fn()} />);

    await user.keyboard("{Meta>}k{/Meta}");
    expect(screen.getByRole("dialog", { name: "Quick add" })).toBeTruthy();

    await user.keyboard("{Meta>}k{/Meta}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("stays closed for Ctrl+K on macOS and for Ctrl+Shift+K elsewhere", async () => {
    const user = userEvent.setup();
    renderInBuilder(<QuickAddPaletteHost scope={SIMIC} onAdd={vi.fn()} />);

    await user.keyboard("{Control>}{Shift>}k{/Shift}{/Control}");
    expect(screen.queryByRole("dialog")).toBeNull();

    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"
    );
    await user.keyboard("{Control>}k{/Control}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says when the search fails and does not add a card", async () => {
    server.use(
      http.get(
        "/api/cache/search",
        () => new HttpResponse(null, { status: 500 })
      ),
      http.get(
        "https://api.scryfall.com/cards/search",
        () => new HttpResponse(null, { status: 500 })
      )
    );
    const user = userEvent.setup();
    const onAdd = vi.fn();
    renderInBuilder(
      <QuickAddPaletteHost
        scope={{ legality: "commander", identityClause: "" }}
        onAdd={onAdd}
      />
    );

    await user.click(screen.getByRole("button", { name: "Quick add" }));
    await user.type(screen.getByRole("combobox", { name: "Quick add" }), "zz");

    expect(
      await screen.findByRole("alert", {}, { timeout: 8000 })
    ).toHaveTextContent("The search could not be completed.");
    await user.keyboard("{Enter}");
    expect(onAdd).not.toHaveBeenCalled();
  });
});
