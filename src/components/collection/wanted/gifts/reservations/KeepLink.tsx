"use client";
/**
 * The private link to a giver's reservations, shown once, after the first one a browser makes without
 * an account (I-56 requirement 4.7).
 *
 * Collection context (ui). The key stands after the `#`: a browser never sends that part, so it
 * reaches no server and no log.
 *
 * @module components/collection/wanted/gifts/reservations/KeepLink
 */
import { useId } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Copy } from "lucide-react";
import { FIELD_LABEL } from "@/components/collection/wanted/form-fields";
import { Button } from "@/components/ui/Button";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { Input } from "@/components/ui/Input";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { getPathname } from "@/i18n/navigation";
import {
  giftKey,
  remembersGiftKey,
} from "@/lib/collection/wanted/gifts/reservations/giver-memory";

export function KeepLink() {
  const t = useTranslations("collection.giftPage.keepLink");
  const locale = useLocale();
  const id = useId();
  const [copied, copy, refused] = useCopyToClipboard();
  const path = getPathname({ href: "/wishlist/manage", locale });
  const link = `${globalThis.location.origin}${path}#${giftKey()}`;
  const Icon = copied ? Check : Copy;
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="max-w-prose space-y-3 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] p-4"
    >
      <h3
        id={`${id}-title`}
        className="font-semibold text-[var(--text-primary)]"
      >
        {t("title")}
      </h3>
      <p>{t("intro")}</p>
      <p>{remembersGiftKey() ? t("kept") : t("notKept")}</p>
      <p>{t("warning")}</p>
      <div className="space-y-2">
        <label htmlFor={id} className={FIELD_LABEL}>
          {t("address")}
        </label>
        <Input
          id={id}
          readOnly
          value={link}
          onFocus={(event) => event.currentTarget.select()}
        />
        <Button onClick={() => void copy(link)}>
          <Icon className="size-4" aria-hidden="true" />
          {t("copy")}
        </Button>
        <output className="block font-medium text-[var(--text-primary)]">
          {copied && t("copied")}
        </output>
        {refused && <CopyRefusedNotice instead="select" />}
      </div>
    </section>
  );
}
