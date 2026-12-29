import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/render-with-intl";
import { BuilderColorSearchPicker } from "./BuilderColorSearchPicker";

/** The name a toggle takes from its mana symbol. */
const colourOf = (toggle: HTMLElement): string | null =>
  within(toggle).getByRole("img").getAttribute("alt");

describe("BuilderColorSearchPicker", () => {
  it("names each colour toggle in the reader's locale", () => {
    renderWithIntl(
      <BuilderColorSearchPicker selected={[]} onToggle={vi.fn()} />,
      { locale: "fr" }
    );

    const toggles = screen.getAllByRole("button");
    expect(toggles.map((toggle) => colourOf(toggle))).toEqual([
      "Blanc",
      "Bleu",
      "Noir",
      "Rouge",
      "Vert",
      "Incolore",
    ]);
    expect(screen.getByRole("button", { name: "Incolore" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Colorless" })).toBeNull();
  });

  it("toggles the colour of the pressed button", () => {
    const onToggle = vi.fn();
    renderWithIntl(
      <BuilderColorSearchPicker selected={[]} onToggle={onToggle} />,
      { locale: "fr" }
    );

    fireEvent.click(screen.getByRole("button", { name: "Rouge" }));

    expect(onToggle).toHaveBeenCalledWith("R");
  });

  // I-49 requirement 2.6: opacity, size and a border's colour are not enough.
  it("marks the chosen colours with a check, and no other colour", () => {
    renderWithIntl(
      <BuilderColorSearchPicker selected={["U", "C"]} onToggle={vi.fn()} />,
      { locale: "en" }
    );

    const marked = screen
      .getAllByRole("button")
      .filter((toggle) => toggle.querySelector(".lucide-check") !== null)
      .map((toggle) => colourOf(toggle));
    expect(marked).toEqual(["Blue", "Colorless"]);
  });
});
