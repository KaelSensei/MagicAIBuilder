/**
 * What makes a help article fail before players see it (I-64 requirements 1.2
 * and 1.4): a control that is gone or renamed, a page, a word or a source that
 * no longer exists, and a text that is not complete.
 *
 * Solitary: `articleProblems` is pure, so the site is a small made-up one.
 */
import { describe, expect, it } from "vitest";
import type { ArticleText, HelpArticle } from "./article";
import { articleProblems, type CheckedSite } from "./article-check";
import { link, term, text, ui, type RichText } from "./rich-text";

const SHARE = "deck.share.open";
const BUTTON = "src/components/ShareButton.tsx";

const SITE: CheckedSite = {
  label: (locale, key) =>
    key === SHARE ? { en: "Share", fr: "Partager" }[locale] : undefined,
  source: (file) =>
    file === BUTTON
      ? 'const t = useTranslations("deck.share"); t("open")'
      : undefined,
  hasPage: (path) => path === "/methods",
  hasTerm: (id) => id === "bracket",
  hasSpec: (initiative) => initiative === "I-08",
};

const PRESS_SHARE = text`Press ${ui(SHARE)}.`;

function articleText(
  paragraph: RichText = PRESS_SHARE,
  changes: Partial<ArticleText> = {}
): ArticleText {
  return {
    title: "Share a deck",
    summary: "Send a link.",
    checkedOn: "2026-12-27",
    sections: [
      {
        id: "send-a-link",
        title: "Send a link",
        blocks: [{ kind: "paragraph", text: paragraph }],
      },
    ],
    ...changes,
  };
}

function article(changes: Partial<HelpArticle> = {}): HelpArticle {
  return {
    slug: "share-a-deck",
    area: "sharing",
    initiative: "I-08",
    labels: { [SHARE]: { file: BUTTON, en: "Share", fr: "Partager" } },
    related: [],
    sources: [{ kind: "code", file: BUTTON }],
    texts: { en: articleText(), fr: articleText() },
    ...changes,
  };
}

function withEnglish(en: ArticleText): HelpArticle {
  return article({ texts: { en } });
}

describe("an article that matches the site", () => {
  it("has no problem", () => {
    expect(articleProblems(article(), SITE)).toEqual([]);
  });

  it("may be written in English alone", () => {
    expect(articleProblems(withEnglish(articleText()), SITE)).toEqual([]);
  });
});

describe("a control an article names", () => {
  it("fails the article once its words change, and asks to read it again", () => {
    const site: CheckedSite = {
      ...SITE,
      label: (locale) => ({ en: "Send", fr: "Partager" })[locale],
    };

    expect(articleProblems(article(), site)).toEqual([
      'share-a-deck: "deck.share.open" now reads "Send", not "Share": read the article again',
    ]);
  });

  it("fails the article once its message is gone", () => {
    expect(
      articleProblems(article(), { ...SITE, label: () => undefined })
    ).toContain('share-a-deck: the message "deck.share.open" is gone');
  });

  it("fails the article when its words hold a value to fill in", () => {
    expect(
      articleProblems(article(), { ...SITE, label: () => "Share {count}" })
    ).toContain('share-a-deck: "deck.share.open" is not a fixed text');
  });

  it("fails the article once the component that showed it is gone", () => {
    const labels = {
      [SHARE]: { file: "src/Gone.tsx", en: "Share", fr: "Partager" },
    };

    expect(articleProblems(article({ labels }), SITE)).toEqual([
      'share-a-deck: src/Gone.tsx, which shows "deck.share.open", is gone',
    ]);
  });

  it("fails the article once the component stops showing it", () => {
    const site: CheckedSite = { ...SITE, source: () => 't("reopen")' };

    expect(articleProblems(article(), site)).toEqual([
      `share-a-deck: ${BUTTON} no longer shows "deck.share.open"`,
    ]);
  });

  it("must be listed with the component that shows it", () => {
    expect(articleProblems(article({ labels: {} }), SITE)).toEqual([
      'share-a-deck: en: it names "deck.share.open" without listing it',
      'share-a-deck: fr: it names "deck.share.open" without listing it',
    ]);
  });

  it("must be named by every text once it is listed", () => {
    const texts = { en: articleText(), fr: articleText(text`Rien.`) };

    expect(articleProblems(article({ texts }), SITE)).toEqual([
      'share-a-deck: fr: it lists "deck.share.open" but never names it',
    ]);
  });
});

