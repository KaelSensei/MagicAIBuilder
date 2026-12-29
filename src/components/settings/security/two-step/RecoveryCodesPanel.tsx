"use client";
/**
 * The ten recovery codes, the only time they are shown: to download, to copy or
 * to write down (I-61 requirement 4.3).
 *
 * @module components/settings/security/two-step/RecoveryCodesPanel
 */
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { downloadTextFile } from "@/lib/download-text-file";

/** Props of {@link RecoveryCodesPanel}. */
export interface RecoveryCodesPanelProps {
  readonly codes: readonly string[];
  /** They replace others, which no longer work. */
  readonly areRenewed: boolean;
  /** The player says that they have them. */
  readonly onDone: () => void;
}

/** The panel. Its title takes the focus when it opens. */
export function RecoveryCodesPanel({
  codes,
  areRenewed,
  onDone,
}: RecoveryCodesPanelProps) {
  const t = useTranslations("settings.security.twoStep.codes");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [copied, copy, refused] = useCopyToClipboard();
  useEffect(() => headingRef.current?.focus(), []);

  const download = () => {
    const lines = [t("fileTitle"), "", ...codes, "", t("fileNote"), ""];
    downloadTextFile(
      lines.join("\n"),
      `${t("fileName")}.txt`,
      "text/plain;charset=utf-8"
    );
  };

  return (
    <div className="space-y-3">
      <h3
        ref={headingRef}
        tabIndex={-1}
        className="font-semibold text-[var(--text-primary)]"
      >
        {t("heading")}
      </h3>
      <p>
        {t("explain")}
        {areRenewed && ` ${t("voided")}`}
      </p>
      <ul
        aria-label={t("list")}
        className="grid gap-x-6 gap-y-1.5 rounded-lg border border-[var(--line)] p-3 font-mono text-[var(--text-primary)] sm:grid-cols-2"
      >
        {codes.map((code) => (
          <li key={code} className="select-all [overflow-wrap:anywhere]">
            {code}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button size="md" onClick={download} className={TOUCH_MIN_HEIGHT}>
          {t("download")}
        </Button>
        <Button
          variant="secondary"
          size="md"
          onClick={() => void copy(codes.join("\n"))}
          className={TOUCH_MIN_HEIGHT}
        >
          <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
        </Button>
        <Button
          variant="secondary"
          size="md"
          onClick={onDone}
          className={TOUCH_MIN_HEIGHT}
        >
          {t("done")}
        </Button>
      </div>
      {refused && <CopyRefusedNotice instead="download" />}
    </div>
  );
}
