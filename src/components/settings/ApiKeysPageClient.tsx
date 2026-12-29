"use client";
/**
 * API key management.
 *
 * The screen is built around one fact: a token is shown once and is not
 * recoverable. So the reveal is a blocking panel the user must actively
 * dismiss, not a toast that disappears on its own — a toast would let a
 * credential scroll away while its owner was looking elsewhere, and the only
 * remedy would be minting a second key and revoking the first.
 */
import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Check, Copy, KeyRound, Loader2, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { useApiKeys, type ApiKeySummary } from "@/hooks/useApiKeys";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
// From `scopes`, never `keys`: the latter imports node:crypto, and pulling it
// into a client component would ship the minting code to the browser.
import { API_SCOPES } from "@/lib/api/scopes";
import type { HelpPanelId } from "@/lib/help/help-panels";
import { EmptyState } from "@/components/help/EmptyState";
import { WhatsThisPanel } from "@/components/help/WhatsThisPanel";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";
import { useProofRequest } from "./reauth/useProofRequest";

/** Expiry choices offered; `0` means "until revoked". */
const EXPIRY_CHOICES = [0, 30, 90, 365] as const;

function FreshTokenPanel({
  token,
  onDismiss,
}: {
  readonly token: string;
  readonly onDismiss: () => void;
}) {
  const t = useTranslations("settings");
  // The key is never shown again, so a refused copy must be read before the
  // panel is dismissed. It is on screen: one click selects the whole of it.
  const [copied, copy, refused] = useCopyToClipboard();

  return (
    <section
      aria-labelledby="fresh-token-heading"
      className="rounded-lg border border-[var(--accent)] bg-[var(--surface)] p-4 space-y-3"
    >
      <h2
        id="fresh-token-heading"
        className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]"
      >
        <ShieldAlert className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
        {t("apiKeys.tokenOnce.title")}
      </h2>
      <p className="text-xs text-[var(--text-secondary)]">
        {t("apiKeys.tokenOnce.body")}
      </p>
      <div className="flex items-center gap-2">
        <code className="flex-1 min-w-0 select-all break-all rounded bg-[var(--surface-hover)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]">
          {token}
        </code>
        <button
          type="button"
          onClick={() => void copy(token)}
          className="shrink-0 flex [@media(pointer:coarse)]:min-h-11 items-center gap-1.5 rounded border border-[var(--line)] px-3 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {copied ? t("apiKeys.tokenOnce.copied") : t("apiKeys.tokenOnce.copy")}
        </button>
      </div>
      {refused && <CopyRefusedNotice instead="select" />}
      <button
        type="button"
        onClick={onDismiss}
        className="[@media(pointer:coarse)]:min-h-11 rounded bg-[var(--accent)] px-3 py-1.5 text-xs text-[var(--on-accent)] hover:bg-[var(--accent-hover)] transition-colors"
      >
        {t("apiKeys.tokenOnce.dismiss")}
      </button>
    </section>
  );
}

function KeyRow({
  apiKey,
  onRevoke,
}: {
  readonly apiKey: ApiKeySummary;
  readonly onRevoke: (id: string) => void;
}) {
  const t = useTranslations("settings");
  const format = useFormatter();
  const [confirming, setConfirming] = useState(false);
  const revoked = apiKey.revokedAt !== null;
  const expired =
    apiKey.expiresAt !== null && new Date(apiKey.expiresAt).getTime() <= Date.now();

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--line)] p-3">
      {/* Only the key fades: at 60% its status tag would not be readable. */}
      <div
        className={cn("min-w-0 flex-1", (revoked || expired) && "opacity-60")}
      >
        <p className="truncate text-sm font-medium text-[var(--text-primary)]">
          {apiKey.name}
        </p>
        <p className="font-mono text-xs text-[var(--text-secondary)]">
          {apiKey.displayPrefix}…
        </p>
        <p className="mt-1 text-[0.6875rem] text-[var(--text-secondary)]">
          {apiKey.scopes.join(", ")} ·{" "}
          {apiKey.lastUsedAt
            ? t("apiKeys.lastUsed", {
                date: format.dateTime(new Date(apiKey.lastUsedAt)),
              })
            : t("apiKeys.neverUsed")}
        </p>
      </div>

      {revoked && (
        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--tone-danger-fill)] px-2 py-0.5 text-[0.6875rem] text-[var(--tone-danger)]">
          <StatusIcon status="error" className="h-3 w-3" />
          {t("apiKeys.revoked")}
        </span>
      )}
      {!revoked && expired && (
        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--tone-warning-fill)] px-2 py-0.5 text-[0.6875rem] text-[var(--tone-warning)]">
          <StatusIcon status="warn" className="h-3 w-3" />
          {t("apiKeys.expired")}
        </span>
      )}

      {!revoked &&
        (confirming ? (
          <span className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onRevoke(apiKey.id)}
              className="[@media(pointer:coarse)]:min-h-11 rounded bg-red-600 px-2 py-1 text-xs text-white hover:bg-red-700 transition-colors"
            >
              {t("apiKeys.confirmRevoke")}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="[@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {t("apiKeys.cancel")}
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="shrink-0 flex [@media(pointer:coarse)]:min-h-11 items-center gap-1.5 rounded border border-[var(--line)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:border-[var(--tone-danger)] hover:text-[var(--tone-danger)] transition-colors"
            // Revocation is immediate and cannot be undone, so the label names
            // the key rather than saying "revoke" twenty times over.
            aria-label={t("apiKeys.revokeNamed", { name: apiKey.name })}
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            {t("apiKeys.revoke")}
          </button>
        ))}
    </li>
  );
}

