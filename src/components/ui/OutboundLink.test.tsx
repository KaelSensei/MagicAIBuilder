/**
 * The one link to another site (I-40 requirement 2.3): Scryfall, EDHREC, a
 * seller, a rules source. An installed app shows no browser toolbar, so such a
 * page opens outside the app window, where the player has an address bar and
 * the app keeps its place. It never hands the app's window to that site.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OutboundLink } from "./OutboundLink";

const SCRYFALL_SOL_RING = "https://scryfall.com/card/c21/263/sol-ring";

describe("OutboundLink", () => {
  it("opens the other site outside the app window, without handing it the window", () => {
    render(<OutboundLink href={SCRYFALL_SOL_RING}>Sol Ring</OutboundLink>);

    const link = screen.getByRole("link", { name: "Sol Ring" });
    expect(link).toHaveAttribute("href", SCRYFALL_SOL_RING);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("keeps the extra link types a caller adds, such as those of a player's own link", () => {
    render(
      <OutboundLink href="https://example.org/primer" rel="nofollow ugc">
        My primer
      </OutboundLink>
    );

    expect(screen.getByRole("link", { name: "My primer" })).toHaveAttribute(
      "rel",
      "noopener noreferrer nofollow ugc"
    );
  });

  it("names each link type once when the caller repeats one", () => {
    render(
      <OutboundLink href={SCRYFALL_SOL_RING} rel="noreferrer">
        Sol Ring
      </OutboundLink>
    );

    expect(screen.getByRole("link", { name: "Sol Ring" })).toHaveAttribute(
      "rel",
      "noopener noreferrer"
    );
  });

  it("passes the anchor's other attributes through, such as its accessible name", () => {
    render(
      <OutboundLink href={SCRYFALL_SOL_RING} aria-label="Sol Ring on Scryfall">
        Scryfall
      </OutboundLink>
    );

    expect(
      screen.getByRole("link", { name: "Sol Ring on Scryfall" })
    ).toHaveAttribute("href", SCRYFALL_SOL_RING);
  });
});
