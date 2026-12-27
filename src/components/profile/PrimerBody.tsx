"use client";
/**
 * A parsed primer on a page with a connection: its blocks, its videos, and the headings whose
 * time starts the first video (I-36 requirement 4.4).
 *
 * Community context (ui), mounted by `PublicDeckPrimer` and the editor's `DeckPrimerPreview`, so
 * both show the same thing. It holds the presses because a heading and the video it starts stand
 * apart in the text.
 * Not responsible for: text, lists and links (`PrimerBlocks`), which the offline copy renders
 * without this file: a video there is a link.
 *
 * @module profile/PrimerBody
 */
import { useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { PrimerCardIndex } from "@/lib/community/primer-card-links";
import {
  keyPrimerBlocks,
  type PrimerBlock,
} from "@/lib/community/primer-markdown";
import { formatPrimerTimestamp } from "@/lib/community/primer-timestamp";
import {
  PRIMER_VIDEO_HOST_NAMES,
  type PrimerVideo,
} from "@/lib/community/primer-video";
import { PrimerBlockView } from "./PrimerBlocks";
import {
  PrimerVideoBlock,
  primerVideoPlayerCode,
  type PrimerVideoPlayerCode,
  type PrimerVideoPress,
} from "./PrimerVideoBlock";

/** Starts the first video at a heading's time, and names the host that press contacts. */
function WatchFromButton({
  host,
  startSeconds,
  onPress,
}: {
  readonly host: PrimerVideo["host"];
  readonly startSeconds: number;
  readonly onPress: () => void;
}) {
  const t = useTranslations("deck.description.video");
  return (
    <Button
      type="button"
      variant="secondary"
      onClick={onPress}
      className="mb-2 min-h-11"
    >
      <Play className="h-4 w-4" aria-hidden="true" />
      {t("watchFrom", {
        host: PRIMER_VIDEO_HOST_NAMES[host],
        time: formatPrimerTimestamp(startSeconds),
      })}
    </Button>
  );
}

const NO_PRESSES: ReadonlyMap<string, PrimerVideoPress> = new Map();

interface PrimerBodyProps {
  readonly blocks: readonly PrimerBlock[];
  /** The deck's cards, which `[[Card Name]]` mentions resolve against. */
  readonly cards: PrimerCardIndex;
  /** The player's code: the site's own, unless a test passes code it controls. */
  readonly playerCode?: PrimerVideoPlayerCode;
}

/** The blocks of a primer, in order; nothing for an empty one. */
export function PrimerBody({
  blocks,
  cards,
  playerCode = primerVideoPlayerCode,
}: PrimerBodyProps): ReactNode {
  const keyed = useMemo(() => keyPrimerBlocks(blocks), [blocks]);
  const [presses, setPresses] = useState(NO_PRESSES);

  const play = (key: string, press: Omit<PrimerVideoPress, "count">) =>
    setPresses((previous) => {
      const count = (previous.get(key)?.count ?? 0) + 1;
      return new Map(previous).set(key, { ...press, count });
    });

  const firstVideo = keyed.flatMap(({ key, node }) =>
    node.kind === "video" ? [{ key, host: node.video.host }] : []
  )[0];

  return keyed.map(({ key, node }) => {
    if (node.kind === "video") {
      const { startSeconds } = node.video;
      return (
        <PrimerVideoBlock
          key={key}
          block={node}
          press={presses.get(key) ?? null}
          onPlay={() => play(key, { startSeconds, from: "video" })}
          playerCode={playerCode}
        />
      );
    }
    const startSeconds = node.kind === "heading" ? node.startSeconds : null;
    if (startSeconds === null || firstVideo === undefined) {
      return <PrimerBlockView key={key} block={node} cards={cards} />;
    }
    return (
      <div key={key} className="mt-5 first:mt-0">
        <PrimerBlockView block={node} cards={cards} />
        <WatchFromButton
          host={firstVideo.host}
          startSeconds={startSeconds}
          onPress={() =>
            play(firstVideo.key, { startSeconds, from: "heading" })
          }
        />
      </div>
    );
  });
}
