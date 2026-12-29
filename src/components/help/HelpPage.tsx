/**
 * The column every page of the help centre is laid out in: its title
 * first, and the way to the report form last.
 *
 * Site context, ui; no state, rendered on the server.
 *
 * @module components/help/HelpPage
 */
import type { ReactNode } from "react";
import { BODY_CLASS } from "@/components/methods/MethodLayout";
import { StillStuck } from "./StillStuck";

/**
 * @param above - what stands over the title, such as the way back to the index
 * @param intro - one sentence that says what the page answers
 */
export function HelpPage({
  above,
  title,
  intro,
  children,
}: {
  readonly above?: ReactNode;
  readonly title: string;
  readonly intro: string;
  readonly children: ReactNode;
}) {
  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 pt-10 pb-20 sm:px-8"
    >
      <div className="flex flex-col items-start gap-3">
        {above}
        <h1 className="text-[28px] leading-9 font-semibold tracking-tight">
          {title}
        </h1>
        <p className={`${BODY_CLASS} text-[var(--text-secondary)]`}>{intro}</p>
      </div>
      {children}
      <StillStuck />
    </main>
  );
}
