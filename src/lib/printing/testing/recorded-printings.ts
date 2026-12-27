/**
 * Printings of five cards, recorded from Scryfall for the tests of the printing
 * rule (I-57, "Testing strategy").
 *
 * Recorded on 2026-12-27 from https://api.scryfall.com/cards/search, `unique:prints`,
 * for each card's exact name. Each printing keeps the fields the choice reads,
 * with the values Scryfall sent; the id is written `<set> <collector number>`
 * so that a test reads. They are a part of each card's printings: the first and
 * the last of every order, ties, and one of every kind the rule tells apart.
 *
 * @module printing/testing/recorded-printings
 */
import type { PrintingFacts } from "@/lib/printing/choose-printing";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** A recorded printing: what the choice reads, and the finishes, which tell why a price is missing. */
export type RecordedPrinting = PrintingFacts & Pick<ScryfallCard, "finishes">;

/** One printing; the facts left out are those of an ordinary English paper printing. */
function recorded(
  id: string,
  releasedAt: string,
  usd: string | null,
  facts: Partial<RecordedPrinting> = {}
): RecordedPrinting {
  const [set, collectorNumber] = id.split(" ");
  return {
    id,
    set,
    collector_number: collectorNumber,
    released_at: releasedAt,
    prices: { usd },
    lang: "en",
    games: ["paper"],
    digital: false,
    frame: "2015",
    border_color: "black",
    full_art: false,
    promo: false,
    finishes: ["nonfoil"],
    ...facts,
  };
}

