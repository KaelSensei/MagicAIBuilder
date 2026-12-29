"use client";

/**
 * The password field of the sign-in and sign-up forms and of the change of
 * password, with a button that shows what was typed (I-61 requirement 5.2).
 *
 * It takes a password of any length and never cuts one: a `maxLength` would
 * shorten a pasted password without a word. The form that has a length rule
 * passes it as `hint` and checks it itself.
 *
 * @module components/auth/PasswordField
 */
import { useId, useState, type Ref } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { focusRingClassName } from "@/components/ui/focus";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";

/** Props of {@link PasswordField}. */
export interface PasswordFieldProps {
  readonly id: string;
  readonly label: string;
  /** What a password manager should do: fill the saved password, or offer a new one. */
  readonly autoComplete: "current-password" | "new-password";
  readonly value: string;
  readonly onChange: (password: string) => void;
  /** While the form is sent: the password is hidden, so the browser does not keep it as plain text. */
  readonly busy: boolean;
  /** The rule a new password must follow, shown above the field. */
  readonly hint?: string;
  /** The form refused this password. */
  readonly invalid?: boolean;
  /** The element that says why, while the form shows it. */
  readonly errorId?: string;
  /** The `<input>`, for a form that gives it focus. */
  readonly inputRef?: Ref<HTMLInputElement>;
}

/** A labelled password field that can show its content. */
export function PasswordField({
  id,
  label,
  autoComplete,
  value,
  onChange,
  busy,
  hint,
  invalid = false,
  errorId,
  inputRef,
}: PasswordFieldProps) {
  const t = useTranslations("auth");
  const hintId = useId();
  const [wantsShown, setWantsShown] = useState(false);
  const shown = wantsShown && !busy;
  const describedBy = [hint && hintId, errorId].filter(Boolean).join(" ");
  const Icon = shown ? EyeOff : Eye;

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-[var(--text-secondary)] mb-1"
      >
        {label}
      </label>
      {hint && (
        <p id={hintId} className="mb-1 text-xs text-[var(--text-secondary)]">
          {hint}
        </p>
      )}
      <div className="relative">
        {/* A shown password is a text field: without `spellCheck={false}`,
            some browsers send its content to an online spelling checker. */}
        <input
          ref={inputRef}
          id={id}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={describedBy || undefined}
          aria-invalid={invalid}
          className={cn(
            "w-full py-2 pl-3 pr-12 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] text-sm",
            // Edge draws its own button to show a password.
            "[&::-ms-reveal]:hidden",
            TOUCH_MIN_HEIGHT
          )}
        />
        <button
          type="button"
          aria-pressed={shown}
          aria-label={t("showPassword")}
          aria-controls={id}
          onClick={() => setWantsShown(!shown)}
          className={cn(
            "absolute inset-y-0 right-0 inline-flex w-10 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
            focusRingClassName,
            TOUCH_MIN_WIDTH
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
