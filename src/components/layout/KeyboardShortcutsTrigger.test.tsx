/**
 * The button that opens the shortcut list, in the builder's narrow toolbar.
 */
import { screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import { KeyboardShortcutsTrigger } from "./KeyboardShortcutsTrigger";

// A phone hides the label; the name then came from a hover title (I-64 4.5).
it("keeps its visible label as its name where the label is hidden", () => {
  renderWithIntl(
    <>
      <style>{".narrow { display: none; }"}</style>
      <KeyboardShortcutsTrigger labelClassName="narrow" />
    </>
  );

  expect(screen.getByText("Shortcuts")).not.toBeVisible();
  expect(screen.getByRole("button")).toHaveAccessibleName("Shortcuts");
});
