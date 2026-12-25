"use client";

import { useTranslations } from "next-intl";
import { EditorRouteSkeleton } from "@/components/layout/RouteSkeleton";
import { useBuilderPanelsPreferencesStore } from "@/lib/ui/builder-panels-preferences";

/** Route fallback that preserves the editor workspace during navigation. */
export default function Loading() {
  const t = useTranslations("builder");
  const beside = useBuilderPanelsPreferencesStore((state) => state.beside);
  return <EditorRouteSkeleton label={t("loading")} beside={beside} />;
}
