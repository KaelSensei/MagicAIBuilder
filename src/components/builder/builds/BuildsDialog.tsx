"use client";
/**
 * The deck's builds: what one is, the main build and the others, and a new one (I-55 3.1).
 *
 * Deck building (ui), loaded on demand by `BuildSwitcher`.
 *
 * @module builder/builds/BuildsDialog
 */
import {
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Modal } from "@/components/ui/Modal";
import {
  fetchDeckBuilds,
  type DeckBuildSummary,
} from "@/lib/db/deck-build-api";
import { BuildRow } from "./BuildRow";
import { mainBuildSaved, pageBuilds } from "./builds-on-page";
import { NewBuildForm } from "./NewBuildForm";
import { failureKind } from "./request-failure";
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
  const queryKey = ["deck-builds", deckId];
  const list = useQuery({
    queryKey,
    queryFn: async () => {
      // Else a creation would name a main build older than the one on screen.
      await mainBuildSaved();
      return fetchDeckBuilds(deckId);
    },
    enabled: open,
    staleTime: 0,
  });
  const refresh = () => queries.invalidateQueries({ queryKey });

  const show = (slug: string | null) => {
    onClose();
    showBuild(deckId, slug);
  };
  const onDeleted = ({ slug }: DeckBuildSummary) => {
    pageBuilds.forget({ deckId, slug });
    if (slug === shownSlug) show(null);
    else void refresh();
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
            <ul aria-label={t("list")} className="space-y-2">
              <MainBuildRow
                isShown={shownSlug === null}
                onOpen={() => show(null)}
              />
              {list.data.builds.map((build) => (
                <BuildRow
                  key={build.id}
                  deckId={deckId}
                  build={build}
                  isShown={build.slug === shownSlug}
                  onOpen={() => show(build.slug)}
                  onRenamed={(name) => {
                    pageBuilds.rename({ deckId, slug: build.slug }, name);
                    void refresh();
                  }}
                  onDeleted={() => onDeleted(build)}
                />
              ))}
            </ul>
            {list.data.builds.length === 0 && (
              <p className="text-[var(--text-secondary)]">{t("none")}</p>
            )}
            <NewBuildForm
              deckId={deckId}
              mainFingerprint={list.data.mainFingerprint}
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

/** The main build: it always exists, and is renamed and deleted with the deck. */
function MainBuildRow({
  isShown,
  onOpen,
}: {
  readonly isShown: boolean;
  readonly onOpen: () => void;
}) {
  const t = useTranslations("builder.builds");
  return (
    <li className="flex items-center gap-3 rounded-[var(--radius-control)] border border-[var(--line)] px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{t("main")}</p>
        <p className="text-xs text-[var(--text-secondary)]">
          {t("dialog.mainHint")}
        </p>
      </div>
      {isShown ? (
        <span className="text-xs font-medium">{t("dialog.openNow")}</span>
      ) : (
        <Button
          variant="secondary"
          onClick={onOpen}
          aria-label={t("dialog.openNamed", { name: t("main") })}
        >
          {t("dialog.open")}
        </Button>
      )}
    </li>
  );
}
