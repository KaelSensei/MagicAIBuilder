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

  it("leads to the report form with the error's reference code and its record", () => {
    const error = Object.assign(new Error("render failed"), {
      digest: "2338841203",
    });

    renderWithIntl(<LocaleError error={error} reset={vi.fn()} />);

    const href = screen
      .getByRole("link", { name: "Report a problem" })
      .getAttribute("href");
    expect(href).toMatch(
      /^\/report-problem\?page=%2F&error=2338841203&event=[0-9a-f]{32}$/
    );
  });
});
