"use client";
/**
 * A password field, and under it why the form refused what it holds. The reason
 * is tied to the field and read aloud when it appears.
 *
 * @module components/auth/RefusablePasswordField
 */
import { useId, type ReactNode } from "react";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { PasswordField, type PasswordFieldProps } from "./PasswordField";

/** Props of {@link RefusablePasswordField}. */
export interface RefusablePasswordFieldProps extends Omit<
  PasswordFieldProps,
  "id" | "invalid" | "errorId"
> {
  /** The field's id, for a page that names it; one of its own otherwise. */
  readonly id?: string;
  /** Why the password was refused, or null. */
  readonly refusal: ReactNode;
}

/** The field and its reason. */
export function RefusablePasswordField({
  id,
  refusal,
  ...field
}: RefusablePasswordFieldProps) {
  const ownId = useId();
  const refusalId = `${ownId}-refusal`;
  const isRefused = refusal !== null;
  return (
    <div className="space-y-1">
      <PasswordField
        {...field}
        id={id ?? ownId}
        invalid={isRefused}
        errorId={isRefused ? refusalId : undefined}
      />
      {isRefused && (
        <ErrorLine id={refusalId} className="text-sm">
          {refusal}
        </ErrorLine>
      )}
    </div>
  );
}
