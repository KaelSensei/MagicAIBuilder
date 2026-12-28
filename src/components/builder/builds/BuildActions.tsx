"use client";
/**
 * What a player does with a whole build from its screen: playtest it, promote its changes, make it
 * the main build (I-55 5.1, 5.3, 7.6).
 *
 * Deck building (ui), loaded with `BuildScreen`.
 *
 * @module builder/builds/BuildActions
 */
import type { ComponentProps } from "react";
import { MoveMainButtons } from "./MoveMainButtons";
import { PlaytestBuildButton } from "./PlaytestBuildButton";

/** The buttons, on as many rows as the screen needs. */
export function BuildActions(props: ComponentProps<typeof MoveMainButtons>) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <PlaytestBuildButton address={props.address} />
      <MoveMainButtons {...props} />
    </div>
  );
}
