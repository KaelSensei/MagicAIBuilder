"use client";
/**
 * The choices an export target's row offers under its buttons (I-50
 * requirement 1.5 and the Destinations table): Cockatrice's, Tabletop
 * Simulator's, the table text's, or none. Each choice belongs to its own row, so a tick changes that
 * target's export alone.
 *
 * Deck interchange, UI. Not responsible for each target's choices
 * (`ExportCockatriceOptions`, `ExportTabletopOptions`,
 * `ExportTableTextOptions`) or for keeping what the player ticked (the export
 * dialog).
 *
 * @module components/deck/ExportTargetOptions
 */
import type { Deck } from "@/lib/deck/types";
import type { ExportOptions, ExportTarget } from "@/lib/deck/export";
import { ExportCockatriceOptions } from "./ExportCockatriceOptions";
import { ExportTableTextOptions } from "./ExportTableTextOptions";
import { ExportTabletopOptions } from "./ExportTabletopOptions";

interface ExportTargetOptionsProps {
  /** The deck the dialog exports. */
  readonly deck: Deck;
  /** The target whose row this is. */
  readonly format: ExportTarget;
  /** The target's display name, as its row shows it. */
  readonly label: string;
  /** The choices ticked so far for this target. */
  readonly options: ExportOptions;
  /** Called with every choice of this target once the player ticks or unticks one. */
  readonly onChange: (options: ExportOptions) => void;
}

/** The target's choices, or nothing for a target that offers none. */
export function ExportTargetOptions({
  deck,
  format,
  label,
  options,
  onChange,
}: ExportTargetOptionsProps) {
  if (format === "cockatrice") {
    return (
      <ExportCockatriceOptions
        deck={deck}
        format={label}
        options={options}
        onChange={onChange}
      />
    );
  }
  if (format === "tts") {
    return (
      <ExportTabletopOptions
        deck={deck}
        format={label}
        options={options}
        onChange={onChange}
      />
    );
  }
  if (format === "tabletext") {
    return (
      <ExportTableTextOptions
        deck={deck}
        format={label}
        options={options}
        onChange={onChange}
      />
    );
  }
  return null;
}
