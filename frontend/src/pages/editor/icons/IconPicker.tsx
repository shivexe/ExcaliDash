import React, { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Loader2, Search } from "lucide-react";
import {
  ALL_SETS,
  iconUrl,
  loadIconCatalog,
  searchIcons,
  type IconCatalog,
  type IconEntry,
} from "./iconCatalog";

const RESULT_LIMIT = 160;
const PANEL_WIDTH = 360;
const PANEL_HEIGHT = 460;
const PANEL_GAP = 10;
const VIEWPORT_MARGIN = 8;
export const TRIGGER_TEST_ID = "toolbar-insert-icon";

type IconPickerProps = {
  anchor: DOMRect;
  onPick: (icon: IconEntry) => void;
  onClose: () => void;
};

// beside the + when there is room (desktop), otherwise above it (mobile)
const panelPosition = (anchor: DOMRect): React.CSSProperties => {
  const fitsRight =
    anchor.right + PANEL_GAP + PANEL_WIDTH <=
    window.innerWidth - VIEWPORT_MARGIN;
  if (fitsRight) {
    const top = Math.min(
      Math.max(
        anchor.top + anchor.height / 2 - PANEL_HEIGHT / 2,
        VIEWPORT_MARGIN,
      ),
      window.innerHeight - PANEL_HEIGHT - VIEWPORT_MARGIN,
    );
    return { left: anchor.right + PANEL_GAP, top };
  }
  const width = Math.min(PANEL_WIDTH, window.innerWidth - 2 * VIEWPORT_MARGIN);
  return {
    left: Math.max(
      VIEWPORT_MARGIN,
      Math.min(anchor.left, window.innerWidth - width - VIEWPORT_MARGIN),
    ),
    top: Math.max(VIEWPORT_MARGIN, anchor.top - PANEL_HEIGHT - PANEL_GAP),
    width,
  };
};

export const IconPicker: React.FC<IconPickerProps> = ({
  anchor,
  onPick,
  onClose,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const [catalog, setCatalog] = useState<IconCatalog | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [setId, setSetId] = useState(ALL_SETS);

  useEffect(() => {
    let active = true;
    loadIconCatalog()
      .then((loaded) => active && setCatalog(loaded))
      .catch(() => active && setLoadFailed(true));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as Element;
      if (
        panelRef.current?.contains(target) ||
        target.closest?.(`[data-testid="${TRIGGER_TEST_ID}"]`)
      )
        return;
      onClose();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick, true);
    document.addEventListener("keydown", closeOnEscape, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick, true);
      document.removeEventListener("keydown", closeOnEscape, true);
    };
  }, [onClose]);

  const results = useMemo(
    () =>
      catalog ? searchIcons(catalog.icons, query, setId, RESULT_LIMIT) : [],
    [catalog, query, setId],
  );

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Insert icon"
      data-testid="icon-picker"
      className="fixed z-[60] flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl dark:border-neutral-700 dark:bg-neutral-900"
      style={{
        width: PANEL_WIDTH,
        height: PANEL_HEIGHT,
        ...panelPosition(anchor),
      }}
    >
      <div className="flex items-center gap-2 border-b border-gray-200 px-3 py-2 dark:border-neutral-700">
        <Search size={16} className="text-gray-400" />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && results[0]) onPick(results[0]);
          }}
          placeholder="Search icons: postgres, lambda, react…"
          className="w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400 dark:text-gray-100"
          data-testid="icon-picker-search"
        />
      </div>
      <div className="flex flex-wrap gap-1 border-b border-gray-200 px-3 py-2 dark:border-neutral-700">
        {[{ id: ALL_SETS, label: "All" }, ...(catalog?.sets ?? [])].map(
          (set) => (
            <button
              key={set.id}
              type="button"
              onClick={() => setSetId(set.id)}
              className={clsx(
                "rounded-full px-2.5 py-0.5 text-xs font-medium",
                setId === set.id
                  ? "bg-indigo-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-neutral-800 dark:text-gray-300 dark:hover:bg-neutral-700",
              )}
            >
              {set.label}
            </button>
          ),
        )}
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {loadFailed ? (
          <p className="p-4 text-center text-sm text-red-600">
            Icons could not be loaded. Close and try again.
          </p>
        ) : !catalog ? (
          <div className="flex h-full items-center justify-center text-gray-400">
            <Loader2 className="animate-spin" size={20} />
          </div>
        ) : results.length === 0 ? (
          <p className="p-4 text-center text-sm text-gray-500">
            No icons match “{query}”.
          </p>
        ) : (
          <div className="grid grid-cols-6 gap-1">
            {results.map((icon) => (
              <button
                key={`${icon.set}/${icon.name}`}
                type="button"
                title={icon.label}
                onClick={() => onPick(icon)}
                className="flex aspect-square items-center justify-center rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-neutral-800"
                data-testid="icon-picker-result"
              >
                <img
                  src={iconUrl(icon)}
                  alt={icon.label}
                  loading="lazy"
                  className={clsx(
                    "max-h-full max-w-full",
                    icon.monochrome && "dark:invert",
                  )}
                  draggable={false}
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
