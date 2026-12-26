/**
 * What the builder's Share button opens, in one chunk of its own (I-71 slice
 * 7): the share popover's panel, and the embed dialog the panel leads to.
 * `SharePopover` loads it on demand; nothing else imports it.
 *
 * @module components/deck/share-menu
 */
export { OwnerEmbedDialogSlot } from "./OwnerEmbedDialogSlot";
export { SharePopoverPanel } from "./SharePopoverPanel";
