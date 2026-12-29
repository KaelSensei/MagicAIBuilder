/** The private link of a giver without an account, with the real catalogs (I-56 slice 4). */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it } from "vitest";
import {
  ensureGiftKey,
  giftKey,
} from "@/lib/collection/wanted/gifts/reservations/giver-memory";
import {
  blockBrowserStorage,
  restoreBrowserStorage,
} from "@/test/browser-storage";
import { renderWithProviders } from "@/test/render";
import { KeepLink } from "./KeepLink";

beforeEach(() => {
  localStorage.clear();
});
afterEach(restoreBrowserStorage);

const link = () => screen.getByRole("textbox", { name: "Private link" });

it("is copied, and stays in the browser that made it", async () => {
  const user = userEvent.setup();
  const key = ensureGiftKey();
  renderWithProviders(<KeepLink />);
  expect(screen.getByText("This browser remembers it too.")).toBeVisible();
  await user.click(
    screen.getByRole("button", { name: "Copy the private link" })
  );
  expect(await screen.findByText("Private link copied")).toBeVisible();
  expect(await navigator.clipboard.readText()).toBe(
    `${location.origin}/wishlist/manage#${key}`
  );
});

it("opens the French page for a French giver", () => {
  ensureGiftKey();
  renderWithProviders(<KeepLink />, { locale: "fr" });
  expect(screen.getByRole("textbox", { name: "Lien privé" })).toHaveValue(
    `${location.origin}/fr/wishlist/manage#${giftKey()}`
  );
});

it("says so when the browser will forget it", () => {
  blockBrowserStorage();
  const key = ensureGiftKey();
  renderWithProviders(<KeepLink />);
  expect(
    screen.getByText(/^This browser does not let us remember it/)
  ).toBeVisible();
  expect(link()).toHaveValue(`${location.origin}/wishlist/manage#${key}`);
});
