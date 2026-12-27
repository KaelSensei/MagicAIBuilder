"use client";
/**
 * A video in a primer: the author's caption, a play button and the words that say whom it
 * contacts, then the host's player once pressed (I-36 requirement 4.3).
 *
 * Community context (ui), mounted by `PrimerBody`, which holds what was pressed: this block's own
 * button or a heading's time. Until then nothing here asks the host for anything, not even a
 * thumbnail, and the player's code is not loaded either.
 * Not responsible for: which videos are allowed (`lib/community/primer-video`).
 *
 * @module profile/PrimerVideoBlock
 */
import { useEffect, useId, useRef } from "react";
import { useTranslations } from "next-intl";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { OnDemandLoadStatus } from "@/components/ui/OnDemandLoadStatus";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import {
  onDemandPart,
  type OnDemandPart,
  type OnDemandState,
} from "@/lib/async/on-demand-part";
import type { PrimerVideoLine } from "@/lib/community/primer-markdown";
import { formatPrimerTimestamp } from "@/lib/community/primer-timestamp";
import {
  PRIMER_VIDEO_HOST_NAMES,
  primerVideoPageHref,
} from "@/lib/community/primer-video";
import { PRIMER_LINK_CLASS, USER_LINK_REL } from "./PrimerBlocks";
import type { PrimerVideoPlayer } from "./PrimerVideoPlayer";

/** The player's code, which a press loads. */
export type PrimerVideoPlayerCode = OnDemandPart<typeof PrimerVideoPlayer>;

/** The player's code, in a chunk of its own. */
export const primerVideoPlayerCode: PrimerVideoPlayerCode = onDemandPart(
  "PrimerVideoPlayer",
  () => import("./PrimerVideoPlayer").then((module) => module.PrimerVideoPlayer)
);

/** One press that starts a video. */
export interface PrimerVideoPress {
  readonly startSeconds: number;
  /** The video's own button, or the time of a heading elsewhere on the page. */
  readonly from: "video" | "heading";
  /** Counts the presses, so that the same time pressed again starts again. */
  readonly count: number;
}

interface PrimerVideoBlockProps {
  readonly block: PrimerVideoLine;
  /** The last press on this video, or `null` before the first. */
  readonly press: PrimerVideoPress | null;
  readonly onPlay: () => void;
  readonly playerCode: PrimerVideoPlayerCode;
}

/** The play button and what pressing it means, until the player takes their place. */
function PlayPrompt({
  host,
  nameId,
  onPlay,
  loadStatus,
}: {
  readonly host: string;
  /** The element that names the video, which describes the button. */
  readonly nameId: string;
  readonly onPlay: () => void;
  readonly loadStatus: OnDemandState<unknown>["status"];
}) {
  const t = useTranslations("deck.description.video");
  const noticeId = useId();
  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        onClick={onPlay}
        aria-describedby={`${nameId} ${noticeId}`}
        className="min-h-11"
      >
        <Play className="h-4 w-4" aria-hidden="true" />
        {t("play")}
      </Button>
      <p id={noticeId} className="text-xs">
        {t("notice", { host })}
      </p>
      <OnDemandLoadStatus status={loadStatus} />
    </div>
  );
}

/** The block; its accessible name is the author's caption, or the host's name without one. */
export function PrimerVideoBlock({
  block: { video, caption },
  press,
  onPlay,
  playerCode,
}: PrimerVideoBlockProps) {
  const t = useTranslations("deck.description.video");
  const figureRef = useRef<HTMLElement>(null);
  const nameId = useId();
  const player = useOnDemandPart(playerCode, false);
  const host = PRIMER_VIDEO_HOST_NAMES[video.host];
  const name = caption ?? t("untitled", { host });

  // On every press, so that one after a failed load tries again.
  useEffect(() => {
    if (press !== null) void playerCode.load();
  }, [press, playerCode]);

  // Once at the press, for the words of a load that takes time or fails, and once more when the
  // player, taller than the button it replaces, has arrived.
  const Player = player.status === "ready" ? player.value : null;
  const hasPlayer = Player !== null;
  useEffect(() => {
    if (press?.from === "heading") {
      figureRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [press, hasPlayer]);

  return (
    <figure
      ref={figureRef}
      aria-labelledby={nameId}
      className="my-4 scroll-mt-20 space-y-3 rounded-[var(--lumen-radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-3 text-sm text-[var(--text-secondary)]"
    >
      {press !== null && Player !== null ? (
        <Player
          key={press.count}
          video={video}
          startSeconds={press.startSeconds}
          title={name}
          takesFocus={press.from === "video"}
        />
      ) : (
        <PlayPrompt
          host={host}
          nameId={nameId}
          onPlay={onPlay}
          loadStatus={press === null ? "idle" : player.status}
        />
      )}
      <figcaption className="flex flex-wrap items-center gap-x-3">
        <span
          id={nameId}
          className="wrap-anywhere font-medium text-[var(--text-primary)]"
        >
          {name}
        </span>
        <OutboundLink
          href={primerVideoPageHref(video)}
          rel={USER_LINK_REL}
          className={`${PRIMER_LINK_CLASS} inline-flex min-h-11 items-center`}
        >
          {t("openPage", { host })}
        </OutboundLink>
      </figcaption>
      <output className="sr-only">
        {press?.from === "heading"
          ? t("opensAt", {
              host,
              time: formatPrimerTimestamp(press.startSeconds),
            })
          : null}
      </output>
    </figure>
  );
}
