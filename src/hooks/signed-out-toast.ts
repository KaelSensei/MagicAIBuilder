/**
 * The message for a change to the collection that failed because the session has
 * ended, raised away from the collection page, whose own notice offers sign-in.
 *
 * Collection context, pure.
 *
 * @module hooks/signed-out-toast
 */
import type { LocalizedToast } from "@/hooks/useToast";

/**
 * @param name - the card whose change was not saved
 * @returns the toast, with the link to sign in: trying again cannot work
 */
export function signedOutToast(name: string): LocalizedToast {
  return {
    key: "collection.notSaved.signedOut",
    values: { name },
    offersSignIn: true,
  };
}
