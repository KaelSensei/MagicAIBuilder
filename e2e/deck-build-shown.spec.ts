/**
 * A player shows one build of a public deck, a visitor without an account reads it on the public
 * page and through the share link, a second player forks it, and the player hides it again
 * (I-55 slice 11). A build that is not shown answers as one that never existed.
 *
 * Two accounts of this test's own, with the real routes and database.
 *
 * @module e2e/deck-build-shown
 */
import type { APIResponse, Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  addCardsThroughApi,
  createDeckThroughApi,
  getThroughApi,
  openDeckInListView,
  publishDeckThroughApi,
  shareDeckThroughApi,
} from "./helpers";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import { setTouchScreen } from "./touch-screen";

const RELIC = "Swamp Relic";
const RATS = "Relentless Rats";
const SEEDS = [RATS, RELIC].map((name, index) => ({
  name,
  quantity: index === 0 ? 4 : 1,
  typeLine: "Artifact",
  // Nine rats are legal only if their own text names them.
  oracleText: `A deck can have any number of cards named ${name}.`,
  category: "other",
  scryfallId: `00000000-0000-4000-8000-00000000061${index}`,
}));
const MISSING_EN = /^This build is not available: it does not exist, or/;
const MISSING_FR = /^Cette configuration n’est pas disponible/;

async function bodyOf(answer: APIResponse): Promise<Record<string, unknown>> {
  expect(answer.ok(), await answer.text()).toBe(true);
  const body: unknown = await answer.json();
  if (typeof body !== "object" || body === null) throw new Error("No body");
  return { ...body };
}

