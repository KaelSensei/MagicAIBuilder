/** The page a player sees when a route fails to render. */
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import LocaleError from "./error";

describe("LocaleError", () => {
  it("marks the failure with the error icon beside its title, not with a warning", () => {
    const { container } = renderWithIntl(
      <LocaleError error={new Error("render failed")} reset={vi.fn()} />
    );

    expect(
      screen.getByRole("heading", { name: "Something went wrong" })
    ).toBeInTheDocument();
    expect(container.querySelector("[data-status]")).toHaveAttribute(
      "data-status",
      "error"
    );
  });
});
