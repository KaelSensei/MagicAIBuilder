/**
 * Reserving from a gift page, as a relative without an account does it (I-56 slice 4): the real
 * catalogs, requests and handlers, over reservations in memory.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { signedIn } from "@/app/api/wishlist-reservations/testing/reservation-browser";
import { giftRef } from "@/lib/collection/wanted/gifts/gift-ref";
import type { GiftWish } from "@/lib/collection/wanted/gifts/reservations/gift-reservations";
import {
  aSharedList,
  OWNER,
  TOKEN,
} from "@/lib/collection/wanted/gifts/reservations/testing/reservation-world";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { GiftShopping, ReservationSlot, ShoppingGate } from "./GiftShopping";
import {
  PAGE,
  reservationServer,
  type ReservationScene,
} from "@/test/gift-reservation-server";

const BEN = { accountId: null, keyHash: "hash-of-ben" };
const START = "I’m shopping for this person";
const BUY = "I’m buying this: Sol Ring";

const scene: ReservationScene = {
  world: await aSharedList(),
  session: { kind: "guest" },
  asked: [],
};
beforeEach(async () => {
  scene.world = await aSharedList();
  scene.session = { kind: "guest" };
  scene.asked = [];
  localStorage.clear();
  sessionStorage.clear();
});
const server = setupMsw(...reservationServer(scene));

/** Somebody else, in a browser of their own. */
const benReserves = (wish: GiftWish) =>
  scene.world.reservations.reserve(TOKEN, BEN, wish);

/** The page with the ring, wanted in two copies, and other cards by name. */
async function open(names: readonly string[] = [], locale: TestLocale = "en") {
  const gifts = [{ ref: scene.world.ring, cardName: "Sol Ring", copies: 2 }];
  for (const cardName of names) {
    const id = await scene.world.add(cardName);
    gifts.push({ ref: giftRef(TOKEN, id), cardName, copies: 1 });
  }
  const view = renderWithProviders(
    <GiftShopping token={TOKEN}>
      <ShoppingGate />
      <ul>
        {gifts.map((gift) => (
          <li key={gift.ref} aria-label={gift.cardName}>
            <ReservationSlot gift={gift} />
          </li>
        ))}
      </ul>
    </GiftShopping>,
    { locale }
  );
  return { user: userEvent.setup(), ...view };
}
const card = (name = "Sol Ring") =>
  within(screen.getByRole("listitem", { name }));

/** Opens the page and says that one is shopping. */
async function shop(names?: readonly string[]) {
  const view = await open(names);
  await view.user.click(screen.getByRole("button", { name: START }));
  await screen.findByText("You now see what is already being bought.");
  return view;
}

describe("before saying that one is shopping", () => {
  it("tells nothing and asks nothing, and warns the list's owner in plain words", async () => {
    await benReserves({
      gift: scene.world.ring,
      copies: 2,
    });
    await open();
    expect(
      screen.getByText(/^If this is your own wishlist, stop here/)
    ).toHaveTextContent("Nothing on this page can stop you.");
    expect(card().queryByText(/./)).toBeNull();
    expect(scene.asked).toEqual([]);
  });

  it("is said once for the tab", async () => {
    const { unmount } = await shop();
    unmount();
    await open();
    expect(
      await screen.findByText("You now see what is already being bought.")
    ).toBeVisible();
    // Nobody pressed anything here: the page does not move the reader.
    expect(document.body).toHaveFocus();
    expect(screen.queryByRole("button", { name: START })).toBeNull();
  });
});

