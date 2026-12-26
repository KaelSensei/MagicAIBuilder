/**
 * The deck editor over the builder's phone toolbar, whose Layout button opens
 * the editor's display sheet, as the builder page mounts them. Shared by the
 * tests of what the sheet does.
 *
 * @module deck/testing/editor-under-toolbar
 */
import { useRef, useState, type ComponentProps } from "react";
import { BuilderPhoneToolbar } from "@/components/builder/BuilderPhoneToolbar";
import { DeckEditor } from "@/components/deck/DeckEditor";

const nothing = () => undefined;

/** `DeckEditor` with the toolbar under it; needs the page's drag context around it. */
export function EditorUnderToolbar(
  editor: Readonly<Omit<ComponentProps<typeof DeckEditor>, "display">>
) {
  const [isOpen, setIsOpen] = useState(false);
  const layoutButtonRef = useRef<HTMLButtonElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <DeckEditor
        {...editor}
        display={{
          isOpen,
          onClose: () => setIsOpen(false),
          buttonRef: layoutButtonRef,
        }}
      />
      <BuilderPhoneToolbar
        activePanel="deck"
        onShowPanel={nothing}
        onQuickAdd={nothing}
        onLayout={() => setIsOpen(true)}
        onMore={nothing}
        layoutButtonRef={layoutButtonRef}
        moreButtonRef={moreButtonRef}
      />
    </>
  );
}
