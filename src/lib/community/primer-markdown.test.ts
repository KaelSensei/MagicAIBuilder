/**
 * The primer parser's tree: which text becomes which block, and which destinations become links.
 *
 * Community context. The link rows state the policy a renderer inherits from the tree: an
 * http(s) destination, in any case or protocol-relative, is an external link; a site path is
 * same-site; any other scheme is refused and only its label survives. A `[[Card Name]]` mention
 * is a card node holding the name and set code as written; resolving it is the renderer's job.
 * The block rows pin what the parser does today for a Markdown it does not support (emphasis,
 * nested lists): literal text, until a slice adds the feature.
 */
import { describe, expect, it } from "vitest";
import {
  keyPrimerSiblings,
  parseInline,
  parsePrimer,
  primerHeadingId,
  primerHeadings,
  primerInlineText,
  type PrimerBlock,
  type PrimerInline,
} from "./primer-markdown";

const text = (value: string): PrimerInline => ({ kind: "text", text: value });

const external = (label: string, href: string): PrimerInline => ({
  kind: "link",
  label,
  link: { kind: "external", href },
});

const sameSite = (label: string, href: string): PrimerInline => ({
  kind: "link",
  label,
  link: { kind: "same-site", href },
});

const refused = (label: string): PrimerInline => ({
  kind: "link",
  label,
  link: { kind: "refused" },
});

const card = (name: string, setCode: string | null = null): PrimerInline => ({
  kind: "card",
  name,
  setCode,
});

const paragraph = (...content: readonly PrimerInline[]): PrimerBlock => ({
  kind: "paragraph",
  content,
});

describe("parsePrimer blocks", () => {
  it.each<[string, string, readonly PrimerBlock[]]>([
    ["an empty primer", "", []],
    ["only blank lines", "\n\n  \n", []],
    [
      "# and ## as level 2, ### as level 3, #### as text",
      "# Title\n\n## Plan\n\n### Detail\n\n#### Deeper",
      [
        {
          kind: "heading",
          level: 2,
          id: "primer-title",
          text: "Title",
          startSeconds: null,
          content: [text("Title")],
        },
        {
          kind: "heading",
          level: 2,
          id: "primer-plan",
          text: "Plan",
          startSeconds: null,
          content: [text("Plan")],
        },
        {
          kind: "heading",
          level: 3,
          id: "primer-detail",
          text: "Detail",
          startSeconds: null,
          content: [text("Detail")],
        },
        paragraph(text("#### Deeper")),
      ],
    ],
    [
      "a heading right after a paragraph, without a blank line",
      "Build resources.\n## Plan\nWin.",
      [
        paragraph(text("Build resources.")),
        {
          kind: "heading",
          level: 2,
          id: "primer-plan",
          text: "Plan",
          startSeconds: null,
          content: [text("Plan")],
        },
        paragraph(text("Win.")),
      ],
    ],
    [
      "the lines of a paragraph joined with one space",
      "Mulligan for\nSol Ring.",
      [paragraph(text("Mulligan for Sol Ring."))],
    ],
    [
      "a bullet list with - and * markers",
      "- Protect the commander\n* Hold interaction",
      [
        {
          kind: "list",
          ordered: false,
          items: [[text("Protect the commander")], [text("Hold interaction")]],
        },
      ],
    ],
    [
      "a numbered list, whatever its numbers",
      "3. Ramp\n4. Draw",
      [
        {
          kind: "list",
          ordered: true,
          items: [[text("Ramp")], [text("Draw")]],
        },
      ],
    ],
    [
      "a new list when numbers switch to bullets",
      "1. Ramp\n- Protect",
      [
        { kind: "list", ordered: true, items: [[text("Ramp")]] },
        { kind: "list", ordered: false, items: [[text("Protect")]] },
      ],
    ],
    [
      "a list ended by a paragraph line and resumed after it",
      "- Ramp\nThen win.\n- Protect",
      [
        { kind: "list", ordered: false, items: [[text("Ramp")]] },
        paragraph(text("Then win.")),
        { kind: "list", ordered: false, items: [[text("Protect")]] },
      ],
    ],
    [
      "a nested list flattened into its parent (pinned: indentation is trimmed)",
      "- Ramp\n  - Sol Ring\n  - Arcane Signet\n- Draw",
      [
        {
          kind: "list",
          ordered: false,
          items: [
            [text("Ramp")],
            [text("Sol Ring")],
            [text("Arcane Signet")],
            [text("Draw")],
          ],
        },
      ],
    ],
    [
      "emphasis kept as literal text (pinned: not supported)",
      "Play **Sol Ring** on _turn one_.",
      [paragraph(text("Play **Sol Ring** on _turn one_."))],
    ],
    [
      "a [[card]] mention as a card node between its text runs",
      "Tutor for [[Demonic Tutor]] early.",
      [paragraph(text("Tutor for "), card("Demonic Tutor"), text(" early."))],
    ],
    [
      "raw HTML kept as literal text",
      '<script>alert("owned")</script>',
      [paragraph(text('<script>alert("owned")</script>'))],
    ],
    [
      "a heading with a link: raw text for the id, a link node for the content",
      "## See [the guide](https://example.com)",
      [
        {
          kind: "heading",
          level: 2,
          id: "primer-see-the-guide-https-example-com",
          text: "See [the guide](https://example.com)",
          startSeconds: null,
          content: [
            text("See "),
            external("the guide", "https://example.com/"),
          ],
        },
      ],
    ],
    [
      "a link inside a list item",
      "- Read [the guide](/decks/42) first",
      [
        {
          kind: "list",
          ordered: false,
          items: [
            [text("Read "), sameSite("the guide", "/decks/42"), text(" first")],
          ],
        },
      ],
    ],
  ])("parses %s", (_case, description, blocks) => {
    expect(parsePrimer(description)).toEqual(blocks);
  });

  it("parses a very long primer in one pass, one block per line", () => {
    const lines = Array.from(
      { length: 20_000 },
      (_, index) => `## Section ${index}`
    );

    const blocks = parsePrimer(lines.join("\n\n"));

    expect(blocks).toHaveLength(20_000);
    expect(blocks[19_999]).toMatchObject({
      kind: "heading",
      id: "primer-section-19999",
    });
  });

  it("keeps a line of 100 000 unclosed brackets as one text run", () => {
    const brackets = "[".repeat(100_000);

    expect(parseInline(brackets)).toEqual([text(brackets)]);
  });
});

