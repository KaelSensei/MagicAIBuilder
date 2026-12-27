"use client";
/**
 * The button that names the build on screen and opens the deck's builds (I-55 3.1).
 *
 * Deck building (ui). Over the main build's cards, so in the builder's first load: the dialog arrives in a
 * chunk of its own.
 *
 * @module builder/builds/BuildSwitcher
 */
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";
import { TITLE_ACTION_CLASS } from "@/components/builder/builder-classes";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { cn } from "@/components/ui/utils";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { takeReturnToMain } from "./use-shown-build";

/** The dialog's code, in a chunk of its own. */
export const buildsDialogCode = onDemandPart("BuildsDialog", () =>
  import("./BuildsDialog").then((module) => module.BuildsDialog)
);

/** Props of {@link BuildSwitcher}. */
export interface BuildSwitcherProps {
  readonly deckId: string;
  /** The build on screen; left out for the main build. */
  readonly shown?: { readonly slug: string; readonly label: string };
}

/** The button, with the dialog it opens. */
export function BuildSwitcher({ deckId, shown }: BuildSwitcherProps) {
  const t = useTranslations("builder.builds");
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const label = shown?.label ?? t("main");
  const isMain = shown === undefined;

  // The button the player pressed left with the build's screen.
  useEffect(() => {
    if (isMain && takeReturnToMain()) button.current?.focus();
  }, [isMain]);

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setIsOpen(true)}
        aria-haspopup="dialog"
        aria-label={isMain ? t("openList", { name: label }) : undefined}
        className={cn(
          TITLE_ACTION_CLASS,
          !isMain && "border border-[var(--line)]"
        )}
      >
        {label}
        <ChevronDown className="h-3 w-3 shrink-0" aria-hidden />
      </button>
      <OnDemandDialog
        part={buildsDialogCode}
        open={isOpen}
        title={t("dialog.title")}
        onClose={() => setIsOpen(false)}
      >
        {(BuildsDialog) => (
          <BuildsDialog
            deckId={deckId}
            shownSlug={shown?.slug ?? null}
            open={isOpen}
            onClose={() => setIsOpen(false)}
          />
        )}
      </OnDemandDialog>
    </>
  );
}