interface ApiKeysPageClientProps {
  /** The help panels the account dismissed, as the page's server read them; null when it could not. */
  readonly dismissedPanels: readonly HelpPanelId[] | null;
}

export function ApiKeysPageClient({ dismissedPanels }: ApiKeysPageClientProps) {
  const t = useTranslations("settings");
  const {
    keys,
    isLoading,
    isSubmitting,
    error,
    freshToken,
    createKey,
    revokeKey,
    dismissFreshToken,
  } = useApiKeys();

  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<readonly string[]>(["decks:read"]);
  const [expiresInDays, setExpiresInDays] = useState<number>(0);

  const { ask, dialog } = useProofRequest();

  const canSubmit = name.trim().length > 0 && scopes.length > 0 && !isSubmitting;

  // `SyntheticEvent`, not `FormEvent`: React's own types deprecate the latter
  // ("FormEvent doesn't actually exist"). A handler taking the base event is
  // still assignable to `onSubmit`.
  async function submit(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSubmit) await create();
  }

  async function create() {
    const created = await createKey(
      {
        name: name.trim(),
        scopes,
        expiresInDays: expiresInDays === 0 ? undefined : expiresInDays,
      },
      (proof) => ask(proof, () => void create())
    );
    if (created) setName("");
  }

  function toggleScope(scope: string) {
    setScopes((current) =>
      current.includes(scope)
        ? current.filter((s) => s !== scope)
        : [...current, scope]
    );
  }

  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto p-6 space-y-6"
    >
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-xl font-semibold text-[var(--text-primary)]">
          <KeyRound className="w-5 h-5 text-[var(--accent-text)]" aria-hidden="true" />
          {t("apiKeys.title")}
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">{t("apiKeys.intro")}</p>
      </header>
      <WhatsThisPanel panel="api-keys" dismissed={dismissedPanels} />

      {freshToken && (
        <FreshTokenPanel token={freshToken} onDismiss={dismissFreshToken} />
      )}
      {dialog}

      {error && <ErrorLine className="text-sm">{error}</ErrorLine>}

      <form
        onSubmit={submit}
        className="space-y-3 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--lumen-shadow-sm)]"
      >
        <div className="space-y-1">
          <label
            htmlFor="api-key-name"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            {t("apiKeys.nameLabel")}
          </label>
          <input
            id="api-key-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            placeholder={t("apiKeys.namePlaceholder")}
            className="w-full rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--background)] px-4 py-2.5 text-sm text-[var(--text-primary)] shadow-[var(--lumen-shadow-sm)]"
          />
        </div>

        <fieldset className="space-y-1">
          <legend className="text-xs font-medium text-[var(--text-secondary)]">
            {t("apiKeys.scopesLabel")}
          </legend>
          <div className="flex flex-wrap gap-3">
            {API_SCOPES.map((scope) => (
              <label key={scope} className="flex [@media(pointer:coarse)]:min-h-11 items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={scopes.includes(scope)}
                  onChange={() => toggleScope(scope)}
                  className="accent-[var(--accent)]"
                />
                <code className="text-[var(--text-primary)]">{scope}</code>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="space-y-1">
          <label
            htmlFor="api-key-expiry"
            className="block text-xs font-medium text-[var(--text-secondary)]"
          >
            {t("apiKeys.expiryLabel")}
          </label>
          <select
            id="api-key-expiry"
            value={expiresInDays}
            onChange={(e) => setExpiresInDays(Number(e.target.value))}
            className="[@media(pointer:coarse)]:min-h-11 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--background)] px-4 py-2.5 text-sm text-[var(--text-primary)] shadow-[var(--lumen-shadow-sm)]"
          >
            {EXPIRY_CHOICES.map((days) => (
              <option key={days} value={days}>
                {days === 0
                  ? t("apiKeys.expiryNever")
                  : t("apiKeys.expiryDays", { days })}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={!canSubmit}
          className="flex [@media(pointer:coarse)]:min-h-11 items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent)] px-4 py-2.5 text-sm text-[var(--on-accent)] shadow-[var(--lumen-shadow-sm)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          {isSubmitting ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="w-4 h-4" aria-hidden="true" />
          )}
          {t("apiKeys.create")}
        </button>
      </form>

      <section aria-labelledby="api-keys-list-heading" className="space-y-2">
        <h2
          id="api-keys-list-heading"
          className="text-xs font-medium text-[var(--text-secondary)]"
        >
          {t("apiKeys.existing")}
        </h2>

        {isLoading && <p className="text-sm text-[var(--text-secondary)]">{t("apiKeys.loading")}</p>}

        {!isLoading && keys.length === 0 && (
          <EmptyState help="your-account">{t("apiKeys.empty")}</EmptyState>
        )}

        {keys.length > 0 && (
          <ul className="space-y-2">
            {keys.map((apiKey) => (
              // `KeyRow` is the <li> itself — wrapping it in another would nest
              // list items, which is invalid and confuses a screen reader's
              // item count.
              <KeyRow
                key={apiKey.id}
                apiKey={apiKey}
                onRevoke={(id) => void revokeKey(id)}
              />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
