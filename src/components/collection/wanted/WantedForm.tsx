"use client";
/**
 * The form of one wanted card, to add it or to change it.
 *
 * Collection context (ui). It keeps what the player typed until the list has saved it: a refusal
 * says why under the fields, and the same button tries again.
 *
 * @module components/collection/wanted/WantedForm
 */
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import {
  fieldsOf,
  type FormPrinting,
  type WantedFormValues,
} from "@/lib/collection/wanted/wanted-form";
import type { WantedFields as Fields } from "@/lib/collection/wanted/wanted-item";
import type { WantedRefusal } from "@/lib/collection/wanted/wanted-list-requests";
import { PrintingChoice } from "./PrintingChoice";
import { WantedFields } from "./WantedFields";

interface WantedFormProps {
  /** What the form is about, read out as it opens. */
  readonly heading: string;
  /** What the form opens on; later values are ignored. */
  readonly initial: {
    readonly values: WantedFormValues;
    readonly printing: FormPrinting;
  };
  readonly submitLabel: string;
  /** Sends the choices. @returns why they were not saved, or null once the caller closes the form */
  readonly onSubmit: (
    fields: Fields,
    printing: FormPrinting
  ) => Promise<WantedRefusal | null>;
  readonly onCancel: () => void;
}

/** What the last press of the submit button came to. */
type Sending = "idle" | "badQuantity" | "saving" | WantedRefusal;

const isRefusal = (sending: Sending): sending is WantedRefusal =>
  sending !== "idle" && sending !== "badQuantity" && sending !== "saving";

export function WantedForm({
  heading,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: WantedFormProps) {
  const t = useTranslations("collection.wanted");
  const [values, setValues] = useState(initial.values);
  const [printing, setPrinting] = useState(initial.printing);
  const [sending, setSending] = useState<Sending>("idle");
  const isSending = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The button that opened the form has left the page, or is behind it.
  useEffect(() => headingRef.current?.focus(), []);

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (isSending.current) return;
    const fields = fieldsOf(values);
    if (!fields) {
      setSending("badQuantity");
      return;
    }
    isSending.current = true;
    setSending("saving");
    const why = await onSubmit(fields, printing);
    isSending.current = false;
    setSending(why ?? "idle");
  };

  return (
    <form
      noValidate
      onSubmit={(event) => void submit(event)}
      className="space-y-4"
    >
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="text-base font-semibold break-words text-[var(--text-primary)] outline-none"
      >
        {heading}
      </h2>
      <PrintingChoice printing={printing} onChoose={setPrinting} />
      <WantedFields
        values={values}
        printing={printing}
        isQuantityRefused={sending === "badQuantity"}
        onChange={(changed) => setValues((kept) => ({ ...kept, ...changed }))}
      />
      {isRefusal(sending) && (
        <ErrorLine className="text-sm">{t(`refused.${sending}`)}</ErrorLine>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          {t("form.cancel")}
        </Button>
        {/* Not `disabled` while it saves: the browser would take the focus off it. */}
        <Button type="submit" aria-disabled={sending === "saving"}>
          {sending === "saving" ? t("form.saving") : submitLabel}
        </Button>
      </div>
    </form>
  );
}
