"use client";
/**
 * What one export target leaves out, moves or flags, shown under its row in
 * the export dialog before the player copies or downloads (I-50
 * requirements 1.2 and 3.5).
 *
 * Deck interchange, UI. A collapsed summary per kind of notice, with the
 * total copies concerned; opening it lists each card, with its deck zone
 * when the target left it out or moved it. Renders nothing for a target with
 * no notice. Not responsible for building the notices (`exportDeck`).
 *
 * @module components/deck/ExportNotices
 */
import { useTranslations } from "next-intl";
import type { ExportNotice } from "@/lib/deck/export";

type NoticeKind = ExportNotice["kind"];

type NoticeTranslator = ReturnType<
  typeof useTranslations<"deck.export.notices">
>;

interface ExportNoticesProps {
  /** The target's display name, e.g. "TappedOut". */
  readonly format: string;
  /** The target's notices, in the order the target lists them. */
  readonly notices: readonly ExportNotice[];
}

/** The summary message of each kind of notice. */
const SUMMARY_KEYS = {
  cardDropped: "leftOut",
  cardMoved: "moved",
  notOnPlatform: "notOnPlatform",
  printingMissing: "printingMissing",
  imageMissing: "imageMissing",
  brawlIllegal: "brawlIllegal",
} as const satisfies Record<NoticeKind, string>;

/**
 * Every notice kind, keyed by itself, in the order the groups show in: what
 * the file loses first, then what it keeps with a warning. The mapped type
 * makes a kind missing here a compile error, since a kind left out would show
 * no group at all.
 */
const GROUP_ORDER: { readonly [Kind in NoticeKind]: Kind } = {
  cardDropped: "cardDropped",
  cardMoved: "cardMoved",
  notOnPlatform: "notOnPlatform",
  printingMissing: "printingMissing",
  imageMissing: "imageMissing",
  brawlIllegal: "brawlIllegal",
};

/** The notice kinds, in {@link GROUP_ORDER}. */
const NOTICE_KINDS: readonly NoticeKind[] = Object.values(GROUP_ORDER);

function totalCopies(notices: readonly ExportNotice[]): number {
  return notices.reduce((sum, notice) => sum + notice.quantity, 0);
}

/** One list item: the card, with the zone it left when it left one. */
function noticeItem(t: NoticeTranslator, notice: ExportNotice): string {
  switch (notice.kind) {
    case "cardDropped":
    case "cardMoved":
      return t("card", {
        quantity: notice.quantity,
        name: notice.cardName,
        zone: t(`zone.${notice.from}`),
      });
    case "notOnPlatform":
    case "printingMissing":
    case "imageMissing":
    case "brawlIllegal":
      return t("cardLine", {
        quantity: notice.quantity,
        name: notice.cardName,
      });
    default: {
      const unreachable: never = notice;
      return unreachable;
    }
  }
}

function noticeKey(notice: ExportNotice): string {
  return "from" in notice
    ? `${notice.from}:${notice.cardName}`
    : notice.cardName;
}

/**
 * Each notice of a group with a key of its own: its content and its
 * occurrence, such as `Plains#2` for the second Plains. One group may name a
 * card twice: two rows of one card in one zone, or a commander that also
 * sits in the main deck.
 */
function keyedNotices(
  notices: readonly ExportNotice[]
): readonly { readonly key: string; readonly notice: ExportNotice }[] {
  const seen = new Map<string, number>();
  return notices.map((notice) => {
    const content = noticeKey(notice);
    const occurrence = (seen.get(content) ?? 0) + 1;
    seen.set(content, occurrence);
    return { key: `${content}#${occurrence}`, notice };
  });
}

/**
 * The notices of one export target: one group per kind of notice, each shown
 * only when it has a card.
 */
export function ExportNotices({ format, notices }: ExportNoticesProps) {
  const t = useTranslations("deck.export.notices");
  return (
    <>
      {NOTICE_KINDS.map((kind) => {
        const group = notices.filter((notice) => notice.kind === kind);
        return (
          <NoticeGroup
            key={kind}
            summary={t(SUMMARY_KEYS[kind], {
              format,
              count: totalCopies(group),
            })}
            notices={group}
          />
        );
      })}
    </>
  );
}

interface NoticeGroupProps {
  readonly summary: string;
  readonly notices: readonly ExportNotice[];
}

function NoticeGroup({ summary, notices }: NoticeGroupProps) {
  const t = useTranslations("deck.export.notices");
  if (notices.length === 0) return null;
  return (
    <details className="mt-1 text-xs text-[var(--text-secondary)]">
      <summary className="cursor-pointer">{summary}</summary>
      <ul aria-label={summary} className="mt-1 ml-4 list-disc space-y-0.5">
        {keyedNotices(notices).map(({ key, notice }) => (
          <li key={key}>{noticeItem(t, notice)}</li>
        ))}
      </ul>
    </details>
  );
}
