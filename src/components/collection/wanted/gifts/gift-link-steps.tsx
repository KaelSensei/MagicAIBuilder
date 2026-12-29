"use client";
/**
 * The steps of the gift link's dialog: the link off, the link on, and what replacing it,
 * turning it off or clearing its reservations does, asked before it is done.
 *
 * Collection context (ui). Presentational: `GiftLinkPanel` says which step it is and sends the changes.
 *
 * @module components/collection/wanted/gifts/gift-link-steps
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy, ExternalLink } from "lucide-react";
import { FIELD_LABEL } from "@/components/collection/wanted/form-fields";
import { StepHeading } from "@/components/collection/wanted/StepHeading";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Input } from "@/components/ui/Input";
import type { GiftSettingsView } from "@/lib/collection/wanted/gifts/gift-link-requests";

const BUSY = "aria-disabled:opacity-50";

type Link = NonNullable<GiftSettingsView["link"]>;
/** The changes that others feel and that cannot be undone. */
export type Asked = "replace" | "close" | "clearReservations";

const ASKED = {
  replace: {
    title: "replaceTitle",
    effect: "replaceEffect",
    confirm: "replace",
  },
  close: { title: "turnOffTitle", effect: "turnOffEffect", confirm: "turnOff" },
  clearReservations: {
    title: "clearTitle",
    effect: "clearEffect",
    confirm: "clear",
  },
} as const;

/** The address, with the ways to copy it and to see what it opens. */
function LinkAddress({
  link,
  copied,
  onCopy,
}: {
  readonly link: Link;
  readonly copied: boolean;
  readonly onCopy: () => void;
}) {
  const t = useTranslations("collection.wanted.giftLink");
  const id = useId();
  const Icon = copied ? Check : Copy;
  return (
    <div className="space-y-2">
      <label htmlFor={id} className={FIELD_LABEL}>
        {t("address")}
      </label>
      <Input
        id={id}
        readOnly
        value={link.url}
        onFocus={(event) => event.currentTarget.select()}
      />
      <div className="flex flex-wrap gap-2">
        <Button onClick={onCopy}>
          <Icon className="size-4" aria-hidden="true" />
          {t("copy")}
        </Button>
        <ButtonLink
          href={`/wishlist/${link.token}`}
          target="_blank"
          variant="secondary"
          prefetch={false}
        >
          <ExternalLink className="size-4" aria-hidden="true" />
          {t("see")}
        </ButtonLink>
      </div>
    </div>
  );
}

/** What a change does, before it is done. */
export function AskFirst({
  asked,
  isBusy,
  onConfirm,
  onCancel,
}: {
  readonly asked: Asked;
  readonly isBusy: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}) {
  const t = useTranslations("collection.wanted.giftLink");
  const { title, effect, confirm } = ASKED[asked];
  return (
    <>
      <StepHeading>{t(title)}</StepHeading>
      <p>{t(effect)}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" aria-disabled={isBusy} onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button aria-disabled={isBusy} className={BUSY} onClick={onConfirm}>
          {t(confirm)}
        </Button>
      </div>
    </>
  );
}

/**
 * The link while it is on: its address, what takes it away, and the way to clear the reservations,
 * which looks the same whether there are any or not.
 */
export function LinkOn({
  link,
  copied,
  onCopy,
  onAsk,
}: Parameters<typeof LinkAddress>[0] & {
  readonly onAsk: (asked: Asked) => void;
}) {
  const t = useTranslations("collection.wanted.giftLink");
  const id = useId();
  return (
    <>
      <StepHeading>{t("onTitle")}</StepHeading>
      <p>{t("onIntro")}</p>
      <LinkAddress link={link} copied={copied} onCopy={onCopy} />
      <div className="grid gap-4 border-t border-[var(--line)] pt-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Button
            variant="secondary"
            aria-describedby={`${id}-replace`}
            onClick={() => onAsk("replace")}
          >
            {t("replace")}
          </Button>
          <p id={`${id}-replace`}>{t("replaceNote")}</p>
        </div>
        <div className="space-y-2">
          <Button
            variant="secondary"
            aria-describedby={`${id}-off`}
            onClick={() => onAsk("close")}
          >
            {t("turnOff")}
          </Button>
          <p id={`${id}-off`}>{t("turnOffNote")}</p>
        </div>
      </div>
      <div className="space-y-2 border-t border-[var(--line)] pt-4">
        <p>{t("surprise")}</p>
        <Button
          variant="secondary"
          aria-describedby={`${id}-clear`}
          onClick={() => onAsk("clearReservations")}
        >
          {t("clear")}
        </Button>
        <p id={`${id}-clear`}>{t("clearNote")}</p>
      </div>
    </>
  );
}

/** The link while it is off: what it would show, and to whom. */
export function LinkOff({
  isBusy,
  onTurnOn,
}: {
  readonly isBusy: boolean;
  readonly onTurnOn: () => void;
}) {
  const t = useTranslations("collection.wanted.giftLink");
  return (
    <>
      <StepHeading>{t("offTitle")}</StepHeading>
      <p>{t("offIntro")}</p>
      <p>{t("shows")}</p>
      <Button aria-disabled={isBusy} className={BUSY} onClick={onTurnOn}>
        {t("turnOn")}
      </Button>
    </>
  );
}
