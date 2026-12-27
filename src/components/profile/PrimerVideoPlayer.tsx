"use client";
/**
 * The host's player for one primer video, in a frame: the only part of the site that contacts
 * YouTube or Twitch, so it is mounted after a press and never before.
 *
 * Community context (ui), loaded on demand by `PrimerVideoBlock`. A press at another time mounts
 * it anew with that time in its address, which moves the video without any script of the host's.
 * Not responsible for: the words that say who is contacted (`PrimerVideoBlock`).
 *
 * @module profile/PrimerVideoPlayer
 */
import { useEffect, useRef } from "react";
import { cn } from "@/components/ui/utils";
import type { PrimerVideo } from "@/lib/community/primer-video";
import { primerVideoPlayerSrc } from "@/lib/community/primer-video-player";

interface PrimerVideoPlayerProps {
  readonly video: PrimerVideo;
  readonly startSeconds: number;
  /** The frame's accessible name. */
  readonly title: string;
  /** Whether the frame replaces the button the reader pressed, and takes over its focus. */
  readonly takesFocus: boolean;
}

/**
 * The frame, 16:9 at the width of the text. Twitch asks for at least 400 by 300 px
 * (https://dev.twitch.tv/docs/embed/video-and-clips/, read 2026-12-27), so on a narrower screen
 * its player keeps that size and scrolls sideways inside its own box.
 */
export function PrimerVideoPlayer({
  video,
  startSeconds,
  title,
  takesFocus,
}: PrimerVideoPlayerProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    // The pressed button has just left the page, which drops focus to the body. A reader who
    // moved on while the code loaded keeps their place.
    if (takesFocus && document.activeElement === document.body) {
      frameRef.current?.focus();
    }
  }, [takesFocus]);

  return (
    <div className="overflow-x-auto">
      <iframe
        ref={frameRef}
        src={primerVideoPlayerSrc(video, {
          startSeconds,
          siteHost: globalThis.location.hostname,
        })}
        title={title}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        // The host learns which site shows the video, which YouTube and Twitch check, not which deck.
        referrerPolicy="strict-origin-when-cross-origin"
        className={cn(
          "block aspect-video w-full border-0",
          video.host === "twitch" && "min-h-[300px] min-w-[400px]"
        )}
      />
    </div>
  );
}
