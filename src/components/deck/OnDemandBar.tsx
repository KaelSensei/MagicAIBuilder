"use client";
/**
 * A bar of the main zone's toolbar whose code loads on demand (I-71 slice 7):
 * the in-deck filter, or the selection of several cards.
 *
 * Deck building (ui).
 *
 * @module deck/OnDemandBar
 */
import type { ReactNode } from "react";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import type { OnDemandState } from "@/lib/async/on-demand-part";

interface OnDemandBarProps<Props extends object> {
  readonly code: OnDemandState<(props: Props) => ReactNode>;
  readonly onRetry: () => void;
  /** What the bar receives once it is there. */
  readonly bar: Props;
}

/** The bar once its code is here, or the way to ask for it again. */
export function OnDemandBar<Props extends object>({
  code,
  onRetry,
  bar,
}: OnDemandBarProps<Props>) {
  if (code.status === "ready") return <code.value {...bar} />;
  if (code.status !== "failed") return null;
  return (
    <div className="border-b border-[var(--line)] px-3 py-2">
      <OnDemandFailure onRetry={onRetry} />
    </div>
  );
}
