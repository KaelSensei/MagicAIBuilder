"use client";
/**
 * A build's legality, bracket and price, on its own list (I-55 6.1 to 6.4).
 *
 * Deck building (ui), loaded with `BuildScreen`. The figures come from the functions the main build
 * reads its own with (`useListFigures`), and show in the same parts. The room of each is held while
 * it is read, so that the cards under them stay where they are.
 *
 * @module builder/builds/BuildFigures
 */
import { useId, useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { BanlistAlert } from "@/components/deck/BanlistAlert";
import { BracketAuditButton } from "@/components/deck/BracketAuditButton";
import { DeckLegalityPanel } from "@/components/deck/DeckLegalityPanel";
import { Button } from "@/components/ui/Button";
import { parseBracketLevel } from "@/lib/constants/brackets";
import type { DeckBuildSummary } from "@/lib/db/deck-build-api";
import type { EditableBuild } from "@/lib/deck/builds/build-edit";
import type { BuildAddress } from "@/lib/deck/builds/build-editor";
import {
  buildView,
  cardsOfView,
  type BuildView,
} from "@/lib/deck/builds/build-view";
import type { DeckFormat } from "@/lib/deck/formats";
import { targetMismatch } from "@/lib/deck/target-mismatch";
import { BuildBracketFields } from "./BuildBracketFields";
import { AboveTarget, EstimateWords } from "./FigureWords";
import { PriceChangeWords, PriceWords } from "./PriceWords";
import {
  useListFigures,
  type FiguresOfLists,
  type ListFigures,
} from "./use-list-figures";

/** Props of {@link BuildFigures}. */
export interface BuildFiguresProps {
  readonly address: BuildAddress;
  readonly build: DeckBuildSummary;
  readonly format: DeckFormat;
  /** The main build. */
  readonly main: EditableBuild["main"];
  /** The build as it shows, the edits on their way included. */
  readonly view: BuildView;
}

/** The section. */
export function BuildFigures({
  address,
  build,
  format,
  main,
  view,
}: BuildFiguresProps) {
  const t = useTranslations("builder.builds.figures");
  const titleId = useId();
  const mainCards = useMemo(
    () => cardsOfView(buildView({ main, changes: [] })),
    [main]
  );
  const lists = useMemo(
    () => [mainCards, cardsOfView(view)],
    [mainCards, view]
  );
  const { figures, read, retry } = useListFigures(lists, format);
  const [ofMain, ofBuild] = figures;

  return (
    <section
      aria-labelledby={titleId}
      className="space-y-3 rounded-[var(--radius-control)] border border-[var(--line)] p-3"
    >
      <h2 id={titleId} className="font-semibold">
        {t("title")}
      </h2>
      <Legality of={ofBuild} format={format} onRetry={retry} />
      <div className="grid gap-4 md:grid-cols-2">
        <Bracket address={address} build={build} of={ofBuild} />
        <Price main={ofMain} build={ofBuild} read={read} onRetry={retry} />
      </div>
    </section>
  );
}

function Legality({
  of: { check, problems },
  format,
  onRetry,
}: {
  readonly of: ListFigures;
  readonly format: DeckFormat;
  readonly onRetry: () => void;
}) {
  if (check.status === "off") return null;
  const { illegalCards, alert } = problems;
  return (
    <div className="-mx-3 min-h-11 border-y border-[var(--line)]">
      <DeckLegalityPanel
        check={check}
        illegalCards={illegalCards}
        format={format}
        onRetry={onRetry}
      />
      <BanlistAlert
        format={format}
        bannedCards={alert.bannedCards}
        colorViolations={alert.colorIdentityViolations}
        rulesIssues={alert.commanderRuleIssues}
        className="rounded-none border-0"
      />
    </div>
  );
}

/** The estimate, the bracket set by hand and the target. Nothing in a format without brackets. */
function Bracket({
  address,
  build,
  of: { assessment, combos },
}: {
  readonly address: BuildAddress;
  readonly build: DeckBuildSummary;
  readonly of: ListFigures;
}) {
  const t = useTranslations("builder.builds.figures");
  if (!assessment) return null;
  const { estimate } = assessment;
  const manual = parseBracketLevel(build.manualBracket);
  const mismatch = targetMismatch(
    estimate,
    parseBracketLevel(build.targetBracket)
  );
  return (
    <div className="min-w-0 space-y-2">
      <div className="min-h-10">
        <p className="font-medium">
          <EstimateWords estimate={estimate} combos={combos} />
        </p>
        {manual && (
          <p className="text-xs">{t("setByYou", { level: manual })}</p>
        )}
      </div>
      {mismatch && (
        <p className="text-xs">
          <AboveTarget {...mismatch} />
        </p>
      )}
      <BracketAuditButton assessment={assessment} manualBracket={manual} />
      <BuildBracketFields address={address} build={build} />
    </div>
  );
}

function Price({
  main,
  build,
  read,
  onRetry,
}: {
  readonly main: ListFigures;
  readonly build: ListFigures;
  readonly read: FiguresOfLists["read"];
  readonly onRetry: () => void;
}) {
  const t = useTranslations("builder.builds.figures");
  const tRead = useTranslations("deck.scryfallTotals");
  const format = useFormatter();
  return (
    <div className="min-h-40 min-w-0 space-y-1">
      <h3 className="font-medium">{t("price")}</h3>
      {read.kind === "loading" && <p>{tRead("loading")}</p>}
      {read.kind === "failed" && (
        <>
          <p role="alert">{tRead("failed")}</p>
          <Button variant="secondary" onClick={onRetry}>
            {tRead("retry")}
          </Button>
        </>
      )}
      {read.kind === "ready" && main.price && build.price && (
        <>
          <p>
            <PriceWords price={build.price} />
          </p>
          <p>
            <PriceChangeWords
              before={main.price}
              after={build.price}
              wording="main"
            />
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {t("readAt", {
              date: format.dateTime(new Date(read.at), {
                dateStyle: "medium",
                timeStyle: "short",
              }),
            })}{" "}
            {t("stored")}
          </p>
        </>
      )}
    </div>
  );
}
