"use client";
/**
 * What the marks and the icon-only buttons of the deck's cards mean, each sign
 * beside its words. A hover title says the same to a mouse alone (I-64
 * requirement 4.5).
 *
 * Deck building (ui), loaded by `DeckSignsSlot` on the first opening. A sign
 * that no card of this deck can carry is left out.
 *
 * @module deck/DeckSigns
 */
import {
  AlertTriangle,
  Ban,
  Bookmark,
  Crown,
  Eye,
  FileText,
  Image as ImageIcon,
  Layers,
  Package,
  ShoppingCart,
  XCircle,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useHasCollectionCards } from "@/lib/collection/owned-quantity";
import { getFormatConfig, type DeckFormat } from "@/lib/deck/formats";

/** One line: the sign, hidden from a screen reader when it is an icon, and its words. */
function Sign({
  icons = [],
  mark,
  children,
}: {
  readonly icons?: readonly LucideIcon[];
  /** The sign when it is written, not drawn. */
  readonly mark?: string;
  readonly children: ReactNode;
}) {
  return (
    <li className="flex items-start gap-2">
      <span
        aria-hidden="true"
        className="flex min-w-14 shrink-0 items-center gap-1 pt-0.5"
      >
        {icons.map((Icon, index) => (
          <Icon key={index} className="h-3 w-3" />
        ))}
        {mark}
      </span>
      <span>{children}</span>
    </li>
  );
}

export interface DeckSignsProps {
  /** The deck's format: some signs are of Commander only. */
  readonly format: DeckFormat;
  /** The list's name, which is the title of its section. */
  readonly title: string;
}

/** The marks first, then the buttons, then the collection's two badges. */
export function DeckSigns({ format, title }: DeckSignsProps) {
  const t = useTranslations("builder");
  const tCard = useTranslations("card");
  const hasCollection = useHasCollectionCards();
  const { hasCommander, hasBracketScoring } = getFormatConfig(format);
  return (
    <ul
      aria-label={title}
      className="mt-2 space-y-1 text-xs text-[var(--text-secondary)]"
    >
      <Sign mark="△▽">{tCard("doubleFaced")}</Sign>
      <Sign mark="△▽ LAND">{tCard("flexibleLand")}</Sign>
      {hasBracketScoring && <Sign icons={[Zap]}>{tCard("gameChanger")}</Sign>}
      {/* The list draws a cross, the stacks and the table a barred circle. */}
      <Sign icons={[XCircle, Ban]}>{tCard("banned")}</Sign>
      {hasCommander && (
        <>
          <Sign icons={[AlertTriangle]}>{t("colorIdentityViolation")}</Sign>
          <Sign icons={[Crown]}>{tCard("setAsCommander")}</Sign>
        </>
      )}
      <Sign icons={[ImageIcon]}>{tCard("changePrinting")}</Sign>
      <Sign icons={[FileText]}>{tCard("note.add")}</Sign>
      <Sign icons={[Bookmark]}>{t("zoneMoveTargets.toMaybeboard")}</Sign>
      <Sign icons={[Layers]}>{t("zoneMoveTargets.toSideboard")}</Sign>
      {hasCollection && (
        <>
          <Sign icons={[Package]}>{t("signs.owned")}</Sign>
          <Sign icons={[ShoppingCart]}>{t("signs.buy")}</Sign>
          <Sign icons={[Eye]}>{t("signs.collectionButton")}</Sign>
        </>
      )}
    </ul>
  );
}
