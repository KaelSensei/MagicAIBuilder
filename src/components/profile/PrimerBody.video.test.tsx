/**
 * A primer's videos as a reader meets them: a block that names the host and contacts nobody, a
 * press that loads the player, and headings that start the first video at their time.
 *
 * Community context. jsdom loads no frame, so "nothing contacted" is "no frame, image or preload
 * on the page"; `e2e/deck-primer-video.spec.ts` watches the browser's real requests.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { primerCardIndex } from "@/lib/community/primer-card-links";
import { parsePrimer } from "@/lib/community/primer-markdown";
import { logger } from "@/lib/logger";
import type { TestLocale } from "@/test/intl-catalogs";
import { renderWithProviders } from "@/test/render";
import { PrimerBody } from "./PrimerBody";
import { PrimerVideoPlayer } from "./PrimerVideoPlayer";
import { PublicDeckPrimer } from "./PublicDeckPrimer";

const PRIMER = [
  "## Plan",
  "[Piloting the deck](https://youtu.be/dQw4w9WgXcQ)",
  "## Combo {t=12:30}",
  "Assemble it.",
  "### Late game {t=1:02:03}",
  "https://www.twitch.tv/videos/40464143",
].join("\n");

const scrollIntoView = vi.fn();

beforeEach(() => {
  // jsdom has no layout, so it does not implement scrollIntoView.
  Element.prototype.scrollIntoView = scrollIntoView;
});

afterEach(() => {
  scrollIntoView.mockReset();
  vi.restoreAllMocks();
});

/** Renders the primer with a player whose code waits for the test. */
function renderPrimer(markdown = PRIMER, locale: TestLocale = "en") {
  const code = controlledImport<typeof PrimerVideoPlayer>();
  const view = renderWithProviders(
    <PrimerBody
      blocks={parsePrimer(markdown)}
      cards={primerCardIndex([])}
      playerCode={onDemandPart("PrimerVideoPlayer", code.importCode)}
    />,
    { locale }
  );
  return {
    user: userEvent.setup(),
    container: view.container,
    land: () => act(async () => code.calls.at(-1)?.resolve(PrimerVideoPlayer)),
    fail: () => act(async () => code.calls.at(-1)?.reject(aChunkLoadError())),
    calls: code.calls,
  };
}

const youtubeBlock = () =>
  screen.getByRole("figure", { name: "Piloting the deck" });
const playerOf = (name: string) => screen.queryByTitle(name);

describe("a primer's video before the press", () => {
  it("names the host, says that pressing play contacts it, and links to its page", () => {
    const { container, calls } = renderPrimer();
    const block = within(youtubeBlock());

    expect(
      block.getByRole("button", { name: "Play the video" })
    ).toHaveAccessibleDescription(
      "Piloting the deck Nothing is loaded from YouTube until you press play. YouTube then receives your IP address and may store data in your browser."
    );
    const link = block.getByRole("link", { name: "Watch on YouTube" });
    expect(link).toHaveAttribute(
      "href",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
    );
    expect(link).toHaveAttribute("rel", "noopener noreferrer nofollow ugc");
    expect(
      container.ownerDocument.querySelectorAll(
        "iframe, img, script[src], link[rel=preconnect], link[rel=dns-prefetch], link[rel=preload]"
      )
    ).toHaveLength(0);
    expect(calls).toHaveLength(0);
  });

  it("names a video without a caption after its host", () => {
    renderPrimer();

    expect(screen.getByRole("figure", { name: "Twitch video" })).toBeVisible();
  });

  it("speaks French on a French page", () => {
    renderPrimer(PRIMER, "fr");
    const block = within(youtubeBlock());

    expect(block.getByRole("button", { name: "Lire la vidéo" })).toBeVisible();
    expect(
      block.getByText(
        "Rien n’est chargé depuis YouTube tant que vous ne lancez pas la vidéo. YouTube reçoit alors votre adresse IP et peut enregistrer des données dans votre navigateur."
      )
    ).toBeVisible();
    expect(
      screen.getByRole("button", {
        name: "Regarder à partir de 12:30 sur YouTube",
      })
    ).toBeVisible();
  });
});