describe("somebody shopping without an account", () => {
  it("is led to the news once they said it", async () => {
    await shop();
    expect(
      screen.getByText("You now see what is already being bought.")
    ).toHaveFocus();
  });

  it("reserves a copy, reads until when, and is given their private link once", async () => {
    const { user } = await shop(["Cultivate"]);
    await user.selectOptions(
      card().getByRole("combobox", { name: "How many are you buying?" }),
      "2"
    );
    await user.click(card().getByRole("button", { name: BUY }));

    const status = await card().findByText(
      "You are buying 2 copies. We keep it for you until Jan 28, 2027."
    );
    expect(status).toHaveFocus();
    expect(status.closest("output")).not.toBeNull();
    const link = card().getByRole("textbox", { name: "Private link" });
    const key = localStorage.getItem("mab-gift-key");
    expect(link).toHaveValue(
      `${globalThis.location.origin}/wishlist/manage#${key}`
    );

    await user.click(
      card("Cultivate").getByRole("button", {
        name: "I’m buying this: Cultivate",
      })
    );
    expect(await card("Cultivate").findByText(/^You are buying/)).toHaveFocus();
    expect(
      screen.getAllByRole("textbox", { name: "Private link" })
    ).toHaveLength(1);
  });

  it("marks it bought, takes that back, and keeps another longer", async () => {
    const { user } = await shop();
    await user.click(card().getByRole("button", { name: BUY }));
    scene.world.wait(10);
    await user.click(
      await card().findByRole("button", {
        name: "Keep it 30 more days: Sol Ring",
      })
    );
    expect(await card().findByText(/until Feb 7, 2027\.$/)).toHaveFocus();

    await user.click(
      card().getByRole("button", { name: "I have bought it: Sol Ring" })
    );
    expect(await card().findByText("You have bought 1 copy.")).toHaveFocus();
    await user.click(
      card().getByRole("button", {
        name: "I have not bought it after all: Sol Ring",
      })
    );
    expect(
      await card().findByText("You are no longer buying this.")
    ).toHaveFocus();
    expect(await card().findByRole("button", { name: BUY })).toBeVisible();
  });

  it("sees what others are buying, without a word of who", async () => {
    await benReserves({
      gift: scene.world.ring,
      copies: 1,
    });
    await shop();
    expect(
      card().getByText("1 copy is still free. Somebody is buying the rest.")
    ).toBeVisible();
    expect(card().queryByRole("combobox")).toBeNull();
    expect(card().getByRole("button", { name: BUY })).toBeVisible();
  });

  it("reads that a card is taken, and cannot take it", async () => {
    await benReserves({
      gift: scene.world.ring,
      copies: 2,
    });
    await shop();
    expect(card().getByText("Somebody is already buying this.")).toBeVisible();
    expect(card().queryByRole("button")).toBeNull();
  });

  it("reads that somebody was faster, in full or in part", async () => {
    const { user } = await shop(["Cultivate"]);
    const cultivate = (await scene.world.items.all(OWNER))[0];
    await benReserves({
      gift: giftRef(TOKEN, cultivate.id),
      copies: 1,
    });
    await user.click(card("Cultivate").getByRole("button"));
    expect(
      await card("Cultivate").findByText("Someone just took this.")
    ).toHaveFocus();
    expect(card("Cultivate").queryByRole("button")).toBeNull();

    await benReserves({
      gift: scene.world.ring,
      copies: 1,
    });
    await user.selectOptions(card().getByRole("combobox"), "2");
    await user.click(card().getByRole("button", { name: BUY }));
    expect(
      await card().findByText(
        "Someone just took some of them. 1 copy is still free."
      )
    ).toHaveFocus();
    await user.click(card().getByRole("button", { name: BUY }));
    expect(await card().findByText(/^You are buying 1 copy/)).toBeVisible();
  });

  it("sends one reservation however fast the button is pressed", async () => {
    const { user } = await shop();
    await user.dblClick(card().getByRole("button", { name: BUY }));
    await card().findByText(/^You are buying/);
    expect(scene.asked.filter((what) => what === "reserve")).toHaveLength(1);
  });

  it("reads when the reservations were reset, and where to find their own", async () => {
    await scene.world.link.change(OWNER, { action: "clearReservations" });
    await shop();
    expect(
      screen.getByText(/^Reservations were reset on Dec 29, 2026\./)
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "See what you have reserved" })
    ).toHaveAttribute("href", "/wishlist/manage");
  });

  it.each([
    [{ reason: "limit" }, 409, /^You are already buying 10 cards/],
    [{ reason: "gone" }, 404, "This card has just left the wishlist."],
    [{ reason: "closed" }, 404, /^This link no longer opens the wishlist/],
    [{ reason: "notReady" }, 503, /reservations are not open yet/],
    [{}, 429, /that was a lot of requests/],
    [{}, 500, /^We got no confirmation/],
  ])("reads why nothing was reserved: %j", async (body, status, words) => {
    server.use(http.post(PAGE, () => HttpResponse.json(body, { status })));
    const { user } = await shop();
    await user.click(card().getByRole("button", { name: BUY }));
    expect(await card().findByText(words)).toHaveFocus();
  });
});

describe("what cannot be told", () => {
  it("is not told to the owner, signed in", async () => {
    scene.session = signedIn(OWNER);
    const { user } = await open();
    await user.click(screen.getByRole("button", { name: START }));
    expect(
      await screen.findByText(/^This is your own wishlist\. While you are/)
    ).toHaveFocus();
    expect(card().queryByText(/./)).toBeNull();
  });

  it("is asked again when it could not be read", async () => {
    server.use(
      http.get(PAGE, () => HttpResponse.json({}, { status: 500 }), {
        once: true,
      })
    );
    const { user } = await open();
    await user.click(screen.getByRole("button", { name: START }));
    expect(
      await screen.findByText(/^We could not read what is already/)
    ).toBeVisible();
    expect(card().queryByRole("button")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(card().getByRole("button", { name: BUY })).toBeVisible()
    );
  });

  it("is said in French", async () => {
    const { user } = await open([], "fr");
    await user.click(
      screen.getByRole("button", {
        name: "Je cherche un cadeau pour cette personne",
      })
    );
    await user.click(
      await card().findByRole("button", { name: /^Je l’achète.*Sol Ring$/ })
    );
    expect(
      await card().findByText(/^Vous en achetez 1 exemplaire/)
    ).toHaveFocus();
  });
});
