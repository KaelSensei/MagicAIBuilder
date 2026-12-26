/**
 * The shared button: three looks (filled, quiet outline, ghost) and four
 * sizes, at the control radius.
 *
 * Shared kernel (app shell). `buttonVariants` is the one source of its
 * classes: `Button` renders it as a `<button>`, and `ButtonLink` (its own
 * module, so that this one stays free of next-intl) renders it as a localized
 * link, so a call to action and a form button cannot drift apart
 * (master plan P1-50).
 *
 * @module components/ui/Button
 */
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes, Ref } from "react";
import { focusRingClassName } from "@/components/ui/focus";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";

/**
 * The class list of a button for a variant and a size; primary and small when
 * none is given.
 *
 * Sizes: `sm` and `md` are the in-app buttons, `lg` the landing's call to
 * action, `icon` a square around one icon. On a touch screen each is at least
 * 44 px high, and `icon` 44 px wide too (I-117 requirement 6.1). Pass the caller's classes
 * after it through `cn`, so a spacing utility they add replaces the base one.
 * Keyboard focus is the shared `--focus-ring` outline of `focus.ts`.
 */
export const buttonVariants = cva(
  `inline-flex items-center justify-center gap-1.5 ${TOUCH_MIN_HEIGHT} font-medium transition-colors ${focusRingClassName} disabled:cursor-not-allowed disabled:opacity-50`,
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--accent)] text-[var(--on-accent)] shadow-[var(--lumen-shadow-sm)] hover:bg-[var(--accent-hover)]",
        secondary:
          "border border-[var(--line)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--border)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]",
        ghost:
          "text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]",
      },
      size: {
        sm: "rounded-[var(--radius-control)] px-3.5 py-2 text-sm",
        md: "rounded-[var(--radius-control)] px-4 py-2.5 text-sm",
        lg: "rounded-[var(--radius-control)] px-5 py-2.5 text-sm",
        icon: `rounded-[var(--radius-control)] p-2 ${TOUCH_MIN_WIDTH}`,
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "sm",
    },
  }
);

/** The `variant` and `size` props shared by `Button` and `ButtonLink`. */
export type ButtonVariantProps = VariantProps<typeof buttonVariants>;

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonVariantProps {
  /** The `<button>` itself, for a caller that gives it focus. */
  readonly ref?: Ref<HTMLButtonElement>;
}

/**
 * The shared button. Primary is filled in `--accent` under an `--on-accent`
 * label, at most one per view; secondary is a quiet outline on a hairline.
 * A plain `button` unless the caller asks for `submit`, so a button inside a
 * form never submits it by accident.
 *
 * @param props - native button attributes plus `variant` and `size`
 */
export function Button({
  className,
  variant,
  size,
  type = "button",
  ...props
}: Readonly<ButtonProps>) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
