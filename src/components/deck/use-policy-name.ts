"use client";
/**
 * The name a mulligan policy of the opening simulation is shown by: in the form that offers it and
 * beside the figures it gave (I-21 requirement 3.2).
 *
 * Deck analysis (client). Not responsible for: what the policy does (`keep-policy.ts`) or the
 * sentences that state it (`OpeningSimulationKeepRule`).
 *
 * @module components/deck/use-policy-name
 */
import { useTranslations } from "next-intl";
import {
  KEPT_LANDS,
  type KeepPolicy,
} from "@/lib/playtest/opening-simulation/keep-policy";

/** @returns a function from a policy to its name in the player's language */
export function usePolicyName(): (policy: KeepPolicy) => string {
  const t = useTranslations("deck");
  return (policy) =>
    policy === "lands"
      ? t("openingSimulation.policy.lands", { ...KEPT_LANDS })
      : t("openingSimulation.policy.bracket", {
          bracket: policy,
          name: t(`bracket.name.${policy}`),
        });
}
