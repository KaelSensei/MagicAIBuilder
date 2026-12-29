"use client";
/**
 * The first step of a paste: the text, what it may hold, and the button that checks it.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/PasteText
 */
import { useEffect, useId, useRef, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { textAreaShellClassName } from "@/components/ui/Input";
import { cn } from "@/components/ui/utils";
import { MAX_PASTED_LINES } from "@/lib/collection/wanted/pasted-list";
import type { PasteProblem } from "@/lib/collection/wanted/weigh-paste";
import { FIELD_LABEL } from "./form-fields";
import type { PasteFlow } from "./use-paste-wanted";
import { usePasteWords } from "./use-paste-words";

interface PasteTextProps {
  readonly flow: PasteFlow;
  /** Whether the field takes the focus as it appears; the dialog places it on opening. */
  readonly takesFocus: boolean;
  readonly onClose: () => void;
}

/** Why the text was not checked, in a sentence. */
function useProblemWords(): (problem: PasteProblem) => string {
  const t = useTranslations("collection.wanted.paste");
  const words = usePasteWords();
  return (problem) => {
    switch (problem.kind) {
      case "empty":
        return t("empty");
      case "tooLong":
        return t("tooLong", { count: problem.lines, max: MAX_PASTED_LINES });
      case "refused":
        return words.refused(problem.why, "checking");
      default: {
        const unhandled: never = problem;
        return unhandled;
      }
    }
  };
}

export function PasteText({ flow, takesFocus, onClose }: PasteTextProps) {
  const t = useTranslations("collection.wanted");
  const problemWords = useProblemWords();
  const { busy, problem, text } = flow;
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (takesFocus) field.current?.focus();
  }, [takesFocus]);

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    void flow.check();
  };

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <div className="space-y-1">
        <label htmlFor={id} className={FIELD_LABEL}>
          {t("paste.label")}
        </label>
        <textarea
          ref={field}
          id={id}
          value={text}
          onChange={(event) => flow.write(event.target.value)}
          readOnly={busy !== null}
          rows={9}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-invalid={problem !== null && problem.kind !== "refused"}
          aria-describedby={`${id}-help`}
          className={cn(textAreaShellClassName, "font-mono")}
        />
      </div>
      <div id={`${id}-help`} className="space-y-1">
        <p>{t("paste.help", { max: MAX_PASTED_LINES })}</p>
        <p>{t("paste.example")}</p>
      </div>
      {problem && (
        <ErrorLine className="text-sm">{problemWords(problem)}</ErrorLine>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          {t("form.close")}
        </Button>
        {/* Not `disabled` while it checks: the browser would take the focus off it. */}
        <Button type="submit" aria-disabled={busy !== null}>
          {t(busy === null ? "paste.check" : `paste.${busy}`)}
        </Button>
      </div>
    </form>
  );
}