describe("what an article leads to", () => {
  it.each([
    [link("/gone", "a page"), "there is no page /gone"],
    [term("gone", "a word"), 'the glossary has no word "gone"'],
  ])("must exist: %o", (part, problem) => {
    const en = articleText(text`${ui(SHARE)}, then ${part}.`);

    expect(articleProblems(withEnglish(en), SITE)).toEqual([
      `share-a-deck: en: ${problem}`,
    ]);
  });

  it("may be a page and a word the site has", () => {
    const en = articleText(
      text`${ui(SHARE)}, ${link("/methods", "how")}, ${term("bracket", "bracket")}.`
    );

    expect(articleProblems(withEnglish(en), SITE)).toEqual([]);
  });

  it("must have a spec and a source that is still there", () => {
    const orphan = article({
      initiative: "I-999",
      sources: [{ kind: "code", file: "src/gone.ts" }],
    });

    expect(articleProblems(orphan, SITE)).toEqual([
      "share-a-deck: I-999 has no spec",
      "share-a-deck: the source src/gone.ts is gone",
    ]);
  });
});

describe("the text of an article", () => {
  it.each([
    ["a blank title", { title: " " }, "a text is blank"],
    ["a blank summary", { summary: "" }, "a text is blank"],
    [
      "a summary a search engine would cut",
      { summary: "a".repeat(161) },
      "the summary is over 160 characters",
    ],
    [
      "a date that is no day",
      { checkedOn: "2026-13-01" },
      '"2026-13-01" is not a day',
    ],
    [
      "a date in another form",
      { checkedOn: "27/12/2026" },
      '"27/12/2026" is not a day',
    ],
  ])("refuses %s", (_, changes, problem) => {
    const en = articleText(PRESS_SHARE, changes);

    expect(articleProblems(withEnglish(en), SITE)).toEqual([
      `share-a-deck: en: ${problem}`,
    ]);
  });

  it("refuses a paragraph without a word", () => {
    const [section] = articleText().sections;
    const en = articleText(PRESS_SHARE, {
      sections: [
        {
          ...section,
          blocks: [...section.blocks, { kind: "paragraph", text: text`` }],
        },
      ],
    });

    expect(articleProblems(withEnglish(en), SITE)).toEqual([
      "share-a-deck: en: a text is blank",
    ]);
  });

  it("accepts a summary of exactly 160 characters", () => {
    const en = articleText(PRESS_SHARE, { summary: "a".repeat(160) });

    expect(articleProblems(withEnglish(en), SITE)).toEqual([]);
  });

  it("refuses an anchor no address can carry, and two sections at one anchor", () => {
    const [section] = articleText().sections;
    const en = articleText(PRESS_SHARE, {
      sections: [
        { ...section, id: "Send a link" },
        { ...section, id: "Send a link" },
      ],
    });

    expect(articleProblems(withEnglish(en), SITE)).toEqual([
      'share-a-deck: en: "Send a link" is no anchor',
      'share-a-deck: en: "Send a link" is no anchor',
      "share-a-deck: en: two sections share an id",
    ]);
  });

  it("keeps the same anchors in every language", () => {
    const [section] = articleText().sections;
    const fr = articleText(PRESS_SHARE, {
      sections: [{ ...section, id: "envoyer-un-lien" }],
    });

    expect(
      articleProblems(article({ texts: { en: articleText(), fr } }), SITE)
    ).toEqual([
      "share-a-deck: fr: its sections are not those of the English text",
    ]);
  });
});
