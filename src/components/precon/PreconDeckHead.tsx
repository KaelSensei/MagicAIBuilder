"use client";
/**
 * The top of one deck in the comparison: its name, its face commander, the way
 * to its sealed list and the "Focus this deck" switch.
 *
 * @module precon/PreconDeckHead
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import type { PreconColumn } from "@/lib/deck/precon-comparison";
import type { FaceCommander } from "@/lib/precon/line-comparison";
import { preconAnchorId } from "./precon-anchor";

/** What the head of one deck shows, and how the page focuses it. */
export interface PreconDeckHeadProps {
  readonly deck: PreconColumn;
  readonly face: FaceCommander | undefined;
  /** Whether the picture is on screen as the page opens: it then loads first. */
  readonly loadsFirst: boolean;
  readonly isFocused: boolean;
  /** Shows this deck alone, or every deck again; absent when the line has one deck. */
  readonly onToggleFocus?: () => void;
  /** A narrow picture beside the name, for a phone. */
  readonly compact?: boolean;
}

/** One deck's name, picture and links. */
export function PreconDeckHead({
  deck,
  face,
  loadsFirst,
  isFocused,
  onToggleFocus,
  compact = false,
}: PreconDeckHeadProps) {
  const t = useTranslations("precon.comparison");
  return (
    <div className={cn("flex gap-3", !compact && "flex-col")}>
      {face && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={face.imageUri}
          alt={face.name ?? deck.name}
          width={488}
          height={680}
          loading={loadsFirst ? "eager" : "lazy"}
          fetchPriority={loadsFirst ? "high" : undefined}
          className={cn(
            "h-auto rounded-[var(--radius-card)] bg-[var(--surface-elevated)]",
            compact ? "w-28 shrink-0 self-start" : "w-full max-w-44"
          )}
        />
      )}
      <div className="min-w-0 space-y-1 text-sm font-normal">
        <h2 className="text-base font-semibold break-words text-[var(--text-primary)]">
          {deck.name}
        </h2>
        {face?.name && (
          <p className="break-words text-[var(--text-secondary)]">
            {face.name}
          </p>
        )}
        <Link
          href={`/precons#${preconAnchorId(deck)}`}
          aria-label={t("sealedListNamed", { deck: deck.name })}
          className={cn(
            "inline-flex items-center text-[var(--accent-text)] underline underline-offset-2",
            TOUCH_MIN_HEIGHT
          )}
        >
          {t("sealedList")}
        </Link>
        {onToggleFocus && (
          <div>
            <Button
              variant="secondary"
              aria-label={
                isFocused ? undefined : t("focusDeckNamed", { deck: deck.name })
              }
              onClick={onToggleFocus}
              className={cn("px-2.5 py-1.5", TOUCH_MIN_HEIGHT)}
            >
              {t(isFocused ? "showEveryDeck" : "focusDeck")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
