/** The page shown when the whole layout fails: it still leads to the report form. */
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GlobalError from "./global-error";

afterEach(() => {
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

describe("GlobalError", () => {
  it("leads to the form in the language of the address, with the error's codes and no raw address", () => {
    // jsdom refuses the page's own <html> inside the test's container.
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    window.history.replaceState(null, "", "/fr/share/a1b2c3");

    render(
      <GlobalError
        error={Object.assign(new Error("boom"), { digest: "2338841203" })}
        reset={vi.fn()}
      />
    );

    const link = screen.getByRole("link", { name: "Report a problem" });
    const address = new URL(link.getAttribute("href") ?? "", "http://site");
    expect(address.pathname).toBe("/fr/report-problem");
    expect(address.searchParams.get("page")).toBe("/share/[token]");
    expect(address.searchParams.get("error")).toBe("2338841203");
    expect(address.searchParams.get("event")).toMatch(/^[0-9a-f]{32}$/);
  });
});