describe("parsePrimer headings", () => {
  it("gives headings with the same text ids of their own, the first one keeping its id", () => {
    const headings = primerHeadings(
      parsePrimer("## Ramp\n## Ramp\n### Défense\n## Defense\n## 除去\n## 除去")
    );

    expect(headings.map(({ id }) => id)).toEqual([
      "primer-ramp",
      "primer-ramp-2",
      "primer-defense",
      "primer-defense-2",
      "primer-section",
      "primer-section-2",
    ]);
  });

  it("takes a closing {t=…} out of the heading and its id, and keeps its seconds", () => {
    expect(parsePrimer("## Combo with [[Sol Ring]] {t=1:02:03}")).toEqual([
      {
        kind: "heading",
        level: 2,
        id: "primer-combo-with-sol-ring",
        text: "Combo with [[Sol Ring]]",
        startSeconds: 3723,
        content: [text("Combo with "), card("Sol Ring")],
      },
    ]);
  });

  it("keeps a {t=…} that is no time in the heading's words", () => {
    expect(primerHeadings(parsePrimer("## Turn {t=four}"))).toMatchObject([
      { text: "Turn {t=four}", startSeconds: null },
    ]);
  });
});

describe("parsePrimer videos", () => {
  const video = (caption: string | null, startSeconds = 0): PrimerBlock => ({
    kind: "video",
    video: { host: "youtube", id: "dQw4w9WgXcQ", startSeconds },
    caption,
  });

  it.each<[string, string, readonly PrimerBlock[]]>([
    [
      "an address alone on its line",
      "https://youtu.be/dQw4w9WgXcQ",
      [video(null)],
    ],
    [
      "a link alone on its line, its label as the caption",
      "[Piloting the deck](https://youtu.be/dQw4w9WgXcQ?t=30)",
      [video("Piloting the deck", 30)],
    ],
    [
      "a video between two lines of text",
      "Before.\n  https://youtu.be/dQw4w9WgXcQ  \nAfter.",
      [paragraph(text("Before.")), video(null), paragraph(text("After."))],
    ],
    [
      "an address within a sentence as text",
      "See https://youtu.be/dQw4w9WgXcQ",
      [paragraph(text("See https://youtu.be/dQw4w9WgXcQ"))],
    ],
    [
      "a link within a sentence as a link",
      "[This](https://youtu.be/dQw4w9WgXcQ).",
      [paragraph(external("This", "https://youtu.be/dQw4w9WgXcQ"), text("."))],
    ],
    [
      "a video of another host as the link it is",
      "[Piloting](https://vimeo.com/76979871)",
      [paragraph(external("Piloting", "https://vimeo.com/76979871"))],
    ],
    [
      "an iframe as literal text",
      '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>',
      [
        paragraph(
          text(
            '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>'
          )
        ),
      ],
    ],
  ])("parses %s", (_case, description, blocks) => {
    expect(parsePrimer(description)).toEqual(blocks);
  });
});

