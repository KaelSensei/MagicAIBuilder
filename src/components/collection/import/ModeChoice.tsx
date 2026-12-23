"use client";
/**
 * How the file's counts are applied to the cards the player already owns.
 *
 * Collection context, page UI.
 *
 * @module components/collection/import/ModeChoice
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/components/ui/utils";
import type { ImportMode } from "@/lib/collection/import/import-plan";
import { TOUCH_TARGET } from "./StepFooter";

const MODES = [
  { mode: "replace", label: "mode.replace", hint: "mode.replaceHint" },
  { mode: "add", label: "mode.add", hint: "mode.addHint" },
] as const;

/** Two radio buttons, each with what it does. */
export function ModeChoice({
  mode: chosen,
  disabled,
  onChange,
}: {
  readonly mode: ImportMode;
  readonly disabled: boolean;
  readonly onChange: (mode: ImportMode) => void;
}) {
  const t = useTranslations("collection.import.preview");
  const name = useId();
  return (
    <fieldset disabled={disabled} className="space-y-2 border-0 p-0">
      <legend className="mb-2 font-medium">{t("mode.legend")}</legend>
      {MODES.map(({ mode, label, hint }) => (
        <div key={mode}>
          <label className={cn(TOUCH_TARGET, "flex items-center gap-2")}>
            <input
              type="radio"
              name={name}
              value={mode}
              aria-describedby={`${name}-${mode}`}
              checked={mode === chosen}
              onChange={() => onChange(mode)}
              className="accent-[var(--accent)]"
            />
            {t(label)}
          </label>
          <p
            id={`${name}-${mode}`}
            className="pl-5 text-xs text-[var(--text-secondary)]"
          >
            {t(hint)}
          </p>
        </div>
      ))}
    </fieldset>
  );
}
