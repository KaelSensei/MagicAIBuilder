import type { CSSProperties, ReactNode } from "react";
import type { DeckImage, ManaColor } from "@/lib/deck/social-image";
import type { DeckSocialImageLabels } from "./deck-social-image-labels";

/**
 * Markup for the 1200×630 deck image, rendered to PNG by `next/og`.
 *
 * `next/og` lays this out with Satori, not a browser: styles are inline, every
 * element with more than one child needs `display: flex`, and only the bundled
 * regular Noto Sans face is available, so hierarchy comes from size and colour
 * rather than weight.
 */

/** The dark theme of `globals.css`: Satori reads no CSS variable, so the values are repeated. */
const INK = {
  background: "#0e0f10",
  text: "#eceded",
  muted: "#a1a4aa",
} as const;

type PipColor = ManaColor | "C";

/** Fill and letter colour per pip; the letter keeps the colours legible without hue. */
const PIPS: Readonly<
  Record<PipColor, { readonly fill: string; readonly letter: string }>
> = {
  W: { fill: "#f8f6d8", letter: "#1a1a1a" },
  U: { fill: "#0e68ab", letter: "#ffffff" },
  B: { fill: "#2a2a30", letter: "#ffffff" },
  R: { fill: "#d3202a", letter: "#ffffff" },
  G: { fill: "#00733e", letter: "#ffffff" },
  C: { fill: "#9ca3af", letter: "#1a1a1a" },
};

const SINGLE_LINE: CSSProperties = {
  display: "block",
  overflow: "hidden",
  whiteSpace: "nowrap",
  textOverflow: "ellipsis",
};

/**
 * A muted line under the deck's name. A chat app shows the image at a third of
 * its width, so 32 px is the smallest text that stays readable there.
 */
const DETAIL_LINE: CSSProperties = {
  ...SINGLE_LINE,
  fontSize: 32,
  color: INK.muted,
};

/**
 * The image of one public deck.
 *
 * @param props.deck - stored data of a public deck, from `loadPublicDeckImage`
 * @param props.labels - localised text around that data
 */
export function DeckSocialImage({
  deck,
  labels,
}: {
  readonly deck: DeckImage;
  readonly labels: DeckSocialImageLabels;
}) {
  const pips: readonly PipColor[] =
    deck.colorIdentity.length > 0 ? deck.colorIdentity : ["C"];
  // One line each, so a long name is cut on its own line and never pushes the
  // card count, the bracket or another name out of the image.
  const details = [
    deck.commanders.join(" + "),
    labels.byAuthor,
    labels.facts.join(" · "),
    labels.forkedFrom,
  ].filter((line): line is string => Boolean(line));

  return (
    <Frame>
      <div style={{ ...SINGLE_LINE, fontSize: 28, color: INK.text }}>
        MagicAIBuilder
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", gap: 12 }}>
          {pips.map((color) => (
            <Pip key={color} color={color} />
          ))}
        </div>
        <div
          style={{
            display: "block",
            lineClamp: 2,
            // A name without a space would otherwise run out of the image.
            wordBreak: "break-word",
            fontSize: 64,
            lineHeight: 1.15,
            color: INK.text,
          }}
        >
          {deck.name}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {details.map((line) => (
            <div key={line} style={DETAIL_LINE}>
              {line}
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
}

/**
 * The image served for a private, missing or malformed deck: the site's name
 * and nothing about any deck.
 *
 * @param props.tagline - localised description of the site
 */
export function SiteSocialImage({ tagline }: { readonly tagline: string }) {
  return (
    <Frame>
      <div style={{ display: "flex" }} />
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ fontSize: 80, color: INK.text }}>MagicAIBuilder</div>
        <div style={{ fontSize: 36, color: INK.muted }}>{tagline}</div>
      </div>
    </Frame>
  );
}

/** Background and padding shared by both images. */
function Frame({ children }: { readonly children: ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "56px 64px 64px",
        backgroundColor: INK.background,
        fontFamily: "sans-serif",
      }}
    >
      {children}
    </div>
  );
}

/** One colour of the deck's identity, lettered. */
function Pip({ color }: { readonly color: PipColor }) {
  const { fill, letter } = PIPS[color];
  return (
    <div
      style={{
        width: 48,
        height: 48,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 24,
        backgroundColor: fill,
        border: "2px solid rgba(255,255,255,0.25)",
        color: letter,
        fontSize: 26,
      }}
    >
      {color}
    </div>
  );
}
