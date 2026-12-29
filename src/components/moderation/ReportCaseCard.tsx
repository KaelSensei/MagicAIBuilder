"use client";
/**
 * One reported item of the moderators' queue: what it is and says, the way to
 * it, each report with its reason and explanation, and what a moderator can do:
 * dismiss the reports, mark them reviewed, or hide the item.
 *
 * Community context (ui, moderation). Presentational: `ReportQueue` closes the
 * reports and opens the decision. The item is shown as it is now, not as it was when it was reported.
 *
 * @module components/moderation/ReportCaseCard
 */
import { Check, ExternalLink, EyeOff, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { Link } from "@/i18n/navigation";
import { moderatedTargetOf } from "@/lib/community/moderation/decision-contract";
import {
  reportCategoryOf,
  type CaseReport,
  type ReportCase,
  type ReportDecision,
  type ReportedItem,
} from "@/lib/community/reports/report-contract";

interface ReportCaseCardProps {
  readonly reported: ReportCase;
  /** Its reports are being closed: both buttons wait. */
  readonly closing: boolean;
  readonly onClose: (decision: ReportDecision) => void;
  /** Opens the decision to hide the item; it closes the reports too. */
  readonly onHide: () => void;
}

/** The item's name, its page when it has one, its author and its words. */
function CaseItem({ reported }: { readonly reported: ReportCase }) {
  const t = useTranslations("deck.moderation");
  const { item, target } = reported;
  if (item === null) {
    return <p className="font-semibold">{t("deleted")}</p>;
  }
  const name = target.type === "wishlist" ? t("wishlistName") : item.name;
  return (
    <>
      {item.path === null ? (
        <p className="font-semibold wrap-anywhere">{name}</p>
      ) : (
        <Link
          href={item.path}
          className={`inline-flex items-center gap-1 font-semibold wrap-anywhere hover:text-[var(--accent-text)] ${TOUCH_MIN_HEIGHT}`}
        >
          {name}
          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </Link>
      )}
      <ItemAuthor author={item.author} authorLabel={item.authorLabel} />
      {item.isPublic && target.type === "package" ? (
        <p className="text-xs text-[var(--text-secondary)]">{t("noPage")}</p>
      ) : null}
      {target.type === "wishlist" ? (
        <p className="text-xs text-[var(--text-secondary)]">
          {t("wishlistNotHidden")}
        </p>
      ) : null}
      {item.text === null ? null : (
        <blockquote className="border-l-2 border-[var(--line)] pl-3 text-sm whitespace-pre-wrap wrap-anywhere">
          {item.text}
        </blockquote>
      )}
    </>
  );
}

/** Who wrote it, linked to their profile when they have one. */
function ItemAuthor({
  author,
  authorLabel,
}: Pick<ReportedItem, "author" | "authorLabel">) {
  const t = useTranslations("deck.moderation");
  const line = t("author", { author: authorLabel ?? t("unknown") });
  return (
    <p className="text-xs text-[var(--text-secondary)]">
      {author === null ? (
        line
      ) : (
        <Link
          href={`/u/${author}`}
          className={`inline-flex items-center underline-offset-4 hover:underline ${TOUCH_MIN_HEIGHT}`}
        >
          {line}
        </Link>
      )}
    </p>
  );
}

/** One report: its reason and category, its words, its reference and sender. */
function CaseReportLine({ report }: { readonly report: CaseReport }) {
  const t = useTranslations("deck.moderation");
  const tReport = useTranslations("deck.report");
  const format = useFormatter();
  return (
    <li className="space-y-1">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-secondary)]">
        <span className="rounded bg-[var(--tone-warning-fill)] px-2 py-0.5 font-medium text-[var(--tone-warning)]">
          {tReport(`reasons.${report.reason}`)}
        </span>
        <span>{tReport(`categories.${reportCategoryOf(report.reason)}`)}</span>
        <span>
          {format.dateTime(new Date(report.createdAt), {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </span>
        <span>
          {t("reportedBy", {
            reference: report.reference,
            reporter: report.reporter ?? t("unknown"),
          })}
        </span>
      </p>
      <p className="text-sm whitespace-pre-wrap wrap-anywhere">
        {report.explanation || t("noExplanation")}
      </p>
    </li>
  );
}

/** What the moderator can do; on their own content, nothing. */
function CaseActions({
  reported: { item, isOwn, target },
  closing,
  onClose,
  onHide,
}: ReportCaseCardProps) {
  const t = useTranslations("deck.moderation");
  const canHide =
    item !== null && !item.isHidden && moderatedTargetOf(target) !== null;
  if (isOwn) {
    return (
      <p className="max-w-xs text-sm text-[var(--text-secondary)]">
        {t("ownContent")}
      </p>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="secondary"
        disabled={closing}
        onClick={() => onClose("dismissed")}
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
        {t("dismiss")}
      </Button>
      <Button
        variant="secondary"
        disabled={closing}
        onClick={() => onClose("reviewed")}
      >
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        {t("review")}
      </Button>
      {canHide ? (
        <Button disabled={closing} onClick={onHide}>
          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          {t("hide")}
        </Button>
      ) : null}
    </div>
  );
}

/** A case of the queue, as a list item. */
export function ReportCaseCard(props: ReportCaseCardProps) {
  const t = useTranslations("deck.moderation");
  const { reported } = props;
  const { target, item, reports, reportCount } = reported;
  const unlisted = reportCount - reports.length;

  return (
    <li className="grid gap-4 py-5 md:grid-cols-[1fr_auto] md:items-start">
      <div className="min-w-0 space-y-2">
        <p className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span className="font-medium text-[var(--text-primary)]">
            {t(`kinds.${target.type}`)}
          </span>
          <span>{t("reportCount", { count: reportCount })}</span>
          {item && !item.isPublic ? (
            <span>{t(item.isHidden ? "hidden" : "notPublic")}</span>
          ) : null}
        </p>
        <CaseItem reported={reported} />
        <ul className="space-y-3 pt-1">
          {reports.map((report) => (
            <CaseReportLine key={report.id} report={report} />
          ))}
        </ul>
        {unlisted > 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            {t("moreReports", { count: unlisted })}
          </p>
        ) : null}
      </div>
      <CaseActions {...props} />
    </li>
  );
}
