/**
 * The Category button of the selection bar: what it offers, and how its choices
 * open and close.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { BulkCategoryButton } from "./BulkCategoryButton";

const onChoose = vi.fn();
const trigger = () => screen.getByRole("button", { name: "Category" });
const choices = () => screen.queryByRole("group", { name: "Category" });

/** The open choices of the button, which stands between two others. */
async function openChoices(): Promise<HTMLElement> {
  await userEvent.click(trigger());
  return screen.getByRole("group", { name: "Category" });
}

beforeEach(() => {
  onChoose.mockClear();
  renderWithProviders(
    <>
      <button type="button">Before</button>
      <BulkCategoryButton disabled={false} onChoose={onChoose} />
      <button type="button">After</button>
    </>
  );
});

describe("the choices of the Category button", () => {
  it("are the categories a card can be filed under, and close once one is chosen", async () => {
    const open = await openChoices();
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    expect(
      within(open)
        .getAllByRole("button")
        .map((choice) => choice.textContent)
    ).toEqual([
      "Creatures",
      "Instants",
      "Sorceries",
      "Artifacts",
      "Enchantments",
      "Planeswalkers",
      "Lands",
      "Ramp",
      "Card Draw",
      "Removal",
      "Board Wipes",
      "Win Conditions",
      "Protection",
      "Other",
    ]);

    await userEvent.click(within(open).getByRole("button", { name: "Ramp" }));

    expect(onChoose).toHaveBeenCalledExactlyOnceWith("ramp");
    expect(choices()).not.toBeInTheDocument();
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("close with Escape, which gives the button the focus back", async () => {
    await openChoices();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Creatures" })).toHaveFocus();

    await userEvent.keyboard("{Escape}");

    expect(choices()).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();
  });

  it("close at a second press of the button", async () => {
    await openChoices();

    await userEvent.click(trigger());

    expect(choices()).not.toBeInTheDocument();
  });

  it("close when the player presses or tabs elsewhere, and leave the focus there", async () => {
    await openChoices();
    await userEvent.click(screen.getByRole("button", { name: "After" }));
    expect(choices()).not.toBeInTheDocument();

    await openChoices();
    await userEvent.tab({ shift: true });
    expect(choices()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Before" })).toHaveFocus();
  });

  it("have a 24 px target each, and 44 px on a coarse pointer", async () => {
    const open = await openChoices();

    for (const target of [
      trigger(),
      within(open).getByRole("button", { name: "Other" }),
    ]) {
      expect(target).toHaveClass("min-h-6", "[@media(pointer:coarse)]:min-h-11");
    }
  });
});
