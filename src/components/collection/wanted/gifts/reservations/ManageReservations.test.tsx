/**
 * A giver's own reservations, found by their private link, their browser or their account (I-56 slice
 * 4): the real catalogs, requests and handlers, over reservations in memory.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { signedIn } from "@/app/api/wishlist-reservations/testing/reservation-browser";
import { newGiftKey } from "@/lib/collection/wanted/gifts/reservations/gift-key";
import { hashOfSecret } from "@/lib/collection/wanted/gifts/reservations/reservation-hash";
import {
  aSharedList,
  OWNER,
  TOKEN,
} from "@/lib/collection/wanted/gifts/reservations/testing/reservation-world";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { ManageReservations } from "./ManageReservations";
import {
  OWN,
  reservationServer,
  type ReservationScene,
} from "@/test/gift-reservation-server";

const scene: ReservationScene = {
  world: await aSharedList(),
  session: { kind: "guest" },
  asked: [],
};
let key: string;
beforeEach(async () => {
  scene.world = await aSharedList();
  scene.session = { kind: "guest" };
  key = newGiftKey();
  localStorage.clear();
  location.hash = "";
});
const server = setupMsw(...reservationServer(scene));

const reserveRing = (accountId: string | null = null) =>
  scene.world.reservations.reserve(
    TOKEN,
    { accountId, keyHash: accountId === null ? hashOfSecret(key) : null },
    { gift: scene.world.ring, copies: 1 }
  );
function open(locale: TestLocale = "en") {
  renderWithProviders(<ManageReservations />, { locale });
  return userEvent.setup();
}
const ring = async () =>
  within(await screen.findByRole("listitem", { name: "Sol Ring" }));

describe("a giver's own reservations", () => {
  it("open with the private link, which the browser then remembers", async () => {
    await reserveRing();
    location.hash = key;
    open();
    const card = await ring();
    expect(card.getByText(/^You are buying 1 copy/)).toBeVisible();
    expect(card.getByText("Reserved on Dec 29, 2026")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Open this wishlist" })
    ).toHaveAttribute("href", `/wishlist/${TOKEN}`);
    expect(localStorage.getItem("mab-gift-key")).toBe(key);
  });

  it("open with what the browser remembers, or with the account", async () => {
    await reserveRing();
    localStorage.setItem("mab-gift-key", key);
    open();
    expect(await ring()).toBeDefined();
  });

  it("open for a signed-in giver on any browser", async () => {
    await reserveRing("cleo");
    scene.session = signedIn("cleo");
    open();
    expect(await ring()).toBeDefined();
  });

  it("say when there are none", async () => {
    open();
    expect(
      await screen.findByText(/^Nothing is reserved here\./)
    ).toBeVisible();
  });

  it("are marked bought and given up here, the news read out", async () => {
    await reserveRing();
    location.hash = key;
    const user = open();
    const card = await ring();
    await user.click(
      card.getByRole("button", { name: "I have bought it: Sol Ring" })
    );
    expect(await card.findByText("You have bought 1 copy.")).toHaveFocus();
    await user.click(
      card.getByRole("button", {
        name: "I have not bought it after all: Sol Ring",
      })
    );
    expect(
      await card.findByText("You are no longer buying this.")
    ).toHaveFocus();
    expect(card.queryByRole("button")).toBeNull();
  });

  it("say that the wishlist has a new address, without giving it", async () => {
    await reserveRing();
    await scene.world.link.change(OWNER, { action: "replace", token: TOKEN });
    location.hash = key;
    open();
    expect(
      await screen.findByText(/^This wishlist has a new address\./)
    ).toBeVisible();
    expect((await ring()).getByText(/^You are buying/)).toBeVisible();
    expect(document.body.innerHTML).not.toContain("gift-token");
  });

  it("say that the wishlist is closed, and still let the giver give up", async () => {
    await reserveRing();
    await scene.world.link.change(OWNER, { action: "close" });
    location.hash = key;
    const user = open();
    expect(
      await screen.findByText(/^This wishlist is closed at the moment\./)
    ).toBeVisible();
    await user.click(
      (await ring()).getByRole("button", { name: /^I’m not buying it/ })
    );
    expect(await screen.findByText(/^You are no longer/)).toBeVisible();
  });

  it("say why one no longer counts: cleared, gone from the list, or too old", async () => {
    await reserveRing();
    location.hash = key;
    scene.world.wait(30);
    await scene.world.link.change(OWNER, { action: "clearReservations" });
    const user = open();
    const card = await ring();
    expect(
      card.getByText(/^Reservations were reset on Jan 28, 2027\./)
    ).toBeVisible();
    await user.click(
      card.getByRole("button", { name: /^Remove it from here/ })
    );
    expect(
      await card.findByText("You are no longer buying this.")
    ).toBeVisible();
  });

  it("say that a change came too late", async () => {
    await reserveRing();
    location.hash = key;
    const user = open();
    const card = await ring();
    scene.world.wait(30);
    await user.click(card.getByRole("button", { name: /^Keep it/ }));
    expect(
      await card.findByText("Too late: we no longer keep this one for you.")
    ).toHaveFocus();
  });

  it("are asked again when they could not be read", async () => {
    await reserveRing();
    location.hash = key;
    server.use(
      http.get(OWN, () => HttpResponse.json({}, { status: 500 }), {
        once: true,
      })
    );
    const user = open();
    expect(
      await screen.findByText(/^We could not read what you have reserved/)
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await ring()).toBeDefined();
  });

  it("are said in French", async () => {
    await reserveRing();
    location.hash = key;
    open("fr");
    const card = await ring();
    expect(card.getByText("Réservée le 29 déc. 2026")).toBeVisible();
    expect(card.getByText(/^Vous en achetez 1 exemplaire/)).toBeVisible();
  });
});
