"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

export type NavGroupTool = {
  slug: string;
  name: string;
  description: string;
  href: string;
};

export type RenderedNavGroup = {
  label: string;
  items: NavGroupTool[];
};

const MENU_EVENT = "tk:menu-open";

const trimSlash = (path: string) => path.replace(/\/+$/, "");

export function NavToolbar({ groups }: { groups: RenderedNavGroup[] }) {
  const pathname = usePathname();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  // Small screens only: the groups sit behind one menu button.
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  const closeAll = () => {
    setOpenIndex(null);
    setMenuOpen(false);
  };

  useEffect(() => {
    queueMicrotask(closeAll);
  }, [pathname]);

  useEffect(() => {
    const onDocDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        closeAll();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (rootRef.current?.contains(document.activeElement)) menuButtonRef.current?.focus();
      closeAll();
    };
    const onOtherMenu = (e: Event) => {
      const sender = (e as CustomEvent<string>).detail;
      if (sender !== id) closeAll();
    };
    document.addEventListener("pointerdown", onDocDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener(MENU_EVENT, onOtherMenu);
    return () => {
      document.removeEventListener("pointerdown", onDocDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener(MENU_EVENT, onOtherMenu);
    };
  }, [id]);

  const toggleGroup = (idx: number) => {
    const next = openIndex === idx ? null : idx;
    if (next !== null) {
      window.dispatchEvent(new CustomEvent(MENU_EVENT, { detail: id }));
    }
    setOpenIndex(next);
  };

  return (
    <div ref={rootRef}>
      <button
        ref={menuButtonRef}
        type="button"
        className="tk-nav-toggle"
        aria-label={menuOpen ? "Close menu" : "Open menu"}
        aria-expanded={menuOpen}
        aria-controls={`${id}-menu`}
        onClick={() => {
          setOpenIndex(null);
          setMenuOpen(!menuOpen);
        }}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d={menuOpen ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
      <div id={`${id}-menu`} className={`tk-wrap tk-toolbar-row tk-toolbar-grouped${menuOpen ? " is-menu-open" : ""}`}>
        {groups.map((group, idx) => {
          const isOpen = openIndex === idx;
          const isCurrent = (t: NavGroupTool) => trimSlash(t.href) === trimSlash(pathname);
          const isWide = group.items.length >= 6;
          return (
            <div
              key={group.label}
              className="tk-nav-group"
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse" && !menuOpen) setOpenIndex(idx);
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === "mouse" && !menuOpen) setOpenIndex(null);
              }}
            >
              <button
                type="button"
                className={`tk-nav-trigger${isOpen ? " is-open" : ""}${group.items.some(isCurrent) ? " is-current" : ""}`}
                aria-expanded={isOpen}
                aria-controls={`${id}-panel-${idx}`}
                onClick={(e) => {
                  // A mouse has already opened the menu by hovering; a click must not shut it.
                  if ((e.nativeEvent as PointerEvent).pointerType !== "mouse" || !isOpen || menuOpen) toggleGroup(idx);
                }}
              >
                <span>{group.label}</span>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="tk-nav-caret">
                  <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {/* Stays mounted while shut, so CSS can animate it closing. */}
              <div id={`${id}-panel-${idx}`} hidden={!isOpen} className={isWide ? "tk-nav-panel is-wide" : "tk-nav-panel"}>
                <ul>
                  {group.items.map((t) => (
                    <li key={t.slug}>
                      <Link href={t.href} aria-current={isCurrent(t) ? "page" : undefined} onClick={closeAll}>
                        <strong>{t.name}</strong>
                        <span>{t.description}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
