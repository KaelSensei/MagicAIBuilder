import type { CSSProperties, ReactNode } from "react";
import type { FIVE_COLORS } from "@/lib/mana/colors";

/**
 * The drawing every 1200×630 link image shares: a public deck, an official
 * precon, a precon line and the site's own.
 *
 * `next/og` lays this out with Satori, not a browser: styles are inline, every
 * element with more than one child needs `display: flex`, and only the bundled
 * regular Noto Sans face is available, so hierarchy comes from size and colour
 * rather than weight.
 *
 * @module components/og/SocialImage
 */

/** The dark theme of `globals.css`: Satori reads no CSS variable, so the values are repeated. */
const INK = {
  background: "#0e0f10",
  text: "#eceded",
  muted: "#a1a4aa",
} as const;

type PipColor = (typeof FIVE_COLORS)[number] | "C";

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
 * A muted line under the name. A chat app shows the image at a third of
 * its width, so 32 px is the smallest text that stays readable there.
 */
const DETAIL_LINE: CSSProperties = {
  ...SINGLE_LINE,
  fontSize: 32,
  color: INK.muted,
};

/** The same line, for a text worth a second one before it is cut. */
const DETAIL_TWO_LINES: CSSProperties = {
  display: "block",
  lineClamp: 2,
  wordBreak: "break-word",
  fontSize: DETAIL_LINE.fontSize,
  color: DETAIL_LINE.color,
};

/** A muted line under the name. */
export interface SocialImageDetail {
  readonly text: string;
  /** How many lines it may fill before it is cut; one unless said. */
  readonly lines?: 2;
}

/** What a link image says of its subject. */
export interface SocialImageProps {
  /** Printed large, on two lines at most. */
  readonly name: string;
  /** Its colours, in WUBRG order. Empty for a colourless subject. */
  readonly colorIdentity: readonly (typeof FIVE_COLORS)[number][];
  /** The muted lines under the name, each cut on its own. */
  readonly details: readonly SocialImageDetail[];
}

/**
 * The image of one named subject: the site's name, the subject's colours, its
 * name and the facts under it.
 */
export function SocialImage({
  name,
  colorIdentity,
  details,
}: SocialImageProps) {
  const pips: readonly PipColor[] =
    colorIdentity.length > 0 ? colorIdentity : ["C"];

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
          {name}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {details.map(({ text, lines }) => (
            <div
              key={text}
              style={lines === 2 ? DETAIL_TWO_LINES : DETAIL_LINE}
            >
              {text}
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
}

/**
 * The image served when there is no subject to show, a private or missing deck
 * for one: the site's name and nothing else.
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

/** Background and padding shared by every image. */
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

/** One colour of the subject's identity, lettered. */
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
