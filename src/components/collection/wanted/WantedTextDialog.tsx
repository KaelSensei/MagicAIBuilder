"use client";
/**
 * The whole wanted list as text, to copy or to download, with what the text cannot say (I-56
 * requirement 1.6).
 *
 * Collection context (ui), loaded on demand by `WantedTextButtons.tsx`. The text is read at each
 * opening and shown before it is copied: a browser may refuse a copy that waited for an answer.
 *
 * @module components/collection/wanted/WantedTextDialog
 */
import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { textAreaShellClassName } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/components/ui/utils";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { WantedListUnread } from "@/lib/collection/wanted/wanted-list-requests";
import { fetchWantedText } from "@/lib/collection/wanted/wanted-text-requests";
import { downloadTextFile } from "@/lib/download-text-file";
import { FIELD_LABEL } from "./form-fields";
import { UnreadNotice } from "./UnreadNotice";

const FILE_NAME = "wanted-list.txt";

/** The text, its two buttons, and what it leaves out. */
function ListText({ text }: { readonly text: string }) {
  const t = useTranslations("collection.wanted.export");
  const [copied, copy, refused] = useCopyToClipboard();
  const id = useId();
  return (
    <>
      <div className="space-y-1">
        <label htmlFor={id} className={FIELD_LABEL}>
          {t("label")}
        </label>
        <textarea
          id={id}
          readOnly
          value={text}
          rows={9}
          aria-describedby={`${id}-note`}
          onFocus={(event) => event.currentTarget.select()}
          className={cn(textAreaShellClassName, "font-mono")}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void copy(text)}>
          {copied ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
          {t(copied ? "copied" : "copy")}
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            downloadTextFile(text, FILE_NAME, "text/plain;charset=utf-8")
          }
        >
          <Download className="size-4" aria-hidden="true" />
          {t("download")}
        </Button>
      </div>
      <output className="sr-only">{copied && t("copied")}</output>
      {refused && <CopyRefusedNotice instead="download" />}
      <p id={`${id}-note`}>{t("note")}</p>
    </>
  );
}

/** Reads the list, and says why when it cannot. */
function ListTextReader() {
  const t = useTranslations("collection.wanted");
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["wanted-list-text"],
    queryFn: fetchWantedText,
    retry: false,
    // Read at each opening: the list may have changed since.
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  if (data !== undefined) return <ListText text={data} />;
  if (isFetching || error === null) {
    return <output className="block">{t("loading")}</output>;
  }
  return (
    <UnreadNotice
      why={error instanceof WantedListUnread ? error.why : "failed"}
      onRetry={() => void refetch()}
    />
  );
}

/** The dialog. */
export function WantedTextDialog({
  open,
  onClose,
}: {
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  const t = useTranslations("collection.wanted.export");
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("title")}
      maxWidth="max-w-xl"
      className="max-h-[90dvh] overflow-y-auto"
    >
      <div className="space-y-4 px-5 py-4 text-sm text-[var(--text-secondary)]">
        <ListTextReader />
      </div>
    </Modal>
  );
}
