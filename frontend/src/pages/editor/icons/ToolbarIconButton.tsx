import React, { useCallback, useEffect, useState } from "react";
import type { MutableRefObject, RefObject } from "react";
import { createPortal } from "react-dom";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { IconPicker, TRIGGER_TEST_ID } from "./IconPicker";
import { placeIcon, prepareIconFile } from "./insertIcon";
import type { IconEntry } from "./iconCatalog";

const DESKTOP_SLOT = ".App-toolbar .Stack_horizontal";
const MOBILE_SLOT = ".App-toolbar-content";
const MOBILE_EDITOR = ".excalidraw--mobile";
const EDITOR_ROOT = ".excalidraw";

const findSlot = (container: HTMLElement): HTMLElement | null =>
  container.querySelector(MOBILE_EDITOR)
    ? container.querySelector<HTMLElement>(MOBILE_SLOT)
    : container.querySelector<HTMLElement>(DESKTOP_SLOT);

// excalidraw has no slot for extra tools and remounts its tool bar, so follow whichever one is mounted
const useToolbarSlot = (
  containerRef: RefObject<HTMLElement>,
): HTMLElement | null => {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const refresh = () => {
      const found = findSlot(container);
      setSlot((current) => (current === found ? current : found));
    };
    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(container, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [containerRef]);
  return slot;
};

type ToolbarIconButtonProps = {
  containerRef: RefObject<HTMLElement>;
  excalidrawAPIRef: MutableRefObject<any>;
};

export const ToolbarIconButton: React.FC<ToolbarIconButtonProps> = ({
  containerRef,
  excalidrawAPIRef,
}) => {
  const slot = useToolbarSlot(containerRef);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const close = useCallback(() => setAnchor(null), []);

  const pick = useCallback(
    async (icon: IconEntry) => {
      close();
      const api = excalidrawAPIRef.current;
      if (!api) return;
      try {
        const prepared = await prepareIconFile(icon);
        if (excalidrawAPIRef.current !== api) return;
        placeIcon(api, prepared);
        // keyboard shortcuts only reach excalidraw while its container has focus
        containerRef.current?.querySelector<HTMLElement>(EDITOR_ROOT)?.focus();
      } catch {
        toast.error(`Could not insert ${icon.label}`);
      }
    },
    [close, containerRef, excalidrawAPIRef],
  );

  if (!slot) return null;
  return (
    <>
      {createPortal(
        <button
          type="button"
          className="ToolIcon ToolIcon_size_medium excalidash-icon-trigger"
          title="Insert icon"
          aria-label="Insert icon"
          aria-expanded={anchor !== null}
          data-testid={TRIGGER_TEST_ID}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) =>
            setAnchor((open) =>
              open ? null : event.currentTarget.getBoundingClientRect(),
            )
          }
        >
          <div className="ToolIcon__icon">
            <Plus size={18} strokeWidth={2} />
          </div>
        </button>,
        slot,
      )}
      {anchor ? (
        <IconPicker anchor={anchor} onPick={pick} onClose={close} />
      ) : null}
    </>
  );
};
