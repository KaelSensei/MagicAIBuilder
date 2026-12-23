"use client";
/**
 * Creates a token named in the player's language ("Jeton Soldier 1/1").
 *
 * Context: playtest, the UI. The engine writes no sentence of its own, so the words around a
 * token's name come from here with the token. Not responsible for: which tokens the deck can make
 * (`lib/deck/token-library.ts`); a creature type stays in English, as the rules text prints it.
 *
 * @module components/playtest/useCreateToken
 */
import { useCallback } from "react";
import { useTranslations } from "next-intl";
import type { TokenLibraryEntry } from "@/lib/deck/token-library";
import { usePlaytestStore } from "@/lib/playtest/store";

/** @returns puts one token or emblem of the deck on the battlefield */
export function useCreateToken(): (token: TokenLibraryEntry) => void {
  const t = useTranslations("playtest.battlefield");
  const createToken = usePlaytestStore((state) => state.createToken);

  return useCallback(
    (token) => {
      // An emblem already carries the name of the card that gives it.
      if (token.kind === "emblem") return createToken(token);
      const { name, power } = token;
      const label = t("tokenName", { name, power: power ?? "none" });
      return createToken({ ...token, label });
    },
    [t, createToken]
  );
}
