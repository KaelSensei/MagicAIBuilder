"use client";
/**
 * What the player can do with their gift link: turn it on, copy it, replace it, turn it off, say
 * whether its page gives prices, and clear the reservations made on it (I-56 requirements 3.1, 3.5,
 * 3.6 and 4.9).
 *
 * Collection context (ui). Replacing, turning off and clearing cannot be undone, so each is a step that says
 * what it does before it is done.
 *
 * @module components/collection/wanted/gifts/GiftLinkPanel
 */
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckBox } from "@/components/collection/wanted/form-fields";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import type { GiftLinkAction } from "@/lib/collection/wanted/gifts/gift-link";
import type { GiftSettingsView } from "@/lib/collection/wanted/gifts/gift-link-requests";
import type { WantedRefusal } from "@/lib/collection/wanted/wanted-list-requests";
import { AskFirst, LinkOff, LinkOn, type Asked } from "./gift-link-steps";
import type { GiftLinkState } from "./use-gift-link";

/** The sentences there are for a change that was not made. */
function refusalOf(why: WantedRefusal) {
  switch (why) {
    case "notReady":
    case "signedOut":
    case "tooMany":
      return why;
    default:
      return "failed";
  }
}

export function GiftLinkPanel({
  settings: { link, showPrices },
  outcome,
  isBusy,
  change,
}: Pick<GiftLinkState, "outcome" | "isBusy" | "change"> & {
  readonly settings: GiftSettingsView;
}) {
  const t = useTranslations("collection.wanted.giftLink");
  const id = useId();
  const [asked, setAsked] = useState<Asked | null>(null);
  const [copied, copy, refused] = useCopyToClipboard();
  const done = outcome?.kind === "done" ? t(`said.${outcome.did}`) : null;

  const confirm = async (action: GiftLinkAction) => {
    await change(action);
    setAsked(null);
  };

  const step = () => {
    if (!link) {
      return (
        <LinkOff
          isBusy={isBusy}
          onTurnOn={() => void change({ action: "open" })}
        />
      );
    }
    if (asked) {
      const action: GiftLinkAction =
        asked === "replace"
          ? { action: "replace", token: link.token }
          : { action: asked };
      return (
        <AskFirst
          key={asked}
          asked={asked}
          isBusy={isBusy}
          onConfirm={() => void confirm(action)}
          onCancel={() => setAsked(null)}
        />
      );
    }
    return (
      <LinkOn
        link={link}
        copied={copied}
        onCopy={() => void copy(link.url)}
        onAsk={setAsked}
      />
    );
  };

  return (
    <>
      {step()}
      {!asked && (
        <div className="border-t border-[var(--line)] pt-4">
          <CheckBox
            label={t("prices")}
            checked={showPrices}
            describedBy={`${id}-prices`}
            onChange={(checked) =>
              void change({ action: "showPrices", showPrices: checked })
            }
          />
          <p id={`${id}-prices`}>{t("pricesNote")}</p>
        </div>
      )}
      <output className="block font-medium text-[var(--text-primary)]">
        {copied ? t("copied") : done}
      </output>
      {refused && <CopyRefusedNotice instead="select" />}
      {outcome?.kind === "refused" && (
        <ErrorLine className="text-sm">
          {t(`refused.${refusalOf(outcome.why)}`)}
        </ErrorLine>
      )}
    </>
  );
}
