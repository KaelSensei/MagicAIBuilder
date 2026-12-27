"use client";

import { useTranslations } from "next-intl";

/** What a moderator hears while the problem reports load. */
export default function Loading() {
  const t = useTranslations("problemReport.inbox");
  return (
    <output aria-busy="true" className="sr-only">
      {t("loading")}
    </output>
  );
}
