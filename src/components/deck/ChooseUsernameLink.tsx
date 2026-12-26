"use client";
/**
 * Beside the builder's switch of a public deck: tells an owner without a
 * username to choose one, since their profile, which lists their public decks,
 * is found under it.
 *
 * Deck (ui), loaded on demand by `DeckVisibilityToggle`, and only for a public
 * deck. It asks `GET /api/user/username`: the session does not carry the
 * username. A failed read shows nothing: this is a hint, and the builder must
 * not claim that a username is missing when it does not know.
 *
 * @module components/deck/ChooseUsernameLink
 */
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { isRecord } from "@/lib/guards";

/** Whether the signed-in player has a username. Rejects when the answer does not say. */
async function hasUsername(): Promise<boolean> {
  const response = await fetch("/api/user/username");
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body: unknown = await response.json();
  if (!isRecord(body)) throw new Error("Unreadable username answer");
  return typeof body.username === "string";
}

/** The link to Settings → Account, or nothing. Needs a query client. */
export function ChooseUsernameLink() {
  const t = useTranslations("deck.visibility");
  const { data } = useQuery({
    queryKey: ["own-username", "is-chosen"],
    queryFn: hasUsername,
    // Asked again each time it is shown: the player may be back from choosing one.
    staleTime: 0,
  });
  if (data !== false) return null;
  return (
    <Link
      href="/settings/account#username"
      className="inline-flex min-h-6 items-center self-start text-xs text-[var(--accent-text)] underline underline-offset-2 [@media(pointer:coarse)]:min-h-11"
    >
      {t("chooseUsername")}
    </Link>
  );
}
