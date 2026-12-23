/**
 * The result form on a phone (I-07, "Mobile controls"), driven through the real playtest: folded
 * under one button until the player asks for it, never forgetting what was typed, and never
 * hiding a save that failed. jsdom applies no stylesheet, so "folded" is read from the button's
 * state and from the class that hides the form below `lg`; `e2e/phone/playtest.authed.spec.ts`
 * checks it on a real screen.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePlaytestStore } from "@/lib/playtest/store";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { PlaytestModal } from "./PlaytestModal";

const HIDDEN_ON_A_PHONE = "max-lg:hidden";

const deck = aDeck({
  format: "modern",
  cards: Array.from({ length: 20 }, (_, index) =>
    aDeckCard({ id: `f${index}`, scryfallId: `f${index}`, name: "Forest" })
  ),
});

/** Opens the playtest on a dealt hand. */
async function renderGame() {
  const onClose = vi.fn();
  usePlaytestStore.getState().startPlaytest(deck);
  renderWithProviders(<PlaytestModal deck={deck} onClose={onClose} />);
  await waitFor(() => expect(screen.getByRole("dialog")).toBeVisible());
  return { user: userEvent.setup(), onClose };
}

const toggle = (): HTMLElement =>
  screen.getByRole("button", { name: "Record the result" });

const form = (): HTMLElement => screen.getByTestId("playtest-result-bar");

const note = (): HTMLElement =>
  screen.getByRole("textbox", { name: "Playtest note" });

function forgetGame(): void {
  usePlaytestStore.getState().stopPlaytest();
}

beforeEach(forgetGame);
afterEach(() => {
  forgetGame();
  vi.restoreAllMocks();
});

describe("the result form on a phone", () => {
  it("stays folded until the player asks for it", async () => {
    const { user } = await renderGame();
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).toHaveAttribute("aria-controls", form().id);
    expect(form()).toHaveClass(HIDDEN_ON_A_PHONE);

    await user.click(toggle());

    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(form()).not.toHaveClass(HIDDEN_ON_A_PHONE);
  });

  it("keeps what was typed when it is folded and opened again", async () => {
    const { user } = await renderGame();
    await user.click(toggle());
    await user.type(note(), "Short on blue mana");

    await user.click(toggle());
    expect(form()).toHaveClass(HIDDEN_ON_A_PHONE);
    await user.click(toggle());

    expect(note()).toHaveValue("Short on blue mana");
  });

  it("shows a save that failed even while it is folded", async () => {
    let refuse = (): void => undefined;
    vi.spyOn(globalThis, "fetch").mockImplementation((input) =>
      String(input).endsWith("/playtest-sessions")
        ? new Promise((resolve) => {
            refuse = () => resolve(new Response("", { status: 500 }));
          })
        : Promise.resolve(Response.json({}))
    );
    const { user, onClose } = await renderGame();
    await user.click(toggle());
    await user.click(screen.getByRole("button", { name: "Win" }));
    await user.click(toggle());

    refuse();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not save");
    expect(form()).not.toContainElement(alert);
    expect(form()).toHaveClass(HIDDEN_ON_A_PHONE);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("leaves the screen, button included, while permanents are being selected", async () => {
    const { user } = await renderGame();
    const cardId = usePlaytestStore.getState().engine?.hand[0]?.id ?? "";
    usePlaytestStore.getState().moveToZone(cardId, "hand", "battlefield");
    await user.click(toggle());

    await user.click(
      await screen.findByRole("button", { name: "Select several" })
    );
    expect(form()).toHaveClass(HIDDEN_ON_A_PHONE);
    expect(toggle()).toHaveClass("hidden");

    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(form()).not.toHaveClass(HIDDEN_ON_A_PHONE);
    expect(toggle()).not.toHaveClass("hidden");
  });

  it("is what Escape leaves first, not the game", async () => {
    const { user, onClose } = await renderGame();
    await user.click(toggle());

    await user.keyboard("{Escape}");
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(onClose).not.toHaveBeenCalled();

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });
});
