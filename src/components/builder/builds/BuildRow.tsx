"use client";
/**
 * One build in the list of a deck's builds: open it, rename it, delete it, mark it as assembled
 * separately, show it with the deck.
 *
 * Deck building (ui), loaded with `BuildsDialog`.
 *
 * @module builder/builds/BuildRow
 */
import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { StatusIcon } from "@/components/ui/StatusIcon";
import type { ListedBuildSummary } from "@/lib/db/deck-build-api";
import { BuildSeparateMark } from "./BuildSeparateMark";
import { BuildShownMark } from "./BuildShownMark";
import { DeleteBuildDialog } from "./DeleteBuildDialog";
import { RenameBuildForm } from "./RenameBuildForm";

/** Props of {@link BuildRow}. */
export interface BuildRowProps {
  readonly deckId: string;
  readonly build: ListedBuildSummary;
  /** Whether it is the one on screen. */
  readonly isShown: boolean;
  /** Its bracket and its legality. */
  readonly figures: ReactNode;
  /** The id of the text that says what "assembled separately" does. */
  readonly separateHintId: string;
  /** The id of the text that says who sees a build that is shown. */
  readonly shownHintId: string;
  readonly onOpen: () => void;
  readonly onRenamed: (name: string) => void;
  readonly onDeleted: () => void;
  readonly onMarked: () => void;
}

/** The row; its name turns into a field while the player renames it. */
export function BuildRow({
  deckId,
  build,
  isShown,
  figures,
  separateHintId,
  shownHintId,
  onOpen,
  onRenamed,
  onDeleted,
  onMarked,
}: BuildRowProps) {
  const t = useTranslations("builder.builds.dialog");
  const { name, changeCount, heldCount, absorbedCount } = build;
  const [asks, setAsks] = useState<"name" | "deletion" | null>(null);
  const mark = { deckId, build, onMarked };
  const row = useRef<HTMLLIElement>(null);

  // The button the player pressed left with the row's first face.
  const endRename = () => {
    setAsks(null);
    row.current?.focus();
  };

  return (
    <li
      ref={row}
      tabIndex={-1}
      className="flex flex-wrap items-center gap-2 rounded-[var(--radius-control)] border border-[var(--line)] px-3 py-2"
    >
      {asks === "name" ? (
        <RenameBuildForm
          deckId={deckId}
          build={build}
          onCancel={endRename}
          onRenamed={(saved) => {
            onRenamed(saved);
            endRename();
          }}
        />
      ) : (
        <>
          <div className="min-w-0 flex-1 basis-40">
            <p className="font-medium [overflow-wrap:anywhere]">{name}</p>
            <p className="text-xs text-[var(--text-secondary)]">
              {t("differences", {
                // As its own screen counts them: those that apply.
                count: changeCount - heldCount - absorbedCount,
              })}
            </p>
            {heldCount > 0 && (
              <p className="flex items-center gap-1 text-xs font-medium">
                <StatusIcon status="warn" className="h-3.5 w-3.5" />
                {t("needsReview", { count: heldCount })}
              </p>
            )}
          </div>
          <RowActions
            name={name}
            isShown={isShown}
            onOpen={onOpen}
            onAsk={setAsks}
          />
          {figures}
          <BuildSeparateMark {...mark} hintId={separateHintId} />
          <BuildShownMark {...mark} hintId={shownHintId} />
        </>
      )}
      <DeleteBuildDialog
        deckId={deckId}
        build={build}
        open={asks === "deletion"}
        onClose={() => setAsks(null)}
        onDeleted={onDeleted}
      />
    </li>
  );
}

function RowActions({
  name,
  isShown,
  onOpen,
  onAsk,
}: {
  readonly name: string;
  readonly isShown: boolean;
  readonly onOpen: () => void;
  readonly onAsk: (question: "name" | "deletion") => void;
}) {
  const t = useTranslations("builder.builds.dialog");
  return (
    <>
      {isShown ? (
        <span className="text-xs font-medium">{t("openNow")}</span>
      ) : (
        <Button
          variant="secondary"
          onClick={onOpen}
          aria-label={t("openNamed", { name })}
        >
          {t("open")}
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onAsk("name")}
        aria-label={t("renameNamed", { name })}
        title={t("rename")}
      >
        <Pencil className="h-4 w-4" aria-hidden />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onAsk("deletion")}
        aria-label={t("deleteNamed", { name })}
        title={t("delete")}
      >
        <Trash2 className="h-4 w-4" aria-hidden />
      </Button>
    </>
  );
}
