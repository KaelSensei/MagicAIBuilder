import { LoaderCircle } from "lucide-react";
import { cn } from "@/components/ui/utils";

interface DeckSaveIndicatorProps {
  readonly saving: boolean;
  readonly label: string;
}

/**
 * Displays non-blocking deck persistence activity without shifting the title bar.
 *
 * `<output>` is the native status region: a polite live region that assistive
 * technology announces without moving focus.
 */
export function DeckSaveIndicator({ saving, label }: DeckSaveIndicatorProps) {
  return (
    <output
      aria-label={saving ? label : undefined}
      className={cn(
        "flex min-w-4 items-center gap-1 text-[0.6875rem] text-[var(--text-secondary)] transition-opacity",
        saving ? "opacity-100" : "pointer-events-none opacity-0"
      )}
    >
      <LoaderCircle aria-hidden="true" className="h-3 w-3 animate-spin" />
      <span className="hidden sm:inline">{label}</span>
    </output>
  );
}
