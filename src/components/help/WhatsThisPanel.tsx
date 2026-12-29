"use client";
/**
 * The "What's this" panel at the top of a feature area's page (I-64
 * requirements 5.2 and 5.3): one line that opens on a press, and a button that
 * hides it for good.
 *
 * Site context, ui. It opens by itself never, covers nothing and takes no focus
 * when it arrives (5.4). It moves nothing either: until the account has said
 * whether the panel was dismissed, its place is kept, empty, and a place kept
 * is not taken back before the next visit.
 *
 * @module components/help/WhatsThisPanel
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight, X } from "lucide-react";
import { focusRingClassName } from "@/components/ui/focus";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useDismissedPanels, useHelpPanelChanges } from "@/hooks/useHelpPanels";
import { Link } from "@/i18n/navigation";
import type { HelpPanelId } from "@/lib/help/help-panels";
import { HelpLink, type HelpTarget } from "./HelpLink";

/** The help page each panel leads to. */
const READ_MORE: Readonly<Record<HelpPanelId, HelpTarget>> = {
  "api-keys": "your-account",
  collection: "cards-you-own",
};

interface WhatsThisPanelProps {
  readonly panel: HelpPanelId;
  /** What the page's server read of the account; left out when it did not. */
  readonly dismissed?: readonly HelpPanelId[] | null;
}

/** The panel, its place while nobody knows, or nothing once dismissed. */
export function WhatsThisPanel({
  panel,
  dismissed: known,
}: WhatsThisPanelProps) {
  const dismissed = useDismissedPanels(known);
  const { dismiss } = useHelpPanelChanges();
  const [isPlaceKept] = useState(dismissed === undefined);
  const [isDismissedNow, setIsDismissedNow] = useState(false);

  if (isDismissedNow) return <DismissedNote />;
  const isShown = dismissed !== undefined && !dismissed.includes(panel);
  if (!isShown && !isPlaceKept) return null;
  return (
    <Panel
      panel={panel}
      isShown={isShown}
      onDismiss={() => {
        setIsDismissedNow(true);
        void dismiss(panel);
      }}
    />
  );
}

function Panel({
  panel,
  isShown,
  onDismiss,
}: {
  readonly panel: HelpPanelId;
  readonly isShown: boolean;
  readonly onDismiss: () => void;
}) {
  const t = useTranslations("help.panel");
  return (
    <div
      data-help-panel={panel}
      // Invisible is also out of reach of the keyboard and of a screen reader.
      className={cn(
        "flex items-start gap-2 text-sm text-[var(--text-secondary)]",
        !isShown && "invisible"
      )}
    >
      <details className="group min-w-0 flex-1">
        <summary
          className={cn(
            "flex min-h-8 w-fit cursor-pointer list-none items-center gap-1.5 rounded hover:text-[var(--text-primary)] [&::-webkit-details-marker]:hidden",
            TOUCH_MIN_HEIGHT,
            focusRingClassName
          )}
        >
          <ChevronRight
            className="h-4 w-4 shrink-0 group-open:rotate-90"
            aria-hidden="true"
          />
          {t(`${panel}.title`)}
        </summary>
        <div className="max-w-prose space-y-1 pb-2 pl-5.5">
          <p>{t(`${panel}.text`)}</p>
          <HelpLink to={READ_MORE[panel]} />
        </div>
      </details>
      <button
        type="button"
        aria-label={t("dismiss")}
        onClick={onDismiss}
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]",
          TOUCH_MIN_HEIGHT,
          TOUCH_MIN_WIDTH,
          focusRingClassName
        )}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/** The words of the note that lead to where the panels are shown again. */
const accountLink = (words: ReactNode) => (
  <Link
    href="/settings/account"
    className="underline underline-offset-2 hover:text-[var(--text-primary)]"
  >
    {words}
  </Link>
);

/** Says where the panels come back, and takes the focus of the button that left. */
function DismissedNote() {
  const t = useTranslations("help.panel");
  const note = useRef<HTMLOutputElement>(null);
  useEffect(() => note.current?.focus({ preventScroll: true }), []);
  return (
    <output
      ref={note}
      tabIndex={-1}
      className="block py-1.5 text-sm text-[var(--text-secondary)] outline-none"
    >
      {t.rich("dismissed", { account: accountLink })}
    </output>
  );
}