describe("parsePrimer links", () => {
  it.each<[string, string, readonly PrimerInline[]]>([
    [
      "an https URL as an external link",
      "Read [the guide](https://example.com/guide).",
      [
        text("Read "),
        external("the guide", "https://example.com/guide"),
        text("."),
      ],
    ],
    [
      "an upper-case HTTP URL as an external link at its canonical address",
      "Read [the guide](HTTP://EXAMPLE.COM/GUIDE).",
      [
        text("Read "),
        external("the guide", "http://example.com/GUIDE"),
        text("."),
      ],
    ],
    [
      "a protocol-relative URL as an external link to the host it names",
      "Read [the guide](//evil.example/phish).",
      [
        text("Read "),
        external("the guide", "https://evil.example/phish"),
        text("."),
      ],
    ],
    [
      "a site path as a same-site link",
      "Write [here](/decks/42).",
      [text("Write "), sameSite("here", "/decks/42"), text(".")],
    ],
    [
      "a fragment as a same-site link",
      "See [the plan](#primer-game-plan).",
      [text("See "), sameSite("the plan", "#primer-game-plan"), text(".")],
    ],
    [
      "a javascript: URL as a refused link, its first ) ending the destination",
      "See [the trick](javascript:alert(1)) now.",
      [text("See "), refused("the trick"), text(") now.")],
    ],
    [
      "a javascript: URL in capitals as a refused link",
      "See [the trick](JavaScript:alert(1)) now.",
      [text("See "), refused("the trick"), text(") now.")],
    ],
    [
      "a mailto: address as a refused link",
      "Mail [the owner](mailto:owner@example.com).",
      [text("Mail "), refused("the owner"), text(".")],
    ],
    [
      "a data: URL as a refused link",
      "[hi](data:text/html,<b>hi</b>)",
      [refused("hi")],
    ],
    [
      "two links in a row, and a bracket inside a label",
      "Before [[nested](https://example.com/a)[next](/decks) after",
      [
        text("Before "),
        external("[nested", "https://example.com/a"),
        sameSite("next", "/decks"),
        text(" after"),
      ],
    ],
    [
      "a destination with a space as text",
      "Read [the guide](https://example.com/a b).",
      [text("Read [the guide](https://example.com/a b).")],
    ],
    [
      "a destination starting with a space as text",
      "See [the trick]( javascript:alert(1)) now.",
      [text("See [the trick]( javascript:alert(1)) now.")],
    ],
    [
      "a destination ended by its first closing parenthesis",
      "Read [the wiki](https://example.com/Combo_(cards)) today.",
      [
        text("Read "),
        external("the wiki", "https://example.com/Combo_(cards"),
        text(") today."),
      ],
    ],
    [
      "an empty label as text",
      "See [](https://example.com).",
      [text("See [](https://example.com).")],
    ],
    ["an empty destination as text", "See [here]().", [text("See [here]().")]],
    [
      "an unclosed label as text",
      "See [here](https://example.com",
      [text("See [here](https://example.com")],
    ],
    ["an empty line as no nodes", "", []],
  ])("parses %s", (_case, line, nodes) => {
    expect(parseInline(line)).toEqual(nodes);
  });
});

describe("primerHeadingId", () => {
  it.each([
    ["Game plan", "primer-game-plan"],
    ["Défense & Contrôle", "primer-defense-controle"],
    [
      "See [the guide](https://example.com)",
      "primer-see-the-guide-https-example-com",
    ],
    ["ドラゴン", "primer-section"],
    ["", "primer-section"],
    ["Phase Ⅱ", "primer-phase-ii"],
    ["Ramp²", "primer-ramp2"],
    ["Le cœur du deck", "primer-le-coeur-du-deck"],
    ["ŒUVRE & Æther", "primer-oeuvre-aether"],
  ])("gives %j the id %s", (heading, id) => {
    expect(primerHeadingId(heading)).toBe(id);
  });
});