/** The recorded printings of each card, in no order: the choice must not depend on one. */
export const RECORDED_PRINTINGS = {
  "Sol Ring": [
    recorded("sld 2587", "2026-12-16", "19.99", {
      border_color: "borderless",
      finishes: ["nonfoil", "foil"],
      frame_effects: ["inverted"],
      promo_types: ["universesbeyond"],
    }),
    recorded("pw26 25", "2026-12-11", null, {
      frame: "1997",
      promo: true,
      finishes: ["foil"],
      promo_types: ["wizardsplaynetwork"],
    }),
    recorded("trc 499", "2026-11-13", "1.30", {
      games: ["paper", "mtgo"],
      finishes: ["nonfoil", "foil"],
      promo_types: ["surgefoil", "universesbeyond"],
    }),
    recorded("frc 21", "2026-10-02", "1.69", { games: ["paper", "mtgo"] }),
    recorded("fdc 286", "2026-10-02", "1.57", { games: ["paper", "mtgo"] }),
    recorded("plst BLC-129", "2026-08-10", "2.40"),
    recorded("soc 427", "2026-04-24", null, {
      border_color: "borderless",
      promo: true,
      games: ["paper", "mtgo"],
      finishes: ["foil"],
      frame_effects: ["inverted"],
    }),
    recorded("lea 269", "1993-08-05", "3300.00", { frame: "1993" }),
    recorded("3ed 274", "1994-04-11", "25.38", {
      frame: "1993",
      border_color: "white",
    }),
    recorded("slz 114", "2026-09-02", "13.29", { full_art: true }),
  ],
  "Command Tower": [
    recorded("sld 7179", "2026-11-09", null, {
      full_art: true,
      finishes: ["foil"],
      promo_types: ["sldbonus", "universesbeyond"],
    }),
    recorded("trc 521", "2026-11-13", "0.50", {
      games: ["paper", "mtgo"],
      finishes: ["nonfoil", "foil"],
      promo_types: ["surgefoil", "universesbeyond"],
    }),
    recorded("frc 22", "2026-10-02", "0.31", {
      games: ["paper", "mtgo", "arena"],
    }),
    recorded("plst BLC-130", "2026-09-28", "0.26"),
    recorded("msc 236", "2026-06-26", "0.25", {
      games: ["paper", "mtgo"],
      finishes: ["nonfoil", "foil"],
      promo_types: ["surgefoil", "universesbeyond"],
    }),
    recorded("pw25 17", "2025-12-12", null, {
      full_art: true,
      promo: true,
      finishes: ["foil"],
      promo_types: ["playpromo", "wizardsplaynetwork"],
    }),
    recorded("soc 129", "2026-04-24", "0.16", { games: ["paper", "mtgo"] }),
    recorded("cmd 269", "2011-06-17", "0.83", {
      frame: "2003",
      games: ["paper", "mtgo"],
    }),
  ],
  "Dark Ritual": [
    recorded("slz 38", "2026-09-02", "7.10", { full_art: true }),
    recorded("sld 2678", "2026-07-20", "13.94", {
      border_color: "borderless",
      finishes: ["nonfoil", "foil"],
      frame_effects: ["inverted"],
    }),
    recorded("a25 82", "2018-03-16", "3.98", {
      games: ["paper", "mtgo"],
      finishes: ["nonfoil", "foil"],
    }),
    recorded("sum 99", "1994-06-21", "0.44", {
      frame: "1993",
      border_color: "white",
    }),
    recorded("lea 98", "1993-08-05", "299.99", { frame: "1993" }),
    recorded("4ed 129", "1995-04-01", "5.79", {
      frame: "1993",
      border_color: "white",
    }),
    recorded("j21 783", "2021-08-26", null, {
      digital: true,
      games: ["arena"],
    }),
    recorded("sta 26", "2021-04-23", "10.07", {
      border_color: "borderless",
      games: ["arena", "paper", "mtgo"],
      finishes: ["nonfoil", "foil", "etched"],
      frame_effects: ["showcase"],
    }),
    recorded("sta 89", "2021-04-23", "44.82", {
      border_color: "borderless",
      lang: "ja",
      games: ["arena", "paper", "mtgo"],
      finishes: ["nonfoil", "foil", "etched"],
    }),
    recorded("mmq 129", "1999-10-04", "4.81", {
      frame: "1997",
      games: ["paper", "mtgo"],
      finishes: ["nonfoil", "foil"],
    }),
    recorded("fca 8", "2025-06-13", "11.30", {
      border_color: "borderless",
      full_art: true,
      games: ["paper", "arena", "mtgo"],
      finishes: ["nonfoil", "foil"],
      frame_effects: ["inverted"],
      promo_types: ["sourcematerial", "universesbeyond", "ffix", "boosterfun"],
    }),
  ],
  "The One Ring": [
    recorded("hoc 44", "2026-08-14", "145.71", {
      border_color: "borderless",
      games: ["paper", "mtgo", "arena"],
      finishes: ["nonfoil", "foil"],
      frame_effects: ["legendary", "inverted"],
      promo_types: ["universesbeyond"],
    }),
    recorded("hoc 84", "2026-08-14", null, {
      border_color: "borderless",
      finishes: ["foil"],
      frame_effects: ["legendary", "inverted"],
      promo_types: ["surgefoil", "universesbeyond"],
    }),
    recorded("ltr 697", "2023-11-03", "339.85", {
      games: ["paper", "mtgo"],
      finishes: ["nonfoil", "foil"],
      frame_effects: ["showcase", "legendary"],
      promo_types: ["boosterfun", "silverfoil", "scroll", "universesbeyond"],
    }),
    recorded("ltr 748", "2023-11-03", "940.92", {
      border_color: "borderless",
      full_art: true,
      games: ["paper", "mtgo"],
      finishes: ["nonfoil", "foil"],
      frame_effects: ["legendary"],
      promo_types: ["boosterfun", "poster", "universesbeyond"],
    }),
    recorded("ltr 246", "2023-06-23", "119.43", {
      games: ["paper", "mtgo", "arena"],
      finishes: ["nonfoil", "foil"],
      frame_effects: ["legendary"],
      promo_types: ["universesbeyond"],
    }),
    recorded("ltr 451", "2023-06-23", "106.92", {
      border_color: "borderless",
      promo: true,
      games: ["paper", "mtgo"],
      finishes: ["nonfoil", "foil"],
      frame_effects: ["legendary", "inverted"],
      promo_types: ["universesbeyond", "boosterfun", "bundle"],
    }),
    recorded("pltr 246s", "2023-06-23", null, {
      promo: true,
      finishes: ["foil"],
      frame_effects: ["legendary"],
      promo_types: ["prerelease", "datestamped", "universesbeyond"],
    }),
  ],
  "Lotus Petal": [
    recorded("sld 7037", "2025-07-14", null, {
      border_color: "borderless",
      finishes: ["foil"],
      frame_effects: ["inverted"],
      promo_types: ["sldbonus", "universesbeyond"],
    }),
    recorded("mb2 226", "2024-08-02", "35.37", {
      frame: "future",
      games: ["paper", "mtgo"],
      finishes: ["nonfoil", "foil"],
    }),
    recorded("p30m 2", "2023-08-03", null, {
      promo: true,
      finishes: ["etched"],
      frame_effects: ["inverted", "etched"],
    }),
    recorded("plst TMP-294", "2019-11-07", "43.27", { frame: "1997" }),
    recorded("mps 15", "2016-09-30", null, {
      games: ["paper", "mtgo"],
      finishes: ["foil"],
    }),
    recorded("tpr 225", "2015-05-06", null, {
      digital: true,
      games: ["mtgo"],
      finishes: ["nonfoil", "foil"],
    }),
    recorded("v09 7", "2009-08-28", null, {
      frame: "2003",
      games: ["paper", "mtgo"],
      finishes: ["foil"],
    }),
    recorded("tmp 294", "1997-10-14", "43.07", {
      frame: "1997",
      games: ["paper", "mtgo"],
    }),
  ],
} satisfies Readonly<Record<string, readonly RecordedPrinting[]>>;
