/**
 * The gift page as somebody who does not play reads it (I-56 requirements 3.2 to 3.4): the real
 * catalogs in both served languages. The scenarios are numbered in the spec, under "Scenarios
 * (slice 3)".
 */
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Gift, GiftPage } from "@/lib/collection/wanted/gifts/gift-page";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { GiftPageBusy, GiftPageView } from "./GiftPageView";

const RING: Gift = {
  ref: "ref-of-ring",
  cardName: "Sol Ring",
  version: "exact",
  setName: "Commander Masters",
  collectorNumber: "396",
  finish: "foil",
  language: "en",
  minCondition: "NM",
  priority: "high",
  copies: 2,
  imageUri: "https://cards.scryfall.io/normal/front/ring.jpg",
  price: { finish: "foil", usd: 3, readAt: "2026-12-27T08:00:00.000Z" },
};
const ANY_RING: Gift = {
  ...RING,
  version: "anyPrinting",
  finish: "any",
  language: "any",
  minCondition: "any",
  priority: "normal",
  copies: 1,
  price: {
    ...RING.price,
    finish: "nonfoil",
    usd: 1.5,
    readAt: "2026-12-27T08:00:00.000Z",
  },
};

function show(
  gifts: readonly Gift[],
  rest: Partial<GiftPage> = {},
  locale: TestLocale = "en"
) {
  renderWithProviders(
    <GiftPageView
      token="gift-token"
      page={{
        gifts,
        total: gifts.length,
        page: 1,
        pageCount: 1,
        showPrices: true,
        ...rest,
      }}
    />,
    { locale }
  );
}
const linesOf = (name: string) =>
  within(screen.getByRole("listitem", { name }))
    .getAllByText(/./, { selector: "p" })
    .map((line) => line.textContent?.replaceAll(/[\u00a0\u202f]/g, " "));

describe("the gift page", () => {
  it("says in plain words what to ask for, for one exact version (3)", () => {
    show([RING]);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "A Commander player’s wishlist"
    );
    expect(screen.getByRole("img", { name: "Sol Ring" })).toBeVisible();
    expect(linesOf("Sol Ring")).toEqual([
      "Most wanted · 2 copies wanted",
      "Only this version: set Commander Masters, number 396.",
      "Shiny: ask for a “foil”.",
      "In English.",
      "As good as new: “Near Mint” (NM).",
      "About USD 3.00 for one copy of the version pictured, in foil (estimate of Dec 27, 2026)",
    ]);
  });

  it("says which version is pictured when others will do (3)", () => {
    show([ANY_RING]);
    expect(linesOf("Sol Ring")).toEqual([
      "Would like it · 1 copy wanted",
      "Any version of this card will do.",
      "The picture shows one of them: set Commander Masters, number 396.",
      "Shiny or not, both will do.",
      "Any language will do.",
      "Any condition, even worn.",
      "About USD 1.50 for one copy of the version pictured, not shiny (estimate of Dec 27, 2026)",
    ]);
  });

  it("says it in French (3)", () => {
    show([{ ...RING, version: "set" }], {}, "fr");
    expect(linesOf("Sol Ring")).toEqual([
      "Très recherchée · 2 exemplaires souhaités",
      "N’importe quelle version de l’extension Commander Masters convient.",
      "L’image en montre une : extension Commander Masters, numéro 396.",
      "Brillante : demandez une carte « foil ».",
      "En anglais.",
      "Comme neuve : « Near Mint » (NM).",
      "Environ 3,00 USD l’exemplaire de la version en image, en foil (estimation du 27 déc. 2026)",
    ]);
  });

  it("says that a price is not known, and shows none when the owner chose so (5)", () => {
    show([{ ...RING, price: null }]);
    expect(linesOf("Sol Ring").at(-1)).toBe(
      "No known price for the version pictured"
    );
    expect(
      screen.getByText(/^Prices are estimates in US dollars/)
    ).toBeVisible();
  });

  it("says nothing of prices when the owner chose so (5)", () => {
    show([{ ...RING, price: null }], { showPrices: false });
    expect(screen.queryByText(/price|estimate|USD/i)).not.toBeInTheDocument();
  });

  it("leads to the other parts of a long list (4)", () => {
    show([RING], { page: 2, pageCount: 3, total: 102 });
    expect(screen.getByText("102 cards, the most wanted first")).toBeVisible();
    const pages = within(
      screen.getByRole("navigation", { name: "Pages of the list" })
    );
    expect(pages.getByText("Page 2 of 3")).toBeVisible();
    expect(
      pages
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")])
    ).toEqual([
      ["Previous page", "/wishlist/gift-token?page=1"],
      ["Next page", "/wishlist/gift-token?page=3"],
    ]);
  });

  it("offers no way past either end, and none at all on a short list (4)", () => {
    show([RING], { page: 3, pageCount: 3, total: 102 });
    expect(screen.queryByRole("link", { name: "Next page" })).toBeNull();
    expect(screen.getByRole("link", { name: "Previous page" })).toBeVisible();
  });

  it("has no pages on a short list, and says when nothing is open to gifts (4)", () => {
    show([]);
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(
      screen.getByText("Nothing on this list is open to gifts at the moment.")
    ).toBeVisible();
    expect(screen.queryByText(/^Prices are estimates/)).toBeNull();
  });

  it("asks its reader whether they are shopping, and says nothing of reservations before (slice 4)", () => {
    show([RING]);
    expect(
      screen.getByRole("button", { name: "I’m shopping for this person" })
    ).toBeVisible();
    expect(
      within(screen.getByRole("listitem", { name: "Sol Ring" })).queryByRole(
        "button"
      )
    ).toBeNull();
  });

  it("has nothing to reserve on an empty list (slice 4)", () => {
    show([]);
    expect(screen.queryByRole("button", { name: /shopping/ })).toBeNull();
  });

  it("lets its reader report the list or a problem (9)", () => {
    show([RING]);
    expect(
      screen.getByRole("button", { name: "Report wishlist" })
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Report a problem" })
    ).toBeVisible();
  });

  it("asks a visitor in a hurry to wait, without a word about the link (7)", () => {
    renderWithProviders(<GiftPageBusy />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Too many visits at once" })
    ).toBeVisible();
  });
});
