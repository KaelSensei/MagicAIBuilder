"use client";
/**
 * Lazy entry to the format switch preview (I-42 requirement 4.2, I-71 slice 7).
 *
 * Deck building (ui). `DeckFormatPicker` renders it once the player picks another format, so the
 * preview and the checks behind it (`lib/deck/format-switch`) stay out of the builder's first load
 * (`perf-budgets.json`). The switch is confirmed in the preview only: without its code nothing is
 * saved, and picking the deck's own format again takes the choice back.
 *
 * @module deck/FormatSwitchPreviewSlot
 */
import { OnDemandView } from "@/components/deck/OnDemandView";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type {
  FormatSwitchPreview,
  FormatSwitchPreviewProps,
} from "./FormatSwitchPreview";

/** The preview's code, in a chunk of its own. */
export const formatSwitchPreviewCode = onDemandPart("FormatSwitchPreview", () =>
  import("./FormatSwitchPreview").then((module) => module.FormatSwitchPreview)
);

interface FormatSwitchPreviewSlotProps extends FormatSwitchPreviewProps {
  /** The code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof FormatSwitchPreview>;
}

/** The preview once its code is here; its place until then. */
export function FormatSwitchPreviewSlot({
  code = formatSwitchPreviewCode,
  ...view
}: FormatSwitchPreviewSlotProps) {
  return <OnDemandView code={code} view={view} />;
}
