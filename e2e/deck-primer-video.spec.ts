/**
 * A public deck's primer in a real browser (I-36 slices 7 and 8): what the page asks of a video
 * host, before and after the reader presses play, and a shared link to one section.
 *
 * The browser applies the page's `frame-src`, which jsdom does not, so a player that shows here
 * is one the policy allows. The host's answer is the test's own page: no video is fetched.
 *
 * @module e2e/deck-primer-video
 */
import { expect, test } from "./fixtures";
import { publishDeckThroughApi, type DeckSeed } from "./helpers";

const DECK: DeckSeed = {
  name: "Primer with a video",
  cards: [
    {
      scryfallId: "00000000-0000-4000-8000-000000710001",
      name: "Atraxa, Praetors' Voice",
      category: "commander",
      isCommander: true,
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000710002",
      name: "Forest",
      typeLine: "Basic Land — Forest",
      category: "land",
      quantity: 7,
    },
  ],
};

/** Enough text that a section starts below the first screen. */
const LONG_TEXT = Array.from(
  { length: 10 },
  (_, turn) => `Turn ${turn + 1}: play a land, hold up an answer, pass.\n`
).join("\n");

const PRIMER = [
  "## Plan de jeu",
  "[Piloter le deck](https://youtu.be/dQw4w9WgXcQ)",
  LONG_TEXT,
  "## Le cœur du deck {t=12:30}",
  LONG_TEXT,
  "## Le cœur du deck",
  LONG_TEXT,
].join("\n\n");

/** Any host the two players or their thumbnails live on. */
const VIDEO_HOSTS =
  /(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be|ytimg\.com|googlevideo\.com|twitch\.tv|jtvnw\.net|ttvnw\.net)$/;

test.describe("a public deck's primer", () => {
  test("asks nothing of the video host before the press, then frames its no-cookie player and moves it to a section's time", async ({
    page,
    request,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create(DECK);
    await publishDeckThroughApi(request, deckId);
    const described = await request.patch(`/api/decks/${deckId}`, {
      data: { description: PRIMER },
    });
    expect(described.ok(), await described.text()).toBe(true);

    const videoRequests: string[] = [];
    page.on("request", (sent) => {
      if (VIDEO_HOSTS.test(new URL(sent.url()).hostname)) {
        videoRequests.push(sent.url());
      }
    });
    await page.route("https://www.youtube-nocookie.com/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Player</title><p>The player</p>",
      })
    );

    await page.goto(`/fr/deck/${deckId}`);
    const video = page.getByRole("figure", { name: "Piloter le deck" });
    const play = video.getByRole("button", { name: "Lire la vidéo" });
    await play.scrollIntoViewIfNeeded();
    await expect(
      video.getByText(/Rien n’est chargé depuis YouTube/)
    ).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(videoRequests).toEqual([]);
    await expect(
      page.locator(
        "link[href*='youtube'], link[href*='ytimg'], script[src*='youtube']"
      )
    ).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath("primer-video.png") });

    const player = video.getByTitle("Piloter le deck");
    // The page arrives drawn by the server: a press can land before React listens.
    await expect(async () => {
      if ((await player.count()) === 0) await play.click({ timeout: 2_000 });
      await expect(player).toBeVisible({ timeout: 2_000 });
    }).toPass();
    await expect(player).toHaveAttribute(
      "src",
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1"
    );
    await expect(
      video.frameLocator("iframe").getByText("The player")
    ).toBeVisible();

    const watch = page.getByRole("button", {
      name: "Regarder à partir de 12:30 sur YouTube",
    });
    await watch.click();
    await expect(player).toHaveAttribute("src", /[?&]start=750$/);
    await expect(player).toBeInViewport();
    await expect(watch).toBeFocused();
    expect(
      videoRequests.every((url) =>
        url.startsWith("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?")
      )
    ).toBe(true);
  });

  test("opens at the section its address names, the second of two with the same title", async ({
    page,
    request,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(DECK);
    await publishDeckThroughApi(request, deckId);
    const described = await request.patch(`/api/decks/${deckId}`, {
      data: { description: PRIMER },
    });
    expect(described.ok(), await described.text()).toBe(true);

    await page.goto(`/fr/deck/${deckId}#primer-le-coeur-du-deck-2`);

    const sections = page.getByRole("heading", { name: "Le cœur du deck" });
    await expect(sections).toHaveCount(2);
    await expect(sections.nth(1)).toBeInViewport();
    await expect(sections.nth(0)).not.toBeInViewport();
  });
});
