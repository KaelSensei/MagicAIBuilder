"use client";

import { useTranslations } from "next-intl";

/** What a player hears while their reports load. */
export default function Loading() {
  const t = useTranslations("problemReport.mine");
  return (
    <output aria-busy="true" className="sr-only">
      {t("loading")}
    </output>
  );
}
