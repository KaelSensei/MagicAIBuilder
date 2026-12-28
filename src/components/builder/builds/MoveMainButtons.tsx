"use client";
/**
 * The two ways to move the main build from the build on screen, and the lazy entries to their
 * dialogs (I-55 5.1, 5.3).
 *
 * Deck building (ui), loaded with `BuildScreen`. Each dialog arrives once the screen is idle or its
 * button is pressed.
 *
 * @module builder/builds/MoveMainButtons
 */
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowUpToLine, Crown } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type { MoveMainDialogProps } from "./MoveMainDialog";

/** The promotion's code, in a chunk of its own. */
export const promoteCode = onDemandPart("PromoteDialog", () =>
  import("./PromoteDialog").then((module) => module.PromoteDialog)
);

/** The code of "Make this the main build", in a chunk of its own. */
export const makeMainCode = onDemandPart("MakeMainDialog", () =>
  import("./MakeMainDialog").then((module) => module.MakeMainDialog)
);

type OnBuild = Pick<MoveMainDialogProps, "address" | "build">;

/** The buttons, each with its dialog. */
export function MoveMainButtons(props: OnBuild) {
  const t = useTranslations("builder.builds");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <DialogButton
        {...props}
        part={promoteCode}
        icon={<ArrowUpToLine className="h-4 w-4" aria-hidden />}
        label={t("promote.open")}
        title={t("promote.title")}
      />
      <DialogButton
        {...props}
        part={makeMainCode}
        icon={<Crown className="h-4 w-4" aria-hidden />}
        label={t("makeMain.open")}
        title={t("makeMain.title", { name: props.build.build.name })}
      />
    </div>
  );
}

function DialogButton({
  part,
  icon,
  label,
  title,
  ...props
}: OnBuild & {
  readonly part: OnDemandPart<(props: MoveMainDialogProps) => ReactNode>;
  readonly icon: ReactNode;
  readonly label: string;
  readonly title: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  return (
    <>
      <Button
        variant="secondary"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        {icon}
        {label}
      </Button>
      <OnDemandDialog part={part} open={isOpen} title={title} onClose={close}>
        {(MoveDialog) => (
          <MoveDialog {...props} open={isOpen} onClose={close} />
        )}
      </OnDemandDialog>
    </>
  );
}