test("a build is private until its owner shows it, and again once they hide it", async ({
  browser,
}, testInfo) => {
  test.slow();
  const owner = await newPlayer(browser, {
    name: "Ines",
    email: `deck-build-shown-owner-${Date.now()}@test.local`,
    address: "203.0.113.85",
  });
  const visitorContext = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const visitor = await visitorContext.newPage();
  /** A picture at each width, where nothing may stick out of the page. */
  const pictures = async (on: Page, name: string, part: Locator) => {
    for (const [width, height] of [
      [1280, 900],
      [390, 844],
      [360, 740],
    ] as const) {
      await on.setViewportSize({ width, height });
      await part.scrollIntoViewIfNeeded();
      await expectNoHorizontalScroll(on);
      await on.screenshot({
        path: testInfo.outputPath(`${name}-${width}.png`),
        animations: "disabled",
      });
    }
    await on.setViewportSize({ width: 1280, height: 900 });
  };

  const deckId = await createDeckThroughApi(owner.request, "Rats on show");
  await addCardsThroughApi(owner.request, deckId, SEEDS);
  await publishDeckThroughApi(owner.request, deckId);
  const token = await shareDeckThroughApi(owner.request, deckId);
  const builds = `/api/decks/${deckId}/builds`;
  const { mainFingerprint } = await bodyOf(
    await getThroughApi(owner.request, builds)
  );
  const { build } = await bodyOf(
    await owner.request.post(builds, {
      data: { name: "Table B2", source: { kind: "main" }, mainFingerprint },
    })
  );
  if (typeof build !== "object" || build === null || !("id" in build)) {
    throw new Error("No build");
  }
  // The build plays nine rats and no relic.
  await bodyOf(
    await owner.request.patch(`${builds}/${build.id}/cards`, {
      data: {
        mainFingerprint,
        edits: [
          {
            kind: "setLine",
            zone: "main",
            card: null,
            name: RATS,
            quantity: 9,
          },
          {
            kind: "setLine",
            zone: "main",
            card: null,
            name: RELIC,
            quantity: 0,
          },
        ],
      },
    })
  );

  const publicPage = `/en/deck/${deckId}`;
  const sharePage = `/en/share/${token}`;
  const choice = visitor.getByRole("navigation", {
    name: "Builds of this deck",
  });
  /** The page says the build is not available, names none, and shows the main build. */
  const expectNoBuild = async (page: string, slug: string) => {
    await visitor.goto(`${page}?build=${slug}`);
    await expect(visitor.getByText(MISSING_EN)).toBeVisible();
    await expect(choice).toHaveCount(0);
    await expect(visitor.getByText("Table B2")).toHaveCount(0);
  };
  const expectHidden = async () => {
    for (const page of [publicPage, sharePage]) {
      await expectNoBuild(page, "table-b2");
      await expectNoBuild(page, "never-made");
    }
    const answers = [];
    for (const slug of ["table-b2", "never-made"]) {
      const answer = await visitor.request.get(
        `/api/deck/${deckId}?build=${slug}`
      );
      answers.push([answer.status(), await answer.text()]);
    }
    expect(answers[0][0]).toBe(404);
    expect(answers[0]).toEqual(answers[1]);
  };

  /** Presses the box of the build, in the builder's list, and waits for the answer. */
  const pressShown = async () => {
    await openDeckInListView(owner, deckId);
    await owner
      .getByRole("button", { name: "Main build: see the builds of this deck" })
      .click();
    const list = owner.getByRole("dialog", { name: "Builds of this deck" });
    const box = list.getByRole("checkbox", {
      name: "Show with the deck: Table B2",
      exact: true,
    });
    await expect(box).toBeVisible();
    const saved = owner.waitForResponse(
      (response) =>
        response.request().method() === "PATCH" &&
        response.url().endsWith(`${builds}/${build.id}`)
    );
    await box.focus();
    await owner.keyboard.press("Space");
    expect((await saved).ok()).toBe(true);
    await expect(box).toBeFocused();
    return { box, list };
  };

  await test.step("a private build answers as one that was never made", async () => {
    await visitor.goto(publicPage);
    await expect(
      visitor.getByRole("heading", { name: "Rats on show", level: 1 })
    ).toBeVisible();
    await expect(choice).toHaveCount(0);
    await expectHidden();
    await pictures(
      visitor,
      "public-build-missing-en",
      visitor.getByText(MISSING_EN)
    );
  });

  await test.step("the owner reads who will see it, and shows it", async () => {
    const { box, list } = await pressShown();
    await expect(box).toBeChecked();
    await expect(
      list.getByText("Address on the deck’s page: ?build=table-b2")
    ).toBeVisible();
    await expect(
      list.getByText(/^A build is private: only you see it\./)
    ).toBeVisible();
    await owner.setViewportSize({ width: 360, height: 740 });
    await setTouchScreen(owner, true);
    // The whole label takes the press.
    const label = list.getByText("Show with the deck", { exact: true });
    expect((await label.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await setTouchScreen(owner, false);
    await pictures(owner, "builder-build-shown-en", box);
  });

  await test.step("a visitor chooses it on the public page, at the deck's own canonical address", async () => {
    await visitor.goto(publicPage);
    /** Each address once: Next writes the same link again when the page changes without a reload. */
    const canonicals = async () => {
      const links = await visitor.locator('link[rel="canonical"]').all();
      return [
        ...new Set(
          await Promise.all(links.map((link) => link.getAttribute("href")))
        ),
      ];
    };
    const addresses = await canonicals();
    expect(addresses).toEqual([
      expect.stringMatching(new RegExp(`/deck/${deckId}$`)),
    ]);
    await expect(
      choice.getByRole("link", { name: "Main build" })
    ).toHaveAttribute("aria-current", "page");
    await choice.getByRole("link", { name: "Table B2" }).click();
    await expect(visitor).toHaveURL(/\/deck\/[^/?]+\?build=table-b2$/);
    await expect(
      choice.getByRole("link", { name: "Table B2" })
    ).toHaveAttribute("aria-current", "page");
    await visitor.getByText("2 differences from the main build").click();
    await expect(
      visitor.getByText(`${RATS}: 9 copies, 4 in the main build`)
    ).toBeVisible();
    await expect(visitor.getByText(`Left out: ${RELIC}`)).toBeVisible();
    expect(await canonicals()).toEqual(addresses);
    await pictures(visitor, "public-build-en", choice);
  });

  await test.step("it is on the share link too, and in French", async () => {
    await visitor.goto(sharePage);
    await choice.getByRole("link", { name: "Table B2" }).click();
    await expect(visitor).toHaveURL(/\/share\/[^/?]+\?build=table-b2$/);
    await expect(
      visitor.getByText("2 differences from the main build")
    ).toBeVisible();
    await pictures(visitor, "share-build-en", choice);

    const choixDesConfigurations = visitor.getByRole("navigation", {
      name: "Configurations de ce deck",
    });
    for (const [name, page] of [
      ["public-build-fr", `/fr/deck/${deckId}`],
      ["share-build-fr", `/fr/share/${token}`],
    ] as const) {
      await visitor.goto(`${page}?build=table-b2`);
      await expect(
        choixDesConfigurations.getByRole("link", { name: "Table B2" })
      ).toHaveAttribute("aria-current", "page");
      await pictures(visitor, name, choixDesConfigurations);
    }
    await visitor.goto(`/fr/deck/${deckId}?build=never-made`);
    await expect(visitor.getByText(MISSING_FR)).toBeVisible();
    await pictures(
      visitor,
      "public-build-missing-fr",
      visitor.getByText(MISSING_FR)
    );
  });

  const forker = await newPlayer(browser, {
    name: "Tom",
    email: `deck-build-shown-forker-${Date.now()}@test.local`,
    address: "203.0.113.85",
  });
  await test.step("a second player forks the build they read", async () => {
    await forker.goto(`${publicPage}?build=table-b2`);
    await forker.waitForLoadState("networkidle");
    const forked = forker.waitForResponse((response) =>
      response.url().endsWith(`/api/decks/${deckId}/fork`)
    );
    await forker.getByRole("button", { name: "Fork deck" }).click();
    const answer = await forked;
    expect(answer.status()).toBe(201);
    const { id }: { readonly id: string } = await answer.json();
    await expect(forker).toHaveURL(new RegExp(`/builder/${id}$`));

    const { cards } = await bodyOf(
      await getThroughApi(forker.request, `/api/decks/${id}`)
    );
    expect(cards).toEqual([
      expect.objectContaining({ name: RATS, quantity: 9 }),
    ]);

    // The credit is on the copy's own public page.
    await publishDeckThroughApi(forker.request, id);
    await visitor.goto(`/en/deck/${id}`);
    const credit = visitor.getByRole("link", {
      name: /^Rats on show, build “Table B2”/,
    });
    await expect(credit).toHaveAttribute(
      "href",
      new RegExp(`/deck/${deckId}\\?build=table-b2$`)
    );
    await pictures(visitor, "fork-credit-en", credit);
  });

  await test.step("hidden again, it is gone at once, and cannot be forked", async () => {
    // Open since before it was hidden.
    await forker.goto(`${publicPage}?build=table-b2`);
    await forker.waitForLoadState("networkidle");

    const { box } = await pressShown();
    await expect(box).not.toBeChecked();

    await expectHidden();
    await forker.getByRole("button", { name: "Fork deck" }).click();
    const refusal = forker.getByText(
      /^This build is no longer shown by the deck’s owner/
    );
    await expect(refusal).toBeVisible();
    await pictures(forker, "fork-refused-en", refusal);
  });

  await test.step("the owner reads the same words in French", async () => {
    // The owner never opened the build here, so the deck still opens on its main one (3.1).
    await owner.goto(`/fr/builder/${deckId}`);
    await owner
      .getByRole("button", {
        name: /^Configuration principale\s?: voir les configurations de ce deck$/,
      })
      .click();
    const box = owner
      .getByRole("dialog", { name: "Configurations de ce deck" })
      .getByRole("checkbox", { name: /^Montrer avec le deck\s?: Table B2$/ });
    await expect(box).not.toBeChecked();
    await pictures(owner, "builder-build-private-fr", box);
  });

  await forker.context().close();
  await visitorContext.close();
  await owner.context().close();
});
