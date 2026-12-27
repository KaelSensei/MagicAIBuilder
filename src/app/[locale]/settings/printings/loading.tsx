"use client";

import { useTranslations } from "next-intl";

/** Route fallback that says the printing rule is loading. */
export default function Loading() {
  const t = useTranslations("settings.printings");
  return (
    <output aria-busy="true" className="sr-only">
      {t("loading")}
    </output>
  );
}
