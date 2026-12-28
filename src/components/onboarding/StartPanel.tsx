"use client";
/**
 * The first-run panel of an empty deck: the ways to put cards in it.
 *
 * Identity (`components/onboarding`), rendered by the builder in the place of
 * the empty card list, so it covers nothing and moves nothing when it goes
 * (I-39 functional requirements 3.1 and 3.2). It takes no focus of its own.
 * The builder owns the search and the import; a sample opens through
 * `useOpenSampleDeck`.
 *
 * @module onboarding/StartPanel
 */
import { useId } from "react";
import { useFormatter, useTranslations } from "next-intl";
import {
  ChevronRight,
  Layers,
  Search,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";
import { HelpLink } from "@/components/help/HelpLink";
import { DIALOG_CLOSE_TARGET } from "@/components/ui/dialog-layout";
import { focusRingClassName } from "@/components/ui/focus";
import { cn } from "@/components/ui/utils";
import { useOpenSampleDeck } from "@/hooks/useOpenSampleDeck";
import { SAMPLE_DECKS } from "@/lib/onboarding/sample-decks";
import { FOUNDATIONS_COMMANDER } from "@/lib/precon/foundations-commander/product";

/** What the builder tells the panel, and what it does on each action. */
export interface StartPanelProps {
  /** The deck's format has a commander, so the first step is to choose one. */
  readonly leadsWithCommander: boolean;
  /** Opens the card search, on commanders when the format has one. */
  readonly onSearch: () => void;
  readonly onImport: () => void;
  /** A sample took this deck's place, or another deck opened for it. */
  readonly onSampleOpened: () => void;
  readonly onDismiss: () => void;
}

interface StartActionProps {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly hint: string;
  readonly onClick: () => void;
}

/** One way to start: a full-width row, named by its title and described by its hint. */
function StartAction({ icon: Icon, title, hint, onClick }: StartActionProps) {
  const id = useId();
  return (
    <button
      type="button"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-hint`}
      onClick={onClick}
      className={cn(
        "flex min-h-14 w-full items-center gap-3 px-1 py-3 text-left transition-colors hover:bg-[var(--surface-hover)]",
        focusRingClassName
      )}
    >
      <Icon
        className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1">
        <span
          id={`${id}-title`}
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          {title}
        </span>
        <span
          id={`${id}-hint`}
          className="block text-[0.8125rem] text-[var(--text-secondary)]"
        >
          {hint}
        </span>
      </span>
      <ChevronRight
        className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
        aria-hidden="true"
      />
    </button>
  );
}

/** The panel, a named region with its dismiss button and its actions. */
export function StartPanel({
  leadsWithCommander,
  onSearch,
  onImport,
  onSampleOpened,
  onDismiss,
}: StartPanelProps) {
  const t = useTranslations("onboarding.startPanel");
  const headingId = useId();
  const search = leadsWithCommander ? "chooseCommander" : "searchCards";
  return (
    <section
      aria-labelledby={headingId}
      className="mx-auto w-full max-w-xl max-lg:pb-14 lg:pt-6"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2
            id={headingId}
            className="text-base font-semibold tracking-tight text-[var(--text-primary)]"
          >
            {t("title")}
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {t("description")}
          </p>
        </div>
        <button
          type="button"
          aria-label={t("dismiss")}
          onClick={onDismiss}
          className={cn(
            DIALOG_CLOSE_TARGET,
            "shrink-0 rounded text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]",
            focusRingClassName
          )}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-4 divide-y divide-[var(--line)] border-y border-[var(--line)]">
        <StartAction
          icon={Search}
          title={t(`${search}.title`)}
          hint={t(`${search}.hint`)}
          onClick={onSearch}
        />
        <StartAction
          icon={Upload}
          title={t("importList.title")}
          hint={t("importList.hint")}
          onClick={onImport}
        />
        <SampleActions onOpened={onSampleOpened} />
      </div>
      <HelpLink to="getting-started" className="mt-2 px-1" />
    </section>
  );
}

/** One action per sample deck; each opens its sample in one press. */
function SampleActions({ onOpened }: { readonly onOpened: () => void }) {
  const t = useTranslations("onboarding.sample");
  const format = useFormatter();
  const { openingId, open } = useOpenSampleDeck();
  const released = format.dateTime(
    new Date(FOUNDATIONS_COMMANDER.releaseDate),
    {
      dateStyle: "long",
      timeZone: "UTC",
    }
  );
  return (
    <>
      {SAMPLE_DECKS.map((sample) => (
        <StartAction
          key={sample.id}
          icon={Layers}
          title={
            openingId === sample.id
              ? t("opening")
              : t("open", { name: sample.name })
          }
          hint={t(`hint.${sample.id}`, { released })}
          onClick={() =>
            void open(sample).then((opened) => {
              if (opened) onOpened();
            })
          }
        />
      ))}
    </>
  );
}