describe("pressing play", () => {
  it("loads that video's player from the host's no-cookie address and moves the keyboard into it", async () => {
    const { user, land } = renderPrimer();

    await user.click(
      within(youtubeBlock()).getByRole("button", { name: "Play the video" })
    );
    await land();

    const player = playerOf("Piloting the deck");
    expect(player).toHaveAttribute(
      "src",
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1"
    );
    expect(player).toHaveAttribute(
      "referrerpolicy",
      "strict-origin-when-cross-origin"
    );
    expect(player).toHaveFocus();
    expect(playerOf("Twitch video")).toBeNull();
  });

  it("starts at the time in the video's own address", async () => {
    const { user, land } = renderPrimer("https://youtu.be/dQw4w9WgXcQ?t=90");

    await user.click(screen.getByRole("button", { name: "Play the video" }));
    await land();

    expect(playerOf("YouTube video")).toHaveAttribute(
      "src",
      expect.stringContaining("start=90")
    );
  });

  it("tells Twitch which site shows its player", async () => {
    const { user, land } = renderPrimer(
      "https://www.twitch.tv/videos/40464143"
    );

    await user.click(screen.getByRole("button", { name: "Play the video" }));
    await land();

    expect(playerOf("Twitch video")).toHaveAttribute(
      "src",
      `https://player.twitch.tv/?video=v40464143&parent=${globalThis.location.hostname}&autoplay=true`
    );
  });

  it("keeps the keyboard on the button while the player loads, and lets a second press retry a failed load", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const { user, fail, land, calls } = renderPrimer(
      "https://youtu.be/dQw4w9WgXcQ"
    );
    const play = screen.getByRole("button", { name: "Play the video" });

    await user.click(play);
    expect(play).toHaveFocus();
    await fail();
    expect(screen.getByRole("alert")).toHaveTextContent("could not load");
    await user.click(play);
    expect(calls).toHaveLength(2);
    await land();

    expect(playerOf("YouTube video")).toHaveFocus();
  });
});

describe("a heading with a time", () => {
  it("loads the first video at that time, brings it into view, says so, and keeps the keyboard on the heading's button", async () => {
    const { user, land } = renderPrimer();
    const watch = screen.getByRole("button", {
      name: "Watch from 12:30 on YouTube",
    });

    await user.click(watch);
    expect(scrollIntoView.mock.contexts).toEqual([youtubeBlock()]);
    scrollIntoView.mockClear();
    await land();

    expect(playerOf("Piloting the deck")).toHaveAttribute(
      "src",
      expect.stringContaining("start=750")
    );
    expect(scrollIntoView.mock.contexts).toEqual([youtubeBlock()]);
    expect(within(youtubeBlock()).getByRole("status")).toHaveTextContent(
      "The YouTube player opens at 12:30."
    );
    expect(watch).toHaveFocus();
  });

  it("moves a video that is already loaded, and restarts it when the same time is pressed again", async () => {
    const { user, land } = renderPrimer();
    await user.click(
      within(youtubeBlock()).getByRole("button", { name: "Play the video" })
    );
    await land();

    const late = screen.getByRole("button", {
      name: "Watch from 1:02:03 on YouTube",
    });
    await user.click(late);
    const first = playerOf("Piloting the deck");
    expect(first).toHaveAttribute("src", expect.stringContaining("start=3723"));

    await user.click(late);
    await waitFor(() => expect(playerOf("Piloting the deck")).not.toBe(first));
    expect(screen.getAllByTitle("Piloting the deck")).toHaveLength(1);
  });

  it("shows no control in a primer without a video", () => {
    renderPrimer("## Combo {t=12:30}\nAssemble it.");

    expect(screen.getByRole("heading", { name: "Combo" })).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("the contents of a primer with a video", () => {
  it("shows each heading's time beside its link", () => {
    renderWithProviders(<PublicDeckPrimer description={PRIMER} />);

    const contents = within(
      screen.getByRole("navigation", { name: "Primer contents" })
    );
    expect(
      contents.getAllByRole("link").map((link) => link.textContent)
    ).toEqual(["Plan", "Combo 12:30", "Late game 1:02:03"]);
  });

  it("shows no time when no video can start there", () => {
    renderWithProviders(
      <PublicDeckPrimer description={"## Plan\n## Combo {t=12:30}"} />
    );

    expect(screen.getByRole("link", { name: "Combo" })).toBeVisible();
  });
});
