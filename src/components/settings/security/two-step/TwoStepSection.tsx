"use client";
/**
 * Two-step sign-in on Settings → Security: whether it is on, how many recovery
 * codes are left, and the ways to turn it on and off (I-61 requirements 4.1 to
 * 4.5).
 *
 * @module components/settings/security/two-step/TwoStepSection
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import type { ListedTwoStep } from "@/lib/auth/account-security/security-contract";
import { RecoveryCodesPanel } from "./RecoveryCodesPanel";
import { RenewCodesDialog } from "./RenewCodesDialog";
import { TurnOffTwoStepDialog } from "./TurnOffTwoStepDialog";
import { TwoStepSetup } from "./TwoStepSetup";
import { useTwoStep } from "./useTwoStep";

/** Props of {@link TwoStepSection}. */
export interface TwoStepSectionProps {
  readonly twoStep: ListedTwoStep;
  /** Whether a passkey can turn it off. */
  readonly hasPasskey: boolean;
  /** Something changed: read the account again. */
  readonly onChanged: () => void;
}

/** The section, inside the page's `<main>`; nothing where it is neither on nor offered. */
export function TwoStepSection(props: TwoStepSectionProps) {
  const { isOn, isOffered } = props.twoStep;
  return isOn || isOffered ? <Section {...props} /> : null;
}

function Section({ twoStep, hasPasskey, onChanged }: TwoStepSectionProps) {
  const t = useTranslations("settings.security.twoStep");
  const change = useTwoStep(twoStep.isOn, onChanged);
  const { news, panel } = change;
  const refusal = news?.kind === "refused" ? news.why : null;

  return (
    <section
      aria-labelledby="two-step-heading"
      className="space-y-3 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 text-sm text-[var(--text-secondary)] shadow-[var(--lumen-shadow-sm)]"
    >
      <h2
        ref={change.headingRef}
        id="two-step-heading"
        tabIndex={-1}
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("heading")}
      </h2>
      <p>{t("explain")}</p>
      <output className="block text-[var(--text-primary)] empty:hidden">
        {news?.kind === "done" ? news.message : null}
      </output>
      {panel.kind === "codes" && (
        <RecoveryCodesPanel
          codes={panel.codes}
          areRenewed={panel.areRenewed}
          onDone={change.close}
        />
      )}
      {panel.kind === "setup" && (
        <TwoStepSetup
          app={panel.app}
          busy={change.busy}
          isCodeRefused={refusal === "wrong-code"}
          onConfirm={(form) => void change.confirm(form)}
          onCancel={change.close}
        />
      )}
      {panel.kind === "none" && <State twoStep={twoStep} />}
      {refusal && (
        <ErrorLine className="text-sm">{t(`failure.${refusal}`)}</ErrorLine>
      )}
      {panel.kind === "none" && (
        <Actions twoStep={twoStep} hasPasskey={hasPasskey} change={change} />
      )}
      {change.dialog}
    </section>
  );
}

/** Whether it is on, and what the player should know of it. */
function State({
  twoStep: { isOn, isOffered, recoveryCodesLeft },
}: Pick<TwoStepSectionProps, "twoStep">) {
  const t = useTranslations("settings.security.twoStep");
  return (
    <>
      <p className="font-medium text-[var(--text-primary)]">
        {isOn ? t("on") : t("off")}
      </p>
      {isOn && <p>{t("codesLeft", { count: recoveryCodesLeft })}</p>}
      {isOn && !isOffered && (
        <p className="text-[var(--text-primary)]">{t("unavailable")}</p>
      )}
    </>
  );
}

interface ActionsProps extends Pick<
  TwoStepSectionProps,
  "twoStep" | "hasPasskey"
> {
  readonly change: ReturnType<typeof useTwoStep>;
}

/** The buttons, and the questions two of them ask. */
function Actions({ twoStep, hasPasskey, change }: ActionsProps) {
  const t = useTranslations("settings.security.twoStep");
  const [asked, setAsked] = useState<"off" | "renew" | null>(null);
  const close = () => setAsked(null);
  const buttons = twoStep.isOn
    ? ([
        ["renew", () => setAsked("renew")],
        ["turnOff", () => setAsked("off")],
      ] as const)
    : ([["turnOn", () => void change.start()]] as const);

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {buttons.map(([label, act]) => (
          <Button
            key={label}
            variant="secondary"
            size="md"
            aria-disabled={change.busy}
            onClick={() => !change.busy && act()}
            className={TOUCH_MIN_HEIGHT}
          >
            {t(label)}
          </Button>
        ))}
      </div>
      {asked === "renew" && (
        <RenewCodesDialog
          codesLeft={twoStep.recoveryCodesLeft}
          onConfirm={() => {
            close();
            void change.renew();
          }}
          onClose={close}
        />
      )}
      {asked === "off" && (
        <TurnOffTwoStepDialog
          hasPasskey={hasPasskey}
          onOff={(endedOthers, count) => {
            close();
            void change.turnedOff(endedOthers, count);
          }}
          onProofNeeded={(proof) => {
            close();
            change.ask(proof, () => setAsked("off"));
          }}
          onClose={close}
        />
      )}
    </>
  );
}
