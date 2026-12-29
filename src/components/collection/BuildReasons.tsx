/**
 * Which builds of a deck are the reason for the copies it needs, in words (I-55 8.1, 8.2).
 *
 * Collection context (ui): the acquisition plan and the dialog "Decks using…".
 *
 * @module components/collection/BuildReasons
 */
import { useTranslations } from "next-intl";
import { z } from "zod";

/** The builds, as the plan and the usage routes answer them: absent for none. */
export const buildReasonsSchema = z
  .array(
    z.object({
      id: z.string(),
      name: z.string(),
      quantity: z.number().int().positive(),
      assembledSeparately: z.boolean(),
    })
  )
  .default([]);

/** Props of {@link BuildReasons}. */
export interface BuildReasonsProps {
  readonly builds: z.infer<typeof buildReasonsSchema>;
}

/** The end of a deck's line; nothing when the main build alone needs its copies. */
export function BuildReasons({ builds }: BuildReasonsProps) {
  const t = useTranslations("collection.usage");
  return builds.map(({ id, name, quantity, assembledSeparately }) => (
    <span key={id} className="[overflow-wrap:anywhere]">
      {", "}
      {t(assembledSeparately ? "forSeparateBuild" : "becauseOfBuild", {
        name,
        count: quantity,
      })}
    </span>
  ));
}
