"use client";
/**
 * The last step of the AI deck wizard: the plan the player reviews before the
 * build, in the player's language.
 *
 * Deck building (ui). The sentences are fixed, not written by a model:
 * `createDeckPlan` picks them from the player's answers and this step words
 * them from `deck.wizardPlan`. The copilot reads the English ones; a test
 * keeps the two alike.
 *
 * @module deck/DeckWizardPlan
 */
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { bracketRules, type BracketRule } from "@/lib/ai/bracket-brief";
import { createDeckPlan, type DeckPlanRequest } from "@/lib/ai/deck-plan";

const COLOR_NAME_KEYS = {
  W: "colorWhite",
  U: "colorBlue",
  B: "colorBlack",
  R: "colorRed",
  G: "colorGreen",
  C: "colorColorless",
} as const satisfies Readonly<
  Record<DeckPlanRequest["colors"][number], string>
>;

/** The limits the build must respect, in the player's language and in the plan's order. */
function usePlanConstraints(request: DeckPlanRequest): readonly string[] {
  const t = useTranslations("deck.wizardPlan");
  const tWizard = useTranslations("deck.wizard");
  const { budget, commanderName, bracket } = request;
  const colors = request.colors
    .map((color) => tWizard(COLOR_NAME_KEYS[color]))
    .join(", ");
  const ruleText = (rule: BracketRule): string => {
    switch (rule.kind) {
      case "someGameChangers":
        return t("rules.someGameChangers", {
          max: rule.max,
          fastMana: rule.fastMana,
          cards: rule.fastManaCards,
        });
      case "expectedTurns":
        return t("rules.expectedTurns", { turns: rule.turns });
      default:
        return t(`rules.${rule.kind}`);
    }
  };

  return [
    t("constraints.colors", { colors }),
    commanderName
      ? t("constraints.commander", { name: commanderName })
      : t("constraints.anyCommander", { colors }),
    budget === null
      ? t("constraints.noBudget")
      : t("constraints.budget", { budget }),
    t(`brackets.${bracket}`),
    ...bracketRules(bracket).map(ruleText),
  ];
}

function PlanSection({
  title,
  className,
  children,
}: {
  readonly title: string;
  readonly className: string;
  readonly children: ReactNode;
}) {
  return (
    <section className={`rounded-xl border p-4 ${className}`}>
      <h3 className="mb-2 text-xs font-medium text-[var(--text-secondary)]">
        {title}
      </h3>
      {children}
    </section>
  );
}

const PLAIN_SECTION = "border-[var(--line)] bg-[var(--surface)]";

/**
 * The gameplan, the win conditions, the roles and the limits of the build.
 *
 * @param request - the player's answers, as the build will send them
 */
export function DeckWizardPlan({
  request,
}: {
  readonly request: DeckPlanRequest;
}) {
  const t = useTranslations("deck.wizardPlan");
  const tWizard = useTranslations("deck.wizard");
  const constraints = usePlanConstraints(request);
  const { strategyId, roles } = createDeckPlan(request);
  const words = `strategies.${strategyId ?? "general"}` as const;
  const { strategy } = request;

  return (
    <div className="grid gap-3 w-full max-w-lg mx-auto sm:grid-cols-2">
      <PlanSection
        title={tWizard("planGameplan")}
        className="border-[var(--accent)]/30 bg-[var(--accent)]/5 sm:col-span-2"
      >
        <p className="text-sm leading-relaxed text-[var(--text-primary)]">
          {t(`${words}.gameplan`, { strategy })}
        </p>
      </PlanSection>

      <PlanSection
        title={tWizard("planWinConditions")}
        className={PLAIN_SECTION}
      >
        <ul className="list-disc space-y-2 pl-4 text-sm text-[var(--text-primary)] marker:text-[var(--accent-text)]">
          <li>{t(`${words}.firstWin`, { strategy })}</li>
          <li>{t(`${words}.secondWin`)}</li>
        </ul>
      </PlanSection>

      <PlanSection title={tWizard("planRoles")} className={PLAIN_SECTION}>
        {/* One role per line: a French role name does not fit half a phone. */}
        <dl className="space-y-1.5 text-xs">
          {roles.map(({ id, target }) => (
            <div
              key={id}
              className="flex justify-between gap-2 text-[var(--text-secondary)]"
            >
              <dt>{t(`roles.${id}`)}</dt>
              <dd className="shrink-0 font-medium text-[var(--text-primary)]">
                {target}
              </dd>
            </div>
          ))}
        </dl>
      </PlanSection>

      <PlanSection
        title={tWizard("planConstraints")}
        className={`${PLAIN_SECTION} sm:col-span-2`}
      >
        <ul className="flex flex-wrap gap-2">
          {constraints.map((constraint) => (
            <li
              key={constraint}
              className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--background)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
            >
              {constraint}
            </li>
          ))}
        </ul>
      </PlanSection>
    </div>
  );
}