describe("keyPrimerSiblings", () => {
  const listItems = (description: string) => {
    const [block] = parsePrimer(description);
    return block?.kind === "list" ? block.items : [];
  };
  const itemKeys = (description: string) =>
    keyPrimerSiblings(listItems(description), primerInlineText).map(
      ({ key }) => key
    );

  it("gives two list items with the same text distinct keys", () => {
    expect(itemKeys("- Ramp\n- Ramp\n- Draw")).toEqual([
      "Ramp#1",
      "Ramp#2",
      "Draw#1",
    ]);
  });

  it("keeps an item's key when another item is inserted before it", () => {
    const [draw] = itemKeys("- Draw");
    const [, drawAfterRamp] = itemKeys("- Ramp\n- Draw");

    expect(drawAfterRamp).toBe(draw);
  });

  it("keys two links with the same label in one line apart, and keeps each node", () => {
    const nodes = parseInline("[guide](/a) or [guide](/b)");

    const keyed = keyPrimerSiblings(nodes, (node) => primerInlineText([node]));

    expect(keyed.map(({ key }) => key)).toEqual([
      "guide#1",
      " or #1",
      "guide#2",
    ]);
    expect(keyed.map(({ node }) => node)).toEqual(nodes);
  });

  it("reads a run of inline nodes as its text runs and link labels", () => {
    expect(
      primerInlineText(parseInline("See [the guide](https://example.com) now"))
    ).toBe("See the guide now");
  });

  it("reads a card mention as the card's name, without brackets or set code", () => {
    expect(primerInlineText(parseInline("Keep [[Sol Ring|C21]] up"))).toBe(
      "Keep Sol Ring up"
    );
  });
});

describe("parseInline card mentions", () => {
  it("parses [[Sol Ring]] as a card mention, and [[Sol Ring|C21]] keeps the set code", () => {
    expect(parseInline("Keep [[Sol Ring]] or [[Sol Ring|C21]].")).toEqual([
      text("Keep "),
      card("Sol Ring"),
      text(" or "),
      card("Sol Ring", "C21"),
      text("."),
    ]);
  });

  it.each<[string, string, readonly PrimerInline[]]>([
    [
      "the name and set code trimmed",
      "[[  Sol Ring | c21 ]]",
      [card("Sol Ring", "c21")],
    ],
    ["an empty set code as none", "[[Sol Ring|]]", [card("Sol Ring")]],
    [
      "a blank name as text",
      "[[  ]] and [[|C21]]",
      [text("[[  ]] and [[|C21]]")],
    ],
    ["a single bracket pair as text", "[Sol Ring]", [text("[Sol Ring]")]],
    ["an unclosed mention as text", "[[Sol Ring]", [text("[[Sol Ring]")]],
    [
      "a second pipe as text",
      "[[Sol Ring|C21|x]]",
      [text("[[Sol Ring|C21|x]]")],
    ],
    [
      "markup inside a mention as the name, never as HTML",
      '[[<img src=x onerror="alert(1)">]]',
      [card('<img src=x onerror="alert(1)">')],
    ],
    [
      "a javascript: string inside a mention as the name, never as a link",
      "[[javascript:alert(1)]]",
      [card("javascript:alert(1)")],
    ],
    [
      "a mention beside a link, each its own node",
      "[[Sol Ring]] then [guide](/decks)",
      [card("Sol Ring"), text(" then "), sameSite("guide", "/decks")],
    ],
    [
      "a mention followed by a destination: the mention, then the rest as text",
      "[[Sol Ring]](https://example.com)",
      [card("Sol Ring"), text("(https://example.com)")],
    ],
    [
      "a double-faced card's full name",
      "[[Delver of Secrets // Insectile Aberration]]",
      [card("Delver of Secrets // Insectile Aberration")],
    ],
  ])("parses %s", (_case, line, nodes) => {
    expect(parseInline(line)).toEqual(nodes);
  });

  it("keeps a line of 100 000 opening mentions as one text run", () => {
    const openings = "[[a".repeat(100_000);

    expect(parseInline(openings)).toEqual([text(openings)]);
  });
});

describe("primerHeadings", () => {
  it("lists the headings in document order and nothing else", () => {
    const blocks = parsePrimer(
      "## Ramp\n\nEarly.\n\n- Sol Ring\n\n### Late\n\nWin."
    );

    expect(primerHeadings(blocks).map((heading) => heading.id)).toEqual([
      "primer-ramp",
      "primer-late",
    ]);
  });
});
