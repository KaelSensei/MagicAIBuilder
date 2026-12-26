import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import { PublicDeckPrimer } from "./PublicDeckPrimer";

describe("PublicDeckPrimer", () => {
  it("preserves nested opening brackets, invalid markup and consecutive links", () => {
    render(
      <PublicDeckPrimer
        description={
          "Before [[nested](https://example.com/a)[next](/decks) after [broken](bad url)."
        }
      />
    );
    expect(screen.getByRole("link", { name: "[nested" })).toHaveAttribute(
      "href",
      "https://example.com/a"
    );
    expect(screen.getByRole("link", { name: "next" })).toHaveAttribute(
      "href",
      "/decks"
    );
    expect(screen.getByText(/after \[broken\]\(bad url\)/)).toBeVisible();
  });

  it("renders primer headings, lists and paragraphs as readable sections", () => {
    render(
      <PublicDeckPrimer
        description={
          "## Game plan\n\nBuild resources.\n\n- Protect the commander\n- Hold interaction"
        }
      />
    );

    expect(
      screen.getByRole("heading", { name: "Game plan", level: 2 })
    ).toBeVisible();
    expect(screen.getByText("Build resources.")).toBeVisible();
    expect(screen.getByRole("list")).toBeVisible();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  // On a phone, one web address in a line of its own made the whole public deck
  // page wider than the window. The page itself is measured in
  // e2e/phone/public-deck.authed.spec.ts.
  it("lets a long web address wrap wherever the author wrote it", () => {
    const address = `https://example.com/${"decklist-".repeat(12)}`;
    render(
      <PublicDeckPrimer
        description={[
          `## ${address}a`,
          `### ${address}b`,
          `${address}c`,
          `- ${address}d`,
        ].join("\n\n")}
      />
    );

    for (const block of [
      ...screen.getAllByRole("heading"),
      screen.getByRole("list"),
      screen.getByText(`${address}c`).closest("p"),
      ...within(screen.getByRole("navigation")).getAllByRole("link"),
    ]) {
      expect(block).toHaveClass("wrap-anywhere");
    }
  });

  it("opens external links safely without changing the public deck page", () => {
    render(
      <PublicDeckPrimer
        description={"Read the [combo guide](https://example.com/guide)."}
      />
    );

    expect(screen.getByRole("link", { name: "combo guide" })).toHaveAttribute(
      "target",
      "_blank"
    );
    expect(screen.getByRole("link", { name: "combo guide" })).toHaveAttribute(
      "rel",
      "noopener noreferrer nofollow ugc"
    );
  });

  it("does not interpret raw HTML or expose unsafe link destinations", () => {
    render(
      <PublicDeckPrimer
        description={
          '<script>alert("owned")</script>\n\n[Unsafe](javascript:alert("owned"))'
        }
      />
    );

    expect(document.querySelector("script")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Unsafe" })
    ).not.toBeInTheDocument();
    expect(screen.getByText("Unsafe")).toBeVisible();
  });

  it("builds anchored navigation from primer headings", () => {
    render(
      <PublicDeckPrimer
        description={"## Game plan\n\nPlan.\n\n## Win conditions\n\nWin."}
      />
    );
    expect(
      screen.getByRole("navigation", { name: "Primer contents" })
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Game plan" })).toHaveAttribute(
      "href",
      "#primer-game-plan"
    );
    expect(screen.getByRole("heading", { name: "Game plan" })).toHaveAttribute(
      "id",
      "primer-game-plan"
    );
  });

  it("copies the complete Markdown primer", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const description = "## Game plan\n\nBuild resources.";
    render(<PublicDeckPrimer description={description} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy primer" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(description));
    expect(screen.getByRole("button", { name: "Primer copied" })).toBeVisible();
  });

  it("offers the original primer as a Markdown download", () => {
    render(
      <PublicDeckPrimer description={"## Game plan\n\nBuild resources."} />
    );
    const download = screen.getByRole("link", { name: "Download primer" });
    expect(download).toHaveAttribute("download", "deck-primer.md");
    expect(download.getAttribute("href")).toContain(
      "data:text/markdown;charset=utf-8,"
    );
  });

  it("says the primer was not copied, and to take the file, when the browser refuses", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: vi
          .fn()
          .mockRejectedValue(new DOMException("denied", "NotAllowedError")),
      },
    });
    renderWithIntl(<PublicDeckPrimer description={"Build resources."} />);

    fireEvent.click(screen.getByRole("button", { name: "Copy primer" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not copy. Download the file instead."
    );
    expect(screen.getByRole("button", { name: "Copy primer" })).toBeVisible();
  });
});
