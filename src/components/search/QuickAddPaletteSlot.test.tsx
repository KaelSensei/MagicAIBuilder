/**
 * Quick add pressed before its code has arrived (I-71 slice 7). The loading
 * state, the failure with Try again and the warm-up are `OnDemandDialog`'s,
 * pinned in its own tests; this file holds one test, as the code of a part
 * loads once per file.
 */
import { screen, waitForElementToBeRemoved } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { renderInBuilder } from "@/components/search/testing/render-in-builder";
import { holdCode } from "@/lib/async/testing/held-code";
import { QuickAddPaletteHost } from "./QuickAddPaletteHost";
import { quickAddPaletteCode } from "./QuickAddPaletteSlot";

it("keeps what is typed right after Ctrl+K while its code arrives, goes on from it, and Escape gives focus back", async () => {
  const releaseCode = holdCode(quickAddPaletteCode);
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
  await user.keyboard("s");
  expect(screen.getByRole("combobox", { name: "Quick add" })).toHaveValue("s");
  releaseCode();

  await waitForElementToBeRemoved(() => screen.queryByText("Loading…"));
  await user.keyboard("o");
  const field = screen.getByRole("combobox", { name: "Quick add" });
  expect(field).toHaveValue("so");
  expect(field).toHaveFocus();

  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(button).toHaveFocus();
});
