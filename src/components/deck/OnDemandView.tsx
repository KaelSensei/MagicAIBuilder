"use client";
/**
 * A part of the deck whose code loads on demand and that takes its own place on
 * the page (I-71 slice 7): the stacks, the table or the text of the main deck,
 * the format switch preview, the Rule 0 sheet's form, or the By Set search field.
 *
 * Deck building (ui).
 *
 * @module deck/OnDemandView
 */
import type { ReactNode } from "react";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import type { OnDemandPart } from "@/lib/async/on-demand-part";

interface OnDemandViewProps<Props extends object> {
  readonly code: OnDemandPart<(props: Props) => ReactNode>;
  /** What the view receives once it is there. */
  readonly view: Props;
}

/**
 * The view, or its place while its code is on its way; when the code fails to
 * load, the place says so, with Try again.
 */
export function OnDemandView<Props extends object>({
  code,
  view,
}: OnDemandViewProps<Props>) {
  const content = useOnDemandPart(code, true);
  if (content.status === "ready") return <content.value {...view} />;
  if (content.status === "failed") {
    return <OnDemandFailure onRetry={() => void code.load()} />;
  }
  return <div aria-busy="true" className="min-h-24" />;
}
