/**
 * Opens a sample deck as the player's own (I-39 requirements 1.2, 4.2, 4.3).
 *
 * Identity (first run). It names the sealed list of each sample; the opening
 * is the one of every precon (`precon/open-working-copy.ts`). Loaded on the
 * press, with the lists (`useOpenSampleDeck`).
 *
 * @module onboarding/open-sample-deck
 */
import { CALLING_ALL_ANGELS } from "@/lib/precon/foundations-commander/calling-all-angels";
import {
  cardLinesOf,
  type SealedList,
} from "@/lib/precon/foundations-commander/sealed-list";
import { TRAMPLESAURUS_REX } from "@/lib/precon/foundations-commander/tramplesaurus-rex";
import {
  openWorkingCopy,
  type OpenWorkingCopyOutcome,
  type OpenWorkingCopyRequest,
} from "@/lib/precon/open-working-copy";
import type { SampleDeckId } from "./sample-decks";

const LISTS: Readonly<Record<SampleDeckId, SealedList>> = {
  "calling-all-angels": CALLING_ALL_ANGELS,
  "tramplesaurus-rex": TRAMPLESAURUS_REX,
};

/** Which sample to open, for whom, and how to label it. */
export interface OpenSampleDeckRequest extends Omit<
  OpenWorkingCopyRequest,
  "list"
> {
  readonly id: SampleDeckId;
}

/** Opens the sample's list as a working copy. Never throws. */
export function openSampleDeck({
  id,
  ...request
}: OpenSampleDeckRequest): Promise<OpenWorkingCopyOutcome> {
  return openWorkingCopy({ ...request, list: cardLinesOf(LISTS[id]) });
}
