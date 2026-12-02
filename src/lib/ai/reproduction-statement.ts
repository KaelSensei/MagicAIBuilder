/**
 * Whether the same brief would produce the same plan, and which provider and
 * model made the result (I-02 slice 5, requirements 3.1 and 3.2).
 *
 * A sampled call does not reproduce. A placeholder list does, because no
 * model was asked. A result that names neither a provider nor a model is
 * unstated: it must not claim the plan would come back the same.
 *
 * A provider's brand and a model's id are proper names, shown as sent. The
 * placeholder's provider and model are words, so the player's language names
 * them (`deck.ai.reproductionPlaceholderProvider` and `…Model`).
 *
 * @module ai/reproduction-statement
 */

/** The call that produced a copilot result, as the result may state it. */
export interface ModelCallIdentity {
  readonly provider: string;
  readonly model: string;
  /** True when the provider samples, so one brief need not return one plan. */
  readonly sampled: boolean;
}

/**
 * The identity a route states when no model was asked and it answered with
 * its built-in list. On the wire it is an identifier, never shown: its values
 * are the English words earlier releases displayed, kept so a page loaded
 * before this one still reads a name.
 */
const PLACEHOLDER_CALL: ModelCallIdentity = {
  provider: "MagicAIBuilder demo",
  model: "placeholder",
  sampled: false,
};

/** What the result may say about reproducing the same brief. */
export type ReproductionStatement =
  | {
      readonly kind: "stated";
      readonly provider: string;
      readonly model: string;
      readonly sameBrief: "reproducible" | "not-reproducible";
    }
  /** The built-in list: the same brief returns the same list. */
  | { readonly kind: "placeholder" }
  | { readonly kind: "unstated"; readonly missing: "provider" | "model" };

/** True when the call is the placeholder, every field included. */
function isPlaceholderCall(call: ModelCallIdentity): boolean {
  return (
    call.provider === PLACEHOLDER_CALL.provider &&
    call.model === PLACEHOLDER_CALL.model &&
    call.sampled === PLACEHOLDER_CALL.sampled
  );
}

/**
 * The statement for one call.
 *
 * @param call - the provider, the model and whether the call was sampled
 * @returns placeholder for the built-in list; stated with the names; or
 *   unstated when a name is blank
 */
export function reproductionStatement(
  call: ModelCallIdentity
): ReproductionStatement {
  if (isPlaceholderCall(call)) return { kind: "placeholder" };
  const provider = call.provider.trim();
  const model = call.model.trim();
  if (provider.length === 0) return { kind: "unstated", missing: "provider" };
  if (model.length === 0) return { kind: "unstated", missing: "model" };
  return {
    kind: "stated",
    provider,
    model,
    sameBrief: call.sampled ? "not-reproducible" : "reproducible",
  };
}

/**
 * The identity for a metered call, or the placeholder when there was no model.
 *
 * @param call - the route's model call, or null for the built-in list
 * @returns the identity the result states
 */
export function identityForModelCall(
  call: { readonly provider: "anthropic" | "openai"; readonly model: string } | null
): ModelCallIdentity {
  if (call === null) return modelCallIdentity("mock", "placeholder");
  return modelCallIdentity(call.provider, call.model);
}

/**
 * The identity a build or suggestion route puts on its done event. A provider
 * is named by its brand, which no locale translates; a model by its id.
 *
 * @param provider - the route's provider, or `mock` for the placeholder
 * @param model - the model id the route called; ignored for `mock`
 * @returns the identity the result states: sampled for a provider, not for
 *   the placeholder, which returns the same list for the same brief
 */
export function modelCallIdentity(
  provider: "anthropic" | "openai" | "mock",
  model: string
): ModelCallIdentity {
  if (provider === "mock") return PLACEHOLDER_CALL;
  return {
    provider: provider === "openai" ? "OpenAI" : "Anthropic",
    model,
    sampled: true,
  };
}

/**
 * Reads the call identity a done or rejected event carries. Anything else is
 * not a call.
 *
 * @param value - the event's `reproduction` field
 * @returns the identity, or null when the field is absent, incomplete or of
 *   the wrong type
 */
export function readModelCallIdentity(value: unknown): ModelCallIdentity | null {
  if (typeof value !== "object" || value === null) return null;
  if (!("provider" in value) || !("model" in value) || !("sampled" in value)) {
    return null;
  }
  const { provider, model, sampled } = value;
  if (typeof provider !== "string" || typeof model !== "string") return null;
  if (typeof sampled !== "boolean") return null;
  return { provider, model, sampled };
}

/**
 * The statement a build event's `reproduction` field makes.
 *
 * A field this client cannot read counts as absent, as every other field of
 * the event does (`useAIDeckBuild`), so the result neither names a call nor
 * claims a plan from a field it could not read.
 *
 * @param value - the field as received, untrusted
 * @returns null when the event has no such field (a server that predates it)
 *   or one that is not a complete call; otherwise the call's statement,
 *   unstated when a name is blank
 */
export function readReproductionStatement(
  value: unknown
): ReproductionStatement | null {
  const identity = readModelCallIdentity(value);
  if (identity === null) return null;
  return reproductionStatement(identity);
}
