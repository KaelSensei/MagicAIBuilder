"use client";
/**
 * The name of a build to create.
 *
 * Deck building (ui), loaded with the dialogs that create a build.
 *
 * @module builder/builds/BuildNameField
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/Input";
import { MAX_BUILD_NAME_LENGTH } from "@/lib/deck/builds/build-limits";
import { FIELD_LABEL } from "./field-label";

/** The field, with its label. */
export function BuildNameField({
  name,
  onName,
}: {
  readonly name: string;
  readonly onName: (name: string) => void;
}) {
  const t = useTranslations("builder.builds.create");
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={FIELD_LABEL}>
        {t("name")}
      </label>
      <Input
        id={id}
        value={name}
        maxLength={MAX_BUILD_NAME_LENGTH}
        onChange={(event) => onName(event.target.value)}
        autoComplete="off"
        className="w-full"
      />
    </div>
  );
}
