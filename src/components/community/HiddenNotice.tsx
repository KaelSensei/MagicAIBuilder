"use client";
/**
 * Tells an author that a moderator hid what they wrote, and why, beside the
 * item itself (I-38 requirement 3.3).
 *
 * Community context (ui). Its page mounts it only for the author of a hidden
 * item. The words stand at once; the reasons and the code that reads them are
 * loaded apart, because hardly any reader needs them and the public pages have
 * no room for them in their first load.
 *
 * @module components/community/HiddenNotice
 */
import { EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { OnDemandLoadStatus } from "@/components/ui/OnDemandLoadStatus";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { ModeratedTarget } from "@/lib/community/moderation/decision-contract";

/** The reasons' code, in a chunk of its own. */
const hidingReasonsCode = onDemandPart("HidingReasons", () =>
  import("./HidingReasons").then((module) => module.HidingReasons)
);

/** The notice, for the author of the hidden `target`. */
export function HiddenNotice({ target }: { readonly target: ModeratedTarget }) {
  const t = useTranslations("deck.hiddenContent");
  const reasons = useOnDemandPart(hidingReasonsCode, true);
  return (
    <div
      role="note"
      className="space-y-1 rounded-lg border border-[var(--tone-warning-border)] bg-[var(--tone-warning-fill)] px-3 py-2 text-sm text-[var(--text-primary)]"
    >
      <p className="flex items-center gap-2 font-medium">
        <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t(`notice.${target.type}`)}
      </p>
      {reasons.status === "ready" ? (
        <reasons.value target={target} />
      ) : (
        <OnDemandLoadStatus status={reasons.status} />
      )}
    </div>
  );
}
