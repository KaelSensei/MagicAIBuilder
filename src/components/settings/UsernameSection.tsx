"use client";
/**
 * "Username" on Settings → Account: the player chooses or changes the username
 * their public page, `/u/<username>`, is found under.
 *
 * Checks the rule before it asks (`lib/social/username-rule`), so a typing
 * mistake costs no request; the route checks again, and it alone knows which
 * usernames are taken. Its anchor is where `/profile` and the builder's notice
 * send a player who has none.
 *
 * @module components/settings/UsernameSection
 */
import { useId, useRef, useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Input } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import {
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  usernameProblem,
  type UsernameProblem,
} from "@/lib/social/username-rule";
import { minutesFrom } from "./retry-after";
import {
  requestUsername,
  type UsernameAnswer,
  type UsernameRefusal,
} from "./username-request";

/** Where the save stands. Each reason names its message in the catalogs. */
type SaveState =
  | { readonly kind: "idle" | "saving" }
  | { readonly kind: "saved"; readonly username: string }
  | {
      readonly kind: "refused";
      readonly reason: UsernameProblem | UsernameRefusal;
    }
  | Extract<UsernameAnswer, { readonly kind: "rate-limited" }>;

/** The states that say why nothing was saved. */
type Refusal = Extract<
  SaveState,
  { readonly kind: "refused" | "rate-limited" }
>;

const LENGTHS = { min: USERNAME_MIN_LENGTH, max: USERNAME_MAX_LENGTH };

/** The form's state and what sending it does. `onSaved` receives the stored form. */
function useUsernameForm(
  initialUsername: string | null,
  onSaved: (username: string) => void
) {
  const [typed, setTyped] = useState(initialUsername ?? "");
  const [state, setState] = useState<SaveState>({ kind: "idle" });
  const inputRef = useRef<HTMLInputElement>(null);

  async function save(wanted: string) {
    setState({ kind: "saving" });
    const answer = await requestUsername(wanted);
    if (answer.kind === "saved") {
      onSaved(answer.username);
      setTyped(answer.username);
    }
    setState(answer);
  }

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.kind === "saving") return;
    const wanted = typed.trim();
    const problem = usernameProblem(wanted);
    if (problem === null) {
      void save(wanted);
      return;
    }
    setState({ kind: "refused", reason: problem });
    inputRef.current?.focus();
  }

  return { typed, setTyped, state, submit, inputRef };
}

/** Why nothing was saved, and when to try again if that is known. */
function RefusalWords({ refusal }: { readonly refusal: Refusal }) {
  const t = useTranslations("settings.account.username");
  if (refusal.kind === "refused") {
    return t(`refused.${refusal.reason}`, LENGTHS);
  }
  return refusal.retryAfterSeconds === null
    ? t("tooManyAttemptsLater")
    : t("tooManyAttempts", { minutes: minutesFrom(refusal.retryAfterSeconds) });
}

interface UsernameSectionProps {
  /** The username the account has, or null while the player has chosen none. */
  readonly initialUsername: string | null;
}

/** The field, its rules and its errors, and the word that it was saved. */
function UsernameForm({
  initialUsername,
  onSaved,
}: UsernameSectionProps & {
  readonly onSaved: (username: string) => void;
}) {
  const t = useTranslations("settings.account.username");
  const { typed, setTyped, state, submit, inputRef } = useUsernameForm(
    initialUsername,
    onSaved
  );
  const id = useId();
  const refusal =
    state.kind === "refused" || state.kind === "rate-limited" ? state : null;

  return (
    <form onSubmit={submit} noValidate className="space-y-2">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-[var(--text-primary)]"
      >
        {t("label")}
      </label>
      <div className="flex flex-wrap gap-2">
        <Input
          ref={inputRef}
          id={id}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={state.kind === "refused"}
          aria-describedby={refusal ? `${id}-error ${id}-rules` : `${id}-rules`}
          className={cn("min-w-0 flex-1 basis-48", TOUCH_MIN_HEIGHT)}
        />
        <Button type="submit" size="md" disabled={state.kind === "saving"}>
          {state.kind === "saving" ? t("saving") : t("save")}
        </Button>
      </div>
      {refusal && (
        <ErrorLine id={`${id}-error`} className="text-sm">
          <RefusalWords refusal={refusal} />
        </ErrorLine>
      )}
      <p id={`${id}-rules`} className="text-xs text-[var(--text-secondary)]">
        {t("rules", LENGTHS)}
      </p>
      <output className="block text-sm break-words text-[var(--text-primary)]">
        {state.kind === "saved" && t("saved", { username: state.username })}
      </output>
    </form>
  );
}

/** The section, with a link to the player's page once they have a username. */
export function UsernameSection({ initialUsername }: UsernameSectionProps) {
  const t = useTranslations("settings.account.username");
  const [username, setUsername] = useState(initialUsername);
  const headingId = useId();

  return (
    <section
      id="username"
      aria-labelledby={headingId}
      className="space-y-3 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--lumen-shadow-sm)]"
    >
      <h2
        id={headingId}
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("heading")}
      </h2>
      <p className="text-sm text-[var(--text-secondary)]">
        {t("explain")}
        {username !== null && ` ${t("changeMovesPage")}`}
      </p>
      <UsernameForm initialUsername={initialUsername} onSaved={setUsername} />
      {username !== null && (
        <Link
          href={`/u/${username}`}
          className={cn(
            "inline-flex items-center text-sm text-[var(--accent-text)] underline underline-offset-2",
            TOUCH_MIN_HEIGHT
          )}
        >
          {t("viewPage")}
        </Link>
      )}
    </section>
  );
}
