"use client";
/**
 * What the embed dialog holds for a public deck: the theme, the preview, the
 * code to paste and its copy button (I-36 requirement 2.1).
 *
 * Community context (ui). The preview is the embed itself, at the address the
 * code names, so what the player sees is what their readers will see.
 *
 * @module components/deck/EmbedSnippetPanel
 */
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { textAreaShellClassName } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { deckEmbedPath, type EmbedTheme } from "@/lib/embed/embed-options";
import { EMBED_SANDBOX, embedSnippet } from "@/lib/embed/embed-snippet";
import { servedLocaleFor } from "@/lib/seo/alternates";

/** The deck the code shows. */
export interface EmbedSnippetPanelProps {
  readonly deckId: string;
  readonly deckName: string;
}

/** The code to paste, and the button that copies it and says so aloud. */
function SnippetCode({ snippet }: { readonly snippet: string }) {
  const t = useTranslations("deck.embed");
  const [copied, copy, refused] = useCopyToClipboard();
  const Icon = copied ? Check : Copy;

  return (
    <div className="space-y-2">
      <textarea
        readOnly
        value={snippet}
        aria-label={t("snippet")}
        onFocus={(event) => event.currentTarget.select()}
        className={cn(
          textAreaShellClassName,
          "h-28 resize-none font-mono text-xs [overflow-wrap:anywhere]"
        )}
      />
      {refused ? <CopyRefusedNotice instead="select" /> : null}
      <Button
        onClick={() => void copy(snippet)}
        className={cn("w-full", TOUCH_MIN_HEIGHT)}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
        {copied ? t("copied") : t("copy")}
      </Button>
      {/* A button whose name changes is not read again by every screen reader. */}
      <output className="sr-only">{copied ? t("copied") : null}</output>
    </div>
  );
}

/**
 * The panel. The code names the address of the site the player is on, in the
 * language they read it in.
 */
export function EmbedSnippetPanel({
  deckId,
  deckName,
}: EmbedSnippetPanelProps) {
  const t = useTranslations("deck.embed");
  const lang = servedLocaleFor(useLocale());
  const [theme, setTheme] = useState<EmbedTheme>("auto");
  const path = deckEmbedPath(deckId, { theme, lang });
  const snippet = embedSnippet({
    src: `${globalThis.location.origin}${path}`,
    title: t("frameTitle", { deck: deckName }),
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--text-secondary)]">{t("intro")}</p>
      <SegmentedControl
        aria-label={t("theme")}
        size="touch"
        fullWidth
        options={[
          { value: "auto", label: t("themeAuto") },
          { value: "light", label: t("themeLight") },
          { value: "dark", label: t("themeDark") },
        ]}
        value={theme}
        onChange={setTheme}
      />
      <iframe
        src={path}
        title={t("preview")}
        sandbox={EMBED_SANDBOX}
        className="h-64 w-full rounded-[var(--lumen-radius-lg)] border border-[var(--line)]"
      />
      <SnippetCode snippet={snippet} />
      <p className="text-xs text-[var(--text-secondary)]">{t("publicOnly")}</p>
    </div>
  );
}
