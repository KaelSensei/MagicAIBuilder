/**
 * Pinning a printing from the printing selector (I-57 slice 11, requirement 5.2).
 *
 * Sociable: the real dialog, hooks, catalogs and rule client. MSW answers Scryfall's search, our
 * rule route and the pin route, which keep one pin between them as the server does.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCollectionStore } from "@/lib/collection/store";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { PrintingSource } from "@/lib/printing/printing-source";
import type { RuledPrintingsAnswer } from "@/lib/printing/ruled-printing";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { PrintingSelectorModal } from "./PrintingSelectorModal";

const NAME = "Lightning Bolt";
const printing = (id: string, set_name: string, collector_number: string) =>
  aScryfallCard({
    id,
    name: NAME,
    lang: "en",
    set: id,
    set_name,
    collector_number,
  });
const NEW = printing("m10", "Magic 2010", "146");
const OLD = printing("lea", "Limited Edition Alpha", "161");

const columns = (scryfallId: string, printingSource: PrintingSource) => ({
  scryfallId,
  imageUri: "",
  artCropUri: "",
  price: null,
  priceEur: null,
  printingSource,
});

let pinned: string | null;
let isPinLost: boolean;
let ruled: string | null;
let writes: string[];
const server = setupMsw(
  http.get("https://api.scryfall.com/cards/search", () =>
    HttpResponse.json({
      object: "list",
      total_cards: 2,
      has_more: false,
      data: [NEW, OLD],
    })
  ),
  http.post("/api/printings/resolve", () => {
    const picked = pinned
      ? columns(pinned, "pin")
      : ruled && columns(ruled, "rule");
    const answer: RuledPrintingsAnswer = {
      hasRule: ruled !== null,
      ...((pinned || isPinLost) && { pins: { lost: isPinLost ? [NAME] : [] } }),
      printings: picked ? [{ name: NAME, columns: picked }] : [],
    };
    return HttpResponse.json(answer);
  }),
  http.put("/api/user/printing-pins/:id", ({ params }) => {
    pinned = String(params.id);
    isPinLost = false;
    writes.push(`pin ${pinned}`);
    return HttpResponse.json({ columns: columns(pinned, "pin") });
  }),
  http.delete("/api/user/printing-pins/:id", ({ params }) => {
    pinned = null;
    writes.push(`unpin ${String(params.id)}`);
    return new HttpResponse(null, { status: 204 });
  })
);

beforeEach(() => {
  // The rule client remembers when it last asked: a fresh one for each test.
  vi.resetModules();
  pinned = null;
  isPinLost = false;
  ruled = null;
  writes = [];
  useDeckStore.setState({ activeDeckId: "deck-1" });
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
});

function openSelector({
  locale = "en",
  isForDeck,
}: { readonly locale?: TestLocale; readonly isForDeck?: boolean } = {}) {
  const onSelect = vi.fn();
  const onClose = vi.fn();
  renderWithProviders(
    <PrintingSelectorModal
      card={NEW}
      isForDeck={isForDeck}
      onSelect={onSelect}
      onClose={onClose}
    />,
    { locale }
  );
  return { onSelect, onClose };
}
const button = (name: string) => screen.findByRole("button", { name });
const says = (words: string | RegExp) =>
  waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(words));

describe("a player who saved no rule", () => {
  it("pins a printing by keyboard: it is marked, and neither chosen nor closed", async () => {
    const { onSelect, onClose } = openSelector();
    (await button("Pin Limited Edition Alpha, no. 161")).focus();
    await userEvent.keyboard("{Enter}");

    await says(
      "You pinned Limited Edition Alpha, no. 161: you get it each time you add this card to a deck."
    );
    expect(await button("Unpin Limited Edition Alpha, no. 161")).toHaveFocus();
    expect(
      await button(`${NAME} — Limited Edition Alpha, no. 161`)
    ).toHaveAccessibleDescription(/^Pinned /);
    expect(screen.getAllByText("Pinned")).toHaveLength(1);
    expect(writes).toEqual(["pin lea"]);
    expect(onSelect).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("reads what each control does, in French", async () => {
    openSelector({ locale: "fr" });
    await userEvent.click(
      await button("Épingler Limited Edition Alpha, n° 161")
    );

    await says(/^Vous avez épinglé Limited Edition Alpha, n° 161 : /);
    expect(screen.getByText("Épinglée")).toBeVisible();
    expect(
      screen.getByText(
        /Appuyez sur une image pour utiliser cette édition ici\./
      )
    ).toBeVisible();
  });

  it("has one pin for a card: another press moves it", async () => {
    pinned = OLD.id;
    openSelector();
    await says(/^You pinned Limited Edition Alpha/);

    await userEvent.click(await button("Pin Magic 2010, no. 146"));

    await says(/^You pinned Magic 2010, no\. 146/);
    expect(screen.getAllByText("Pinned")).toHaveLength(1);
  });
});

describe("removing a pin", () => {
  it("says that decks do not change, then marks the rule's pick again", async () => {
    ruled = NEW.id;
    pinned = OLD.id;
    openSelector();
    await userEvent.click(await button("Unpin Limited Edition Alpha, no. 161"));

    await says(
      /^Limited Edition Alpha, no\. 161 is no longer pinned\. The cards already in your decks do not change\./
    );
    expect(screen.queryByText("Pinned")).not.toBeInTheDocument();
    expect(await button("Pin Limited Edition Alpha, no. 161")).toHaveFocus();
    // The next request leaves three seconds after the last one.
    await waitFor(
      () => expect(screen.getByText("Your rule’s pick")).toBeVisible(),
      { timeout: 4_500 }
    );
    expect(writes).toEqual(["unpin lea"]);
  }, 10_000);
});

describe("a pin that cannot be used or saved", () => {
  it("is explained when the printing no longer exists, beside what the rule gives", async () => {
    isPinLost = true;
    ruled = NEW.id;
    openSelector();

    await says(
      /^The printing you pinned is no longer available on paper, so it is not used\..* Your printing rule picks Magic 2010, no\. 146\.$/
    );
    expect(screen.queryByText("Pinned")).not.toBeInTheDocument();
  });

  it.each([
    [409, /^You have reached the maximum number of pinned printings/],
    [404, /^Scryfall has no paper copy of this printing/],
    [429, /^That was a lot of changes/],
    [401, /^You are no longer signed in here/],
    [500, /^Your pin did not change/],
  ])("changes nothing on a %i, and says why", async (status, words) => {
    server.use(
      http.put("/api/user/printing-pins/:id", () =>
        HttpResponse.json({}, { status })
      )
    );
    openSelector();
    await userEvent.click(await button("Pin Magic 2010, no. 146"));

    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(screen.queryByText("Pinned")).not.toBeInTheDocument();
    expect(await button("Pin Magic 2010, no. 146")).toBeEnabled();
  });
});

describe("no way to pin", () => {
  const cannotPin = async () => {
    await button(`${NAME} — Magic 2010, no. 146`);
    expect(screen.queryByRole("button", { name: /^Pin / })).toBeNull();
    expect(screen.queryByText(/“Pin”/)).not.toBeInTheDocument();
  };

  it("for a guest, who has no account to keep a pin", async () => {
    useDeckStore.setState({ activeDeckId: GUEST_DECK_ID });
    openSelector();
    await cannotPin();
  });

  it("where the printing does not enter a deck, as in the collection", async () => {
    openSelector({ isForDeck: false });
    await cannotPin();
  });
});
