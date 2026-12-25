/**
 * Quick add pressed before its code has arrived (I-71 slice 7). The loading
 * state, the failure with Try again and the warm-up are `OnDemandDialog`'s,
 * pinned in its own tests; this file holds one test, as the code of a part
 * loads once per file.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { renderInBuilder } from "@/components/search/testing/render-in-builder";
import { QuickAddPaletteHost } from "./QuickAddPaletteHost";

it("answers Ctrl+K at once, then opens the palette with the focus inside, and Escape gives it back", async () => {
  const user = userEvent.setup();
  renderInBuilder(
    <QuickAddPaletteHost
      scope={{ legality: "commander", identityClause: "" }}
      onAdd={vi.fn()}
    />
  );
  const button = screen.getByRole("button", { name: "Quick add" });
  button.focus();

  await user.keyboard("{Control>}k{/Control}");
  expect(screen.getByRole("dialog", { name: "Quick add" })).toHaveTextContent(
    "Loading"
  );

  const field = await screen.findByRole("combobox", { name: "Quick add" });
  const palette = screen.getByRole("dialog", { name: "Quick add" });
  expect(palette).toContainElement(field);
  expect(palette.contains(document.activeElement)).toBe(true);

  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(button).toHaveFocus();
});
