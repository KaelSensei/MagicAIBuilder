"use client";
/**
 * The name of a project, in the dialog that creates one and in the one that renames it.
 *
 * Deck building context (ui).
 *
 * @module components/deck/projects/ProjectNameField
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { MAX_PROJECT_NAME } from "@/lib/deck/projects/deck-project";

/** The small label above a field of the project dialogs. */
export const PROJECT_FIELD_LABEL =
  "block text-xs font-medium text-[var(--text-secondary)]";

interface ProjectNameFieldProps {
  readonly value: string;
  readonly onChange: (name: string) => void;
}

export function ProjectNameField({ value, onChange }: ProjectNameFieldProps) {
  const t = useTranslations("projects.form");
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={PROJECT_FIELD_LABEL}>
        {t("name")}
      </label>
      <Input
        id={id}
        value={value}
        maxLength={MAX_PROJECT_NAME}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        className={cn(TOUCH_MIN_HEIGHT, "w-full")}
      />
    </div>
  );
}
