"use client";
/**
 * The differences between two lists of a deck: the main build, its builds and its saved versions
 * (I-55 3.6 to 3.8).
 *
 * Deck building (ui), loaded on demand by `CompareBuildsSlot`. The dialog keeps one height and the
 * controls stay over the cards, so nothing moves when a list arrives.
 *
 * @module builder/builds/CompareBuildsDialog
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/components/ui/utils";
import { ListComparison } from "./ListComparison";
import { ListSelect } from "./ListSelect";
import {
  choiceOf,
  MAIN,
  ofBuild,
  useComparedChoices,
  type Choice,
  type Choices,
} from "./use-compared-choices";
import type { ComparedFrom } from "./use-compared-list";

/** Props of {@link CompareBuildsDialog}. */
export interface CompareBuildsDialogProps extends ComparedFrom {
  /** The build on screen. */
  readonly name: string;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** The dialog; it starts on what sets the build on screen apart from the main build. */
export function CompareBuildsDialog({
  address,
  cards,
  name,
  open,
  onClose,
}: CompareBuildsDialogProps) {
  const t = useTranslations("builder.builds.compare");
  const choices = useComparedChoices(address, name, open);
  const [first, setFirst] = useState(MAIN);
  const [second, setSecond] = useState(ofBuild(address.slug));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("title")}
      maxWidth="max-w-2xl"
      className={cn(
        MODAL_PHONE_SHEET,
        "h-dvh [scrollbar-gutter:stable] sm:h-[min(44rem,calc(100dvh-2rem))]"
      )}
    >
      <div className="space-y-4 px-5 py-4 text-sm text-[var(--text-primary)]">
        <div className="grid gap-3 sm:grid-cols-2">
          <SideSelect
            label={t("from")}
            value={first}
            onChange={setFirst}
            choices={choices}
          />
          <SideSelect
            label={t("to")}
            value={second}
            onChange={setSecond}
            choices={choices}
          />
        </div>
        <ListComparison
          key={`${first} ${second}`}
          from={{ address, cards }}
          first={choiceOf(choices, first)}
          second={choiceOf(choices, second)}
        />
        {choices.hasFailed && (
          <div className="flex flex-wrap items-center gap-2">
            <ErrorLine>{t("choicesFailed")}</ErrorLine>
            <Button variant="secondary" onClick={choices.retry}>
              {t("retry")}
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function SideSelect({
  choices: { builds, versions },
  ...field
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly choices: Choices;
}) {
  const t = useTranslations("builder.builds.compare");
  const optionOf = (choice: Choice) => (
    <option key={choice.value} value={choice.value}>
      {choice.label}
    </option>
  );
  return (
    <ListSelect {...field}>
      <optgroup label={t("builds")}>{builds.map(optionOf)}</optgroup>
      {versions.length > 0 && (
        <optgroup label={t("versions")}>{versions.map(optionOf)}</optgroup>
      )}
    </ListSelect>
  );
}
