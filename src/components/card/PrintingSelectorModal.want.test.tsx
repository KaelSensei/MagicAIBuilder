/**
 * Putting a printing on the wanted list from the printing selector (I-56 slice 1, requirement 2.4).
 *
 * Sociable: the real dialog, hook, request and catalogs; MSW answers Scryfall's search and our route.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { PrintingSelectorModal } from "./PrintingSelectorModal";

const CARD = aScryfallCard({
  id: "m10",
  name: "Lightning Bolt",
  lang: "en",
  set: "m10",
  set_name: "Magic 2010",
  collector_number: "146",
});
const PLAYER = { user: { id: "ana" }, expires: "2099-01-01" };

let sent: unknown[];
const server = setupMsw(
  http.get("https://api.scryfall.com/cards/search", () =>
    HttpResponse.json({
      object: "list",
      total_cards: 1,
      has_more: false,
      data: [CARD],
    })
  ),
  http.post("/api/wishlist/items", async ({ request }) => {
    sent.push(await request.json());
    return HttpResponse.json(
      { kind: "added", row: { item: {}, facts: { state: "unknown" } } },
      { status: 201 }
    );
  })
);
beforeEach(() => {
  sent = [];
});

function openSelector({
  isSignedIn = true,
  canWant,
  locale = "en",
}: {
  readonly isSignedIn?: boolean;
  readonly canWant?: boolean;
  readonly locale?: TestLocale;
} = {}) {
  const onSelect = vi.fn();
  const onClose = vi.fn();
  renderWithProviders(
    <PrintingSelectorModal
      card={CARD}
      isForDeck={false}
      canWant={canWant}
      onSelect={onSelect}
      onClose={onClose}
    />,
    { locale, session: isSignedIn ? PLAYER : null }
  );
  return { onSelect, onClose };
}
const WANT = "I want it: Magic 2010, no. 146";

describe("wanting a printing from the selector", () => {
  it("asks for this exact printing by keyboard, and neither chooses nor closes", async () => {
    const { onSelect, onClose } = openSelector();
    const button = await screen.findByRole("button", { name: WANT });
    button.focus();
    await userEvent.keyboard("{Enter}");

    expect(
      await screen.findByText(
        /^Magic 2010, no\. 146 is on your wanted list: this exact printing/
      )
    ).toBeVisible();
    expect(sent).toEqual([{ scryfallId: "m10", strictness: "exact" }]);
    expect(button).toHaveFocus();
    expect(onSelect).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says when the list held it already", async () => {
    server.use(
      http.post("/api/wishlist/items", () =>
        HttpResponse.json({ kind: "listed", item: {} })
      )
    );
    openSelector();
    await userEvent.click(await screen.findByRole("button", { name: WANT }));

    expect(
      await screen.findByText(
        "Magic 2010, no. 146 was already on your wanted list."
      )
    ).toBeVisible();
  });

  it.each([
    [404, { reason: "gone" }, /^Scryfall has no paper copy/],
    [503, { reason: "notReady" }, /^Wanted lists are not open yet/],
    [401, {}, /^You are no longer signed in here/],
    [429, {}, /^That was a lot of changes/],
    [424, { reason: "unknown" }, /^Your wanted list did not change/],
  ])("says why at %i, and takes another press", async (status, body, words) => {
    server.use(
      http.post(
        "/api/wishlist/items",
        () => HttpResponse.json(body, { status }),
        { once: true }
      )
    );
    openSelector();
    const button = await screen.findByRole("button", { name: WANT });
    await userEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(words);

    await userEvent.click(button);
    await waitFor(() => expect(sent).toHaveLength(1));
  });

  it.each([
    ["a guest", { isSignedIn: false }],
    ["the wanted list itself", { canWant: false }],
  ])("offers nothing to %s", async (_, options) => {
    openSelector(options);

    await screen.findByRole("button", {
      name: "Lightning Bolt — Magic 2010, no. 146",
    });
    expect(screen.queryByRole("button", { name: WANT })).toBeNull();
  });

  it("speaks French", async () => {
    openSelector({ locale: "fr" });
    await userEvent.click(
      await screen.findByRole("button", {
        name: /^Je la veux\s: Magic 2010, n° 146$/,
      })
    );

    expect(
      await screen.findByText(
        /est dans vos cartes recherchées\s: cette édition/
      )
    ).toBeVisible();
  });
});
