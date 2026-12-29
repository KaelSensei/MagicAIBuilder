/**
 * The owner's gift link, from the button of the wanted list (I-56 slice 3).
 *
 * Sociable: the real button, dialog, requests and catalogs. MSW answers the route with the real
 * handlers on settings in memory. The scenarios are numbered in the spec, under "Scenarios
 * (slice 3)".
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { giftSettingsHandlers } from "@/app/api/wishlist/settings/gift-settings-handlers";
import { makeGiftLink } from "@/lib/collection/wanted/gifts/gift-link";
import type { GiftSettingsStore } from "@/lib/collection/wanted/gifts/gift-settings-store";
import { inMemoryGiftSettingsStore } from "@/lib/collection/wanted/gifts/testing/in-memory-gift-settings-store";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { GiftLinkButton } from "./GiftLinkButton";

const SETTINGS = "*/api/wishlist/settings";
let store: GiftSettingsStore;
let minted: number;
/** The writes the server was sent. */
let writes: unknown[];

const handlers = () =>
  giftSettingsHandlers({
    requireAuth: async () => ({
      session: {
        user: {
          id: "ana",
          createdAt: new Date("2026-12-25T09:00:00.000Z"),
          onboardingDone: true,
        },
      },
    }),
    giftLink: makeGiftLink({
      settings: store,
      newToken: () => `token-${(minted += 1)}`,
      now: () => new Date("2026-12-29T10:00:00.000Z"),
    }),
    spend: async () => ({ allowed: true }),
  });
const server = setupMsw(
  http.get(SETTINGS, ({ request }) => handlers().GET(request)),
  http.put(SETTINGS, async ({ request }) => {
    writes.push(await request.clone().json());
    return handlers().PUT(request);
  })
);
beforeEach(() => {
  store = inMemoryGiftSettingsStore();
  minted = 0;
  writes = [];
});

async function open(locale: TestLocale = "en") {
  const user = userEvent.setup();
  renderWithProviders(<GiftLinkButton />, { locale });
  await user.click(
    screen.getByRole("button", {
      name: locale === "fr" ? "Partager pour des cadeaux" : "Share for gifts",
    })
  );
  // The page behind is hidden from these queries, and the first opening swaps one dialog for another.
  const dialog = screen;
  return {
    dialog,
    user,
    press: async (name: string) =>
      user.click(await dialog.findByRole("button", { name })),
  };
}
type Dialog = Awaited<ReturnType<typeof open>>["dialog"];
const address = async (dialog: Dialog) => {
  const field = await dialog.findByRole<HTMLInputElement>("textbox", {
    name: "Gift link",
  });
  return new URL(field.value).pathname;
};
const saysThat = (dialog: Dialog, sentence: string) =>
  waitFor(() => expect(dialog.getByRole("status")).toHaveTextContent(sentence));

