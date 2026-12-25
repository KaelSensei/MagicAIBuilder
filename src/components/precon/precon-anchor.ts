/**
 * The address of one precon version inside the catalogue page, which the
 * comparison links to (I-106 requirement 2.3).
 *
 * @module precon/precon-anchor
 */
import type { PreconVersion } from "@/lib/precon/catalogue";

/** @returns the element id of that version's entry on `/precons` */
export function preconAnchorId({
  id,
  version,
}: Pick<PreconVersion, "id" | "version">): string {
  return `${id}-v${version}`;
}
