"use client";
/**
 * The controls of the Text view: copy the list, print it, and show the mana
 * costs and, in the builder, the prices beside the names.
 *
 * Deck building (ui), loaded with `DeckTextPage`.
 *
 * @module deck/TextViewActions
 */
import { Check, CircleDollarSign, Copy, Droplet, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { ToolbarToggle } from "@/components/deck/ToolbarToggle";
import { Button } from "@/components/ui/Button";
import { CopyByHand } from "@/components/ui/CopyByHand";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import {
  useDeckTextPreferencesStore,
  type DeckTextPreferences,
} from "@/lib/ui/deck-text-preferences";

/** A finger's 44 px target (I-117 requirement 6.1). */
const TOUCH_TARGET = "[@media(pointer:coarse)]:min-h-11";

/** Shows or hides one detail beside every name. */
function DetailToggle({
  detail,
  icon,
  label,
}: {
  readonly detail: keyof DeckTextPreferences;
  readonly icon: typeof Droplet;
  readonly label: string;
}) {
  const isOn = useDeckTextPreferencesStore((state) => state[detail]);
  const toggle = useDeckTextPreferencesStore((state) => state.toggle);
  return (
    <ToolbarToggle
      icon={icon}
      label={label}
      isOn={isOn}
      aria-pressed={isOn}
      onClick={() => toggle(detail)}
    />
  );
}

/**
 * The controls, in a row that wraps. Without a card to copy or print, both
 * buttons are off.
 *
 * @param props.text - the list to copy
 * @param props.isEmpty - whether the filter keeps no card
 * @param props.hasPrices - whether the reader may ask for the prices
 */
export function TextViewActions({
  text,
  isEmpty,
  hasPrices = true,
}: {
  readonly text: string;
  readonly isEmpty: boolean;
  readonly hasPrices?: boolean;
}) {
  const t = useTranslations("builder.textView");
  const [copied, copy, refused] = useCopyToClipboard();
  const CopyIcon = copied ? Check : Copy;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="secondary"
        disabled={isEmpty}
        onClick={() => void copy(text)}
        className={TOUCH_TARGET}
      >
        <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" />
        {copied ? t("copied") : t("copy")}
      </Button>
      <Button
        type="button"
        variant="secondary"
        disabled={isEmpty}
        onClick={() => window.print()}
        className={TOUCH_TARGET}
      >
        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
        {t("print")}
      </Button>
      <DetailToggle
        detail="manaCost"
        icon={Droplet}
        label={t("showManaCosts")}
      />
      {hasPrices && (
        <DetailToggle
          detail="price"
          icon={CircleDollarSign}
          label={t("showPrices")}
        />
      )}
      {refused && <CopyByHand text={text} />}
    </div>
  );
}
