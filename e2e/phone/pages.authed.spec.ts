/**
 * The phone gate for the signed-in pages of {@link PHONE_PAGES}, with the
 * session `auth.setup.ts` saves (I-117 slice 1).
 *
 * @module e2e/phone/pages.authed
 */
import { definePhoneGateTests } from "./phone-gate";

definePhoneGateTests({ signedIn: true });
