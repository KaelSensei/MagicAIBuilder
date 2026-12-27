/**
 * What the info button of each statistic says, taken from the glossary and the
 * methods, so that a word has one definition on the whole site (I-64
 * requirements 2.6 and 4.2).
 *
 * Site context, pure. It runs when the texts are written, not in the browser:
 * `src/content/help-tips/<locale>.json` holds its result, one language and the
 * registered statistics only, because the builder has no room for the glossary
 * (`perf-budgets.json`). The test beside those files fails when one is stale.
 *
 * @module help/stat-definitions
 */
import {
  GLOSSARY_PATH,
  type LocalizedTerm,
  type TermBasis,
} from "@/lib/glossary/term";
import {
  METHODS_PATH,
  type LocalizedMethod,
  type MethodEvidence,
} from "@/lib/methods/method";
import { helpArticlePath } from "./help-paths";
import {
  STAT_REGISTRY,
  type StatTarget,
  type TipStatId,
} from "./stat-registry";

/** The explanation of one statistic, in one language. */
export interface StatDefinition {
  readonly name: string;
  /** Whose definition it is, or what the figure rests on. */
  readonly basis: string;
  readonly definition: string;
  /** Where to read more: a locale-free path of this site. */
  readonly link: { readonly path: string; readonly words: string };
}

/** The explanations of every statistic that has an info button. */
export type StatDefinitions = Readonly<Record<TipStatId, StatDefinition>>;

/** What the explanations are taken from, all in the same language. */
export interface DefinitionSources {
  readonly terms: readonly LocalizedTerm[];
  readonly methods: readonly LocalizedMethod[];
  readonly words: {
    readonly basis: Readonly<Record<TermBasis, string>>;
    readonly evidence: Readonly<Record<MethodEvidence, string>>;
    /** The words of the link to an article, to the glossary and to a method. */
    readonly readMore: string;
    readonly glossary: string;
    readonly method: string;
  };
}

/** The entry `id` names. @throws when there is none: the registry points at nothing. */
function entryOf<Entry extends { readonly id: string }>(
  entries: readonly Entry[],
  id: string
): Entry {
  const entry = entries.find((one) => one.id === id);
  if (entry === undefined) throw new Error(`Nothing explains "${id}"`);
  return entry;
}

/** The explanation behind one target; null for a figure with a button of its own. */
function definitionOf(
  target: StatTarget,
  { terms, methods, words }: DefinitionSources
): StatDefinition | null {
  switch (target.kind) {
    case "button":
      return null;
    case "term": {
      const { id, name, definition, basis } = entryOf(terms, target.id);
      return {
        name,
        basis: words.basis[basis],
        definition,
        link:
          target.article === undefined
            ? { path: `${GLOSSARY_PATH}#${id}`, words: words.glossary }
            : { path: helpArticlePath(target.article), words: words.readMore },
      };
    }
    case "method": {
      const { id, name, definition, evidence } = entryOf(methods, target.id);
      return {
        name,
        basis: words.evidence[evidence],
        definition,
        link: { path: `${METHODS_PATH}#${id}`, words: words.method },
      };
    }
    default: {
      const exhaustive: never = target;
      return exhaustive;
    }
  }
}

/**
 * The explanation of each statistic that has an info button, by its name.
 *
 * @throws when the registry names a term or a method that does not exist
 */
export function statDefinitions(
  sources: DefinitionSources
): Readonly<Record<string, StatDefinition>> {
  return Object.fromEntries(
    Object.entries<StatTarget>(STAT_REGISTRY).flatMap(([stat, target]) => {
      const definition = definitionOf(target, sources);
      return definition === null ? [] : [[stat, definition]];
    })
  );
}