describe("the owner's gift link", () => {
  it("says what a link would show before it is turned on, then gives it to copy (1)", async () => {
    const { dialog, press, user } = await open();
    const copied = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue();
    expect(await dialog.findByText(/^Your list is private\./)).toBeVisible();
    expect(dialog.getByText(/It does not show your name/)).toBeVisible();
    expect(dialog.queryByRole("textbox")).toBeNull();

    await press("Turn on the link");

    expect(await address(dialog)).toBe("/wishlist/token-1");
    await saysThat(dialog, "Done. You can copy the link now.");
    expect(
      dialog.getByRole("heading", { name: "Your gift link is on" })
    ).toHaveFocus();
    expect(
      dialog.getByText(
        /^Anyone who has it can see every card on your list, except/
      )
    ).toBeVisible();
    expect(dialog.getByRole("link", { name: "See the page" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/wishlist\/token-1$/)
    );

    await user.click(dialog.getByRole("button", { name: "Copy the link" }));
    await saysThat(dialog, "Link copied");
    expect(copied).toHaveBeenCalledWith(
      expect.stringMatching(/\/wishlist\/token-1$/)
    );
  });

  it("says so when the browser refuses the copy (1)", async () => {
    await store.open("ana", "kept");
    const { dialog, press } = await open();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
      new Error("denied")
    );
    await press("Copy the link");
    expect(await dialog.findByRole("alert")).toBeVisible();
  });

  it("replaces the link after saying that the old one stops working (2)", async () => {
    await store.open("ana", "old");
    const { dialog, press } = await open();

    await press("Replace the link");
    expect(
      dialog.getByRole("heading", { name: "Replace the gift link?" })
    ).toHaveFocus();
    expect(
      dialog.getByText(/^The old link stops working at once/)
    ).toBeVisible();
    await press("Cancel");
    expect(await address(dialog)).toBe("/wishlist/old");
    expect(writes).toEqual([]);

    await press("Replace the link");
    await press("Replace the link");
    await saysThat(dialog, "You have a new gift link.");
    expect(await address(dialog)).toBe("/wishlist/token-1");
    expect(writes).toEqual([{ action: "replace", token: "old" }]);
  });

  it("turns the link off after saying what that does (2)", async () => {
    await store.open("ana", "old");
    const { dialog, press } = await open();

    await press("Turn off the link");
    expect(dialog.getByText(/^The link stops working at once/)).toBeVisible();
    await press("Turn off the link");

    await saysThat(dialog, "The link no longer works. Your list is private.");
    expect(
      dialog.getByRole("heading", { name: "Your gift link is off" })
    ).toHaveFocus();
    expect((await store.find("ana")).token).toBeNull();
  });

  it("keeps whether the page shows prices (5)", async () => {
    await store.open("ana", "kept");
    const { dialog, user } = await open();
    const prices = await dialog.findByRole("checkbox", {
      name: "Show price estimates",
    });
    expect(prices).toBeChecked();
    await user.click(prices);
    await saysThat(dialog, "The page no longer shows prices.");
    expect(prices).not.toBeChecked();
    expect(await store.find("ana")).toEqual({
      token: "kept",
      showPrices: false,
    });
  });

  it("sends one change at a time", async () => {
    let answer = () => {};
    const waits = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.put(SETTINGS, async ({ request }) => {
        writes.push(await request.clone().json());
        await waits;
        return handlers().PUT(request);
      })
    );
    const { dialog, press } = await open();
    await press("Turn on the link");
    await press("Turn on the link");
    answer();
    expect(await address(dialog)).toBe("/wishlist/token-1");
    expect(writes).toEqual([{ action: "open" }]);
  });

  it("says that it is not open yet before the table exists (8)", async () => {
    server.use(
      http.get(SETTINGS, () =>
        HttpResponse.json({ reason: "notReady" }, { status: 503 })
      )
    );
    const { dialog } = await open();
    expect(
      await dialog.findByText(/^Gift links are not open yet\./)
    ).toBeVisible();
    expect(dialog.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("reads again when the player asks, after a failure", async () => {
    server.use(
      http.get(SETTINGS, () => new HttpResponse(null, { status: 500 }), {
        once: true,
      })
    );
    const { dialog, press } = await open();
    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "Your gift link could not be read."
    );
    await press("Try again");
    expect(
      await dialog.findByRole("heading", { name: "Your gift link is off" })
    ).toBeVisible();
  });

  it.each([
    [401, "Nothing was changed: you are no longer signed in here."],
    [429, "Nothing was changed: that was a lot of requests."],
    [500, "We got no confirmation."],
  ])("says why a change was not made, for a %i", async (status, sentence) => {
    server.use(http.put(SETTINGS, () => new HttpResponse(null, { status })));
    const { dialog, press } = await open();
    await press("Turn on the link");
    expect(await dialog.findByRole("alert")).toHaveTextContent(sentence);
    expect(
      dialog.getByRole("button", { name: "Turn on the link" })
    ).toBeVisible();
  });

  it("speaks French", async () => {
    const { dialog } = await open("fr");
    expect(
      await dialog.findByRole("button", { name: "Activer le lien" })
    ).toBeVisible();
  });

  it("clears the reservations after saying what it does, and never whether there were any (slice 4)", async () => {
    await store.open("ana", "token-9");
    const { dialog, press } = await open();
    expect(
      await dialog.findByText(/^People who have the link can reserve a card/)
    ).toHaveTextContent("we never tell you what is reserved");

    await press("Clear the reservations");
    const step = dialog.getByRole("heading", {
      name: "Clear the reservations?",
    });
    expect(step).toHaveFocus();
    expect(
      dialog.getByText(/We do not tell you whether there was anything/)
    ).toBeVisible();
    expect(writes).toEqual([]);

    await press("Clear the reservations");
    expect(
      await dialog.findByText(
        "Done. If there were reservations, they are cleared."
      )
    ).toBeVisible();
    expect(writes).toEqual([{ action: "clearReservations" }]);
    expect(await address(dialog)).toBe("/wishlist/token-9");
  });

  it("says that what is reserved outlives the link, as if anything were (slice 4)", async () => {
    await store.open("ana", "token-9");
    const { dialog, press } = await open();
    await press("Turn off the link");
    expect(
      dialog.getByText(/What people have reserved, if anything/)
    ).toBeVisible();
    await press("Cancel");
    await press("Replace the link");
    expect(
      dialog.getByText(/What people have reserved, if anything/)
    ).toBeVisible();
  });
});
