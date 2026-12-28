"use client";
/**
 * The deck's builds: what one is, the main build and the others, and a new one (I-55 3.1).
 *
 * Deck building (ui), loaded on demand by `BuildSwitcher`. Mounted while it is closed too, it also
 * carries the notice of what a change of the main build did to the others (4.5).
 *
 * @module builder/builds/BuildsDialog
 */
import { useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Modal } from "@/components/ui/Modal";
import type { DeckBuildSummary } from "@/lib/db/deck-build-api";
import { BuildList } from "./BuildList";
import { pageBuilds, readCopiesAgain } from "./builds-on-page";
import { NewBuildForm } from "./NewBuildForm";
import { failureKind } from "./request-failure";
import { deckBuildsKey, useDeckBuilds } from "./use-deck-builds";
import { useMainChangeNotice } from "./use-main-change-notice";
import { showBuild } from "./use-shown-build";

/** Props of {@link BuildsDialog}. */
export interface BuildsDialogProps {
  readonly deckId: string;
  /** The build on screen, null for the main build. */
  readonly shownSlug: string | null;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** The dialog. A press on a build opens it and closes the dialog. */
export function BuildsDialog({
  deckId,
  shownSlug,
  open,
  onClose,
}: BuildsDialogProps) {
  const t = useTranslations("builder.builds.dialog");
  const queries = useQueryClient();
  const list = useDeckBuilds(deckId, open);
  useMainChangeNotice(deckId, shownSlug === null);
  const refresh = () => {
    readCopiesAgain();
    return queries.invalidateQueries({ queryKey: deckBuildsKey(deckId) });
  };

  const show = (slug: string | null) => {
    onClose();
    showBuild(deckId, slug);
  };
  const onDeleted = ({ slug }: DeckBuildSummary) => {
    pageBuilds.forget({ deckId, slug });
    void refresh();
    if (slug === shownSlug) show(null);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("title")}
      maxWidth="max-w-xl"
      className={MODAL_PHONE_SHEET}
    >
      <div className="space-y-5 px-5 py-4 text-sm text-[var(--text-primary)]">
        <p className="text-[var(--text-secondary)]">{t("explanation")}</p>
        {list.isPending && <output className="block">{t("loading")}</output>}
        {list.isError && <LoadFailure of={list} />}
        {list.data && (
          <>
            <BuildList
              deckId={deckId}
              list={list.data}
              shownSlug={shownSlug}
              isOpen={open}
              onOpen={show}
              onRenamed={({ slug }, name) => {
                pageBuilds.describe({ deckId, slug }, { name });
                void refresh();
              }}
              onDeleted={onDeleted}
              onMarked={() => void refresh()}
            />
            {list.data.builds.length === 0 && (
              <p className="text-[var(--text-secondary)]">{t("none")}</p>
            )}
            <NewBuildForm
              deckId={deckId}
              mainFingerprint={list.data.mainFingerprint}
              format={list.data.format}
              refresh={refresh}
              onOpen={show}
            />
          </>
        )}
      </div>
    </Modal>
  );
}

function LoadFailure({
  of: { error, refetch },
}: {
  readonly of: Pick<UseQueryResult, "error" | "refetch">;
}) {
  const kind = failureKind(error);
  const t = useTranslations("builder.builds.dialog");
  return (
    <div className="space-y-2">
      <ErrorLine className="text-sm">
        {t(kind === "other" ? "loadFailed" : kind)}
      </ErrorLine>
      <Button variant="secondary" onClick={() => void refetch()}>
        {t("retry")}
      </Button>
    </div>
  );
}
