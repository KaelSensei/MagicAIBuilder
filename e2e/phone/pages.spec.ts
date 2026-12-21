/**
 * The phone gate for the signed-out pages of {@link PHONE_PAGES}: no sideways
 * scroll at 360 px, a one-row header, and a menu that reaches every link
 * (I-117 slice 1).
 *
 * @module e2e/phone/pages
 */
import { definePhoneGateTests } from "./phone-gate";

definePhoneGateTests({ signedIn: false });
