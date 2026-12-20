import { describe, expect, it } from "vitest";
import {
  SITE_PREVIEW_IMAGE,
  socialPreview,
  type PreviewTitle,
} from "./social-preview";

/**
 * Discord trims a title at 70 bytes and a description at 350, wherever the cut
 * falls (I-46 requirement 2.2;
 * https://docs.discord.com/developers/link-previews/overview, as read for the
 * I-46 spec, 2026-11-09). These tests count UTF-8 bytes themselves, with
 * `Buffer`, so they do not trust the module's own counting.
 */

const FAMILY = "👨‍👩‍👧‍👦"; // One grapheme, 25 bytes: four emoji and three joiners.
const E_ACUTE = "e\u0301"; // One grapheme, 3 bytes: a letter and a combining accent.

const IMAGE = { ...SITE_PREVIEW_IMAGE, alt: "MagicAIBuilder" };

function bytes(text: string): number {
  return Buffer.byteLength(text, "utf8");
}

/** A title with nothing around the name, as a profile's preview has. */
function bareTitle(name: string): PreviewTitle {
  return { name, phrase: (shown) => shown };
}

/** A deck title, as the English catalogue words it. */
function deckTitle(name: string, author: string): PreviewTitle {
  return { name, author, phrase: (shown, by) => `${shown} by ${by}` };
}

function previewTitle(title: PreviewTitle): unknown {
  return socialPreview({ title, description: "", url: "/", image: IMAGE })
    .openGraph.title;
}

function previewDescription(description: string): unknown {
  return socialPreview({
    title: bareTitle("Kael"),
    description,
    url: "/",
    image: IMAGE,
  }).openGraph.description;
}

describe("the tags of a link preview", () => {
  it("gives Open Graph and X the same title, description and image, with the site and the address", () => {
    expect(
      socialPreview({
        title: deckTitle("Superfriends", "Kael"),
        description: "Commander: Atraxa",
        url: "/fr/deck/deck-1",
        image: IMAGE,
      })
    ).toEqual({
      openGraph: {
        type: "website",
        siteName: "MagicAIBuilder",
        url: "/fr/deck/deck-1",
        title: "Superfriends by Kael",
        description: "Commander: Atraxa",
        images: [IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: "Superfriends by Kael",
        description: "Commander: Atraxa",
        images: [IMAGE],
      },
    });
  });

  it("cuts the title and the description it gives X as it cuts Open Graph's", () => {
    const { openGraph, twitter } = socialPreview({
      title: bareTitle("a".repeat(71)),
      description: "b".repeat(351),
      url: "/",
      image: IMAGE,
    });

    expect(twitter.title).toBe(`${"a".repeat(67)}…`);
    expect(twitter.description).toBe(`${"b".repeat(347)}…`);
    expect([openGraph.title, openGraph.description]).toEqual([
      twitter.title,
      twitter.description,
    ]);
  });
});

describe("a title of at most 70 bytes", () => {
  it("leaves a title of exactly 70 bytes unchanged", () => {
    expect(previewTitle(bareTitle("a".repeat(70)))).toBe("a".repeat(70));
  });

  it("cuts a title one byte over, and ends it in an ellipsis within 70 bytes", () => {
    const title = previewTitle(bareTitle("a".repeat(71)));

    // "…" is 3 bytes of the 70.
    expect(title).toBe(`${"a".repeat(67)}…`);
  });

  it("moves a cut inside a family emoji back to before the emoji", () => {
    const title = previewTitle(bareTitle(`${"a".repeat(60)}${FAMILY}`));

    expect(title).toBe(`${"a".repeat(60)}…`);
  });

  it("keeps a family emoji that fits whole", () => {
    const title = previewTitle(
      bareTitle(`${"a".repeat(42)}${FAMILY}${"b".repeat(20)}`)
    );

    expect(title).toBe(`${"a".repeat(42)}${FAMILY}…`);
  });

  it("never leaves a letter without its combining accent", () => {
    const title = previewTitle(bareTitle(`${"a".repeat(65)}${E_ACUTE}aaa`));

    // 65 + "e" would fit in the 67 bytes; "e" with its accent would not.
    expect(title).toBe(`${"a".repeat(65)}…`);
  });

  it("counts a Japanese letter as its 3 bytes", () => {
    expect(previewTitle(bareTitle("竜".repeat(23)))).toBe("竜".repeat(23));
    expect(previewTitle(bareTitle("竜".repeat(24)))).toBe(
      `${"竜".repeat(22)}…`
    );
  });

  it("leaves no space between the last word and the ellipsis", () => {
    const title = previewTitle(bareTitle(`${"a".repeat(66)} bcdef`));

    expect(title).toBe(`${"a".repeat(66)}…`);
  });
});

describe("the author in a title that is cut", () => {
  it("cuts the deck's name and keeps the whole author", () => {
    const title = previewTitle(deckTitle("a".repeat(100), "Kael Sensei"));

    // 70 bytes, less " by Kael Sensei" (15) and "…" (3).
    expect(title).toBe(`${"a".repeat(52)}… by Kael Sensei`);
  });

  it("keeps the author wherever the language puts it", () => {
    const title = previewTitle({
      name: "a".repeat(100),
      author: "Kael",
      phrase: (name, author) => `${author}: ${name}`,
    });

    expect(title).toBe(`Kael: ${"a".repeat(61)}…`);
  });

  it("keeps the whole author while one letter of the deck's name still fits", () => {
    const author = "k".repeat(62);

    expect(previewTitle(deckTitle("Superfriends", author))).toBe(
      `S… by ${author}`
    );
  });

  it("shares the title between the two when the author leaves no room for the name", () => {
    const title = previewTitle(deckTitle("a".repeat(100), "k".repeat(100)));

    // 66 bytes beside " by ": 33 each, "…" included.
    expect(title).toBe(`${"a".repeat(30)}… by ${"k".repeat(30)}…`);
  });

  it("gives an author that alone exceeds the budget what a short name leaves", () => {
    const title = previewTitle(deckTitle("Elves", "k".repeat(100)));

    expect(title).toBe(`Elves by ${"k".repeat(58)}…`);
  });

  it.each([
    ["Japanese", "竜".repeat(60), "神".repeat(60)],
    ["emoji", FAMILY.repeat(10), FAMILY.repeat(10)],
    ["accented", E_ACUTE.repeat(80), E_ACUTE.repeat(80)],
  ])(
    "stays within 70 bytes for a long %s name and author",
    (_, name, author) => {
      const title = String(previewTitle(deckTitle(name, author)));

      expect(title).toMatch(/…$/);
      expect(bytes(title)).toBeLessThanOrEqual(70);
    }
  );
});

describe("a description of at most 350 bytes", () => {
  it("leaves a description of exactly 350 bytes unchanged", () => {
    expect(previewDescription("a".repeat(350))).toBe("a".repeat(350));
  });

  it("cuts a description one byte over, and ends it in an ellipsis within 350 bytes", () => {
    expect(previewDescription("a".repeat(351))).toBe(`${"a".repeat(347)}…`);
  });
});
