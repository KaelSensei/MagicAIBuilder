"use client";
/**
 * Adding an authenticator app: the QR code and the same key as text, what
 * losing everything means, then the app's first code (I-61 requirement 4.2).
 *
 * The code is drawn from squares the site's own server worked out: no image is
 * asked from anyone, and the key is in no address.
 *
 * @module components/settings/security/two-step/TwoStepSetup
 */
import { useEffect, useId, useRef, useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { EndOthersBox } from "@/components/settings/security/EndOthersBox";
import { Button } from "@/components/ui/Button";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { Input } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import type { AppToAdd } from "@/lib/auth/account-security/security-contract";
import type { FirstCodeForm } from "./two-step-request";

/** The light border a reader needs, in squares (ISO/IEC 18004: four on each side). */
const QUIET = 4;

/** Props of {@link TwoStepSetup}. */
export interface TwoStepSetupProps {
  readonly app: AppToAdd;
  readonly busy: boolean;
  /** The last code was refused: the field takes the focus. */
  readonly isCodeRefused: boolean;
  readonly onConfirm: (form: FirstCodeForm) => void;
  readonly onCancel: () => void;
}

/** The panel. Its title takes the focus when it opens. */
export function TwoStepSetup({
  app,
  busy,
  isCodeRefused,
  onConfirm,
  onCancel,
}: TwoStepSetupProps) {
  const t = useTranslations("settings.security.twoStep.setup");
  const codeId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<FirstCodeForm>({
    code: "",
    endOtherSessions: true,
  });
  useEffect(() => headingRef.current?.focus(), []);
  useEffect(() => {
    if (isCodeRefused) codeRef.current?.focus();
  }, [isCodeRefused]);

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!busy) onConfirm(form);
  };

  return (
    <form onSubmit={submit} className="max-w-md space-y-4">
      <h3
        ref={headingRef}
        tabIndex={-1}
        className="font-semibold text-[var(--text-primary)]"
      >
        {t("heading")}
      </h3>
      <p className="rounded-lg border border-[var(--tone-warning-border)] bg-[var(--tone-warning-fill)] px-3 py-2 text-[var(--text-primary)]">
        {t("warning")}
      </p>
      <p>{t("scan")}</p>
      <QrImage qr={app.qr} label={t("qr")} />
      <AppKeyText appKey={app.key} />
      <div className="space-y-1">
        <label
          htmlFor={codeId}
          className="block font-medium text-[var(--text-primary)]"
        >
          {t("codeLabel")}
        </label>
        <Input
          ref={codeRef}
          id={codeId}
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          value={form.code}
          onChange={(event) => setForm({ ...form, code: event.target.value })}
          aria-invalid={isCodeRefused}
          className="w-full"
        />
      </div>
      <EndOthersBox
        label={t("endOthers")}
        checked={form.endOtherSessions}
        onChange={(endOtherSessions) => setForm({ ...form, endOtherSessions })}
      />
      <SetupButtons busy={busy} onCancel={onCancel} />
    </form>
  );
}

function SetupButtons({
  busy,
  onCancel,
}: Pick<TwoStepSetupProps, "busy" | "onCancel">) {
  const t = useTranslations("settings.security.twoStep.setup");
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="submit"
        size="md"
        // Not `disabled`: the browser would take the focus off it.
        aria-disabled={busy}
        className={cn(TOUCH_MIN_HEIGHT, "aria-disabled:opacity-50")}
      >
        {busy ? t("confirming") : t("confirm")}
      </Button>
      <Button
        variant="secondary"
        size="md"
        onClick={onCancel}
        className={TOUCH_MIN_HEIGHT}
      >
        {t("cancel")}
      </Button>
    </div>
  );
}

/** Black on white in both themes: some apps cannot read the reverse. */
function QrImage({
  qr: { size, path },
  label,
}: {
  readonly qr: AppToAdd["qr"];
  readonly label: string;
}) {
  const side = size + 2 * QUIET;
  return (
    // `relative` keeps the hidden text here: placed against the page, it would lengthen it.
    <div className="relative">
      <p className="sr-only">{label}</p>
      <svg
        aria-hidden="true"
        viewBox={`${-QUIET} ${-QUIET} ${side} ${side}`}
        shapeRendering="crispEdges"
        className="w-full max-w-56 rounded-lg bg-white"
      >
        <path d={path} fill="#000" />
      </svg>
    </div>
  );
}

/** The key in groups of four, for a player who types it. */
function AppKeyText({ appKey }: { readonly appKey: string }) {
  const t = useTranslations("settings.security.twoStep.setup");
  const [copied, copy, refused] = useCopyToClipboard();
  return (
    <div className="space-y-2">
      <p>{t("typeKey")}</p>
      <p className="select-all font-mono text-[var(--text-primary)] [overflow-wrap:anywhere]">
        {appKey.match(/.{1,4}/g)?.join(" ")}
      </p>
      <Button
        variant="secondary"
        onClick={() => void copy(appKey)}
        className={TOUCH_MIN_HEIGHT}
      >
        <span aria-live="polite">{copied ? t("keyCopied") : t("copyKey")}</span>
      </Button>
      {refused && <CopyRefusedNotice instead="select" />}
    </div>
  );
}
