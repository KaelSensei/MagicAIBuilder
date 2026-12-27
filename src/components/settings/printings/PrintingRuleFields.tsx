"use client";
/**
 * The choices that make a printing rule: what goes first, what is left out, and
 * whether the player's own copies come before (I-57 requirements 1.2 to 1.5 and
 * 2.4).
 *
 * @module components/settings/printings/PrintingRuleFields
 */
import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  EXCLUSION_FIELDS,
  type PrintingPreferenceFields,
} from "@/lib/printing/printing-preference";
import {
  PLAIN_ORDERS,
  PREFERRED_FRAMES,
  PRINTING_EXCLUSIONS,
} from "@/lib/printing/printing-rule";

const LEGEND_CLASS = "text-sm font-medium text-[var(--text-primary)]";
const ORDERS = [...PLAIN_ORDERS, "frame"] as const;

/** One choice, whose whole line is the target: 44 px high on every screen. */
function Choice({
  type,
  name,
  isChecked,
  onChange,
  children,
}: {
  readonly type: "radio" | "checkbox";
  readonly name?: string;
  readonly isChecked: boolean;
  readonly onChange: (isChecked: boolean) => void;
  readonly children: ReactNode;
}) {
  return (
    <label className="flex min-h-11 items-center gap-2.5 text-sm text-[var(--text-primary)]">
      <input
        type={type}
        name={name}
        checked={isChecked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 shrink-0 accent-[var(--accent)]"
      />
      {children}
    </label>
  );
}

interface PrintingRuleFieldsProps {
  readonly fields: PrintingPreferenceFields;
  readonly onChange: (fields: PrintingPreferenceFields) => void;
}

function OrderChoice({ fields, onChange }: PrintingRuleFieldsProps) {
  const t = useTranslations("settings.printings.fields");
  const name = useId();
  return (
    <fieldset>
      <legend className={LEGEND_CLASS}>{t("order")}</legend>
      {ORDERS.map((order) => (
        <Choice
          key={order}
          type="radio"
          name={name}
          isChecked={order === fields.order}
          onChange={() =>
            onChange({
              ...fields,
              order,
              frame: order === "frame" ? PREFERRED_FRAMES[0] : null,
            })
          }
        >
          {t(`orders.${order}`)}
        </Choice>
      ))}
    </fieldset>
  );
}

function FrameChoice({ fields, onChange }: PrintingRuleFieldsProps) {
  const t = useTranslations("settings.printings.fields");
  const name = useId();
  return (
    <fieldset className="border-l border-[var(--line)] pl-4">
      <legend className={LEGEND_CLASS}>{t("frame")}</legend>
      {PREFERRED_FRAMES.map((frame) => (
        <Choice
          key={frame}
          type="radio"
          name={name}
          isChecked={frame === fields.frame}
          onChange={() => onChange({ ...fields, frame })}
        >
          {t(`frames.${frame}`)}
        </Choice>
      ))}
    </fieldset>
  );
}

export function PrintingRuleFields({
  fields,
  onChange,
}: PrintingRuleFieldsProps) {
  const t = useTranslations("settings.printings");
  return (
    <div className="space-y-4">
      <OrderChoice fields={fields} onChange={onChange} />
      {fields.order === "frame" && (
        <FrameChoice fields={fields} onChange={onChange} />
      )}
      <fieldset>
        <legend className={LEGEND_CLASS}>{t("fields.exclusions")}</legend>
        {PRINTING_EXCLUSIONS.map((group) => (
          <Choice
            key={group}
            type="checkbox"
            isChecked={fields[EXCLUSION_FIELDS[group]]}
            onChange={(isChecked) =>
              onChange({ ...fields, [EXCLUSION_FIELDS[group]]: isChecked })
            }
          >
            {t(`groups.${group}`)}
          </Choice>
        ))}
      </fieldset>
      <fieldset>
        <legend className={LEGEND_CLASS}>{t("fields.collection")}</legend>
        <Choice
          type="checkbox"
          isChecked={fields.ownedFirst}
          onChange={(ownedFirst) => onChange({ ...fields, ownedFirst })}
        >
          {t("fields.ownedFirst")}
        </Choice>
      </fieldset>
    </div>
  );
}
