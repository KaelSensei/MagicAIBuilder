"use client";
/**
 * The commander / partner banner: the card's name and colour identity, with its
 * art showing through on the right.
 *
 * Lifted out of `DeckEditor`, which was the project's largest component at
 * 1214 lines. This block was self-contained — four helpers, two gradient
 * constants and one already-exported component, with `BannerManaColor` used
 * nowhere else — so the cut is a move, not a redesign.
 *
 * @module deck/ColorIdentityBanner
 */

import Image from "next/image";
import { useId, useMemo } from "react";
import { useTranslations } from "next-intl";
import { COLOR_SYMBOLS } from "@/lib/mana/colors";
import { manaSymbolSvgUrl } from "@/lib/scryfall/constants";
import { normalizeScryfallImageUrl } from "@/lib/scryfall/images";

/** The identity symbols this banner can draw a pip for. */
export type BannerManaColor = "W" | "U" | "B" | "R" | "G" | "C";

const MANA_BANNER_KEYS: Record<BannerManaColor, string> = {
  W: "W",
  U: "U",
  B: "B",
  R: "R",
  G: "G",
  C: "C",
};

/**
 * Normalize a card color identity into unique display symbols, with `C` for colorless.
 *
 * @param colorIdentity Raw deck-card color identity.
 * @returns Unique symbols in WUBRG order, the order a player reads them in.
 */
function getDisplayColorIdentity(
  colorIdentity: readonly string[]
): readonly BannerManaColor[] {
  const identity = new Set(colorIdentity.map((color) => color.toUpperCase()));
  const ordered = COLOR_SYMBOLS.filter((color) => identity.has(color));

  return ordered.length > 0 ? ordered : ["C"];
}

/**
 * Build the i18n key for a banner mana color label.
 *
 * @param color Supported mana color symbol.
 * @returns The mana-color key used to look up a translated label.
 */
function getBannerManaColorKey(color: BannerManaColor): string {
  return MANA_BANNER_KEYS[color];
}

/**
 * Banner for a commander slot. The art fades into the panel before it reaches
 * the name, so the text always sits on a plain surface. It is decoration: the
 * grid below shows the whole card, with its artist.
 *
 * @param props Banner content, colors, art and remove action for the slot.
 * @returns A dismissible slot banner.
 */
export function ColorIdentityBanner({
  name,
  colorIdentity,
  artUri,
  onRemove,
  label,
}: {
  readonly name: string;
  readonly colorIdentity: readonly string[];
  /** The card's art crop, as the deck stores it; no art is drawn without it. */
  readonly artUri?: string;
  readonly onRemove: () => void;
  readonly label?: string;
}) {
  const t = useTranslations("builder");
  // The banner is a group named by the card it shows, so its pips and remove
  // button are announced with their card rather than as loose controls (TT-11).
  // `<fieldset>` is the native group; `min-w-0` undoes its user-agent
  // `min-inline-size: min-content`, which would stop `flex-1` from shrinking.
  const nameId = useId();
  const displayColors = useMemo(
    () => getDisplayColorIdentity(colorIdentity),
    [colorIdentity]
  );

  return (
    <fieldset
      aria-labelledby={nameId}
      className="group/banner relative h-[82px] min-w-0 flex-1 overflow-hidden"
    >
      {artUri && (
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-3/5 [mask-image:linear-gradient(to_right,transparent,black_55%)] bg-cover bg-[center_28%]"
          style={{
            backgroundImage: `url(${normalizeScryfallImageUrl(artUri)})`,
          }}
        />
      )}
      <div className="relative z-10 flex h-full flex-col justify-center gap-1.5 px-4">
        <p className="flex items-baseline gap-2">
          <span
            id={nameId}
            className="max-w-[22rem] truncate text-lg leading-6 font-medium tracking-tight text-[var(--text-primary)]"
          >
            {name}
          </span>
          {label && (
            <span className="text-xs text-[var(--text-secondary)]">
              {label}
            </span>
          )}
        </p>
        <div className="flex items-center gap-1">
          {displayColors.map((color) => (
            <Image
              key={color}
              src={manaSymbolSvgUrl(color)}
              alt={t("manaSymbolAlt", {
                color: t(`manaColors.${getBannerManaColorKey(color)}`),
              })}
              width={18}
              height={18}
              unoptimized
              className="h-[1.125rem] w-[1.125rem]"
            />
          ))}
        </div>
      </div>
      {/* `z-20` stacks the button above the `z-10` content row, which fills the
          banner: without it the row took every click and the commander could
          not be removed with a mouse (caught by e2e/commander-journey).
          Hidden until a pointer hovers the banner, it still shows on keyboard
          focus and on screens without hover (WCAG 2.2 SC 2.4.7), at 24 px and
          32 px on a touch screen, as the command zone's grid tiles
          (SC 2.5.8, I-04 accessibility bundle 5). */}
      <button
        type="button"
        onClick={onRemove}
        className="absolute top-2 right-2 z-20 opacity-0 group-hover/banner:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity bg-red-600/80 hover:bg-red-600 text-white rounded-full h-6 w-6 [@media(hover:none)]:h-8 [@media(hover:none)]:w-8 flex items-center justify-center text-xs shadow-lg"
        // The "×" content would be the button's name; the title alone is only a
        // description, so the label repeats it as the name.
        aria-label={t("actions.removeNamed", { name })}
        title={t("actions.removeNamed", { name })}
      >
        ×
      </button>
    </fieldset>
  );
}
