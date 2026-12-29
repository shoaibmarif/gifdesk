"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Covers the page during the first load and while a slow link is opening: the logo's ring turns
 * around its play mark. Not an `app/loading.tsx`, because that moves the text of every exported
 * page into a hidden block that only a script reveals.
 */
export function PageLoader() {
  const pathname = usePathname();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    queueMicrotask(() => setIsLoading(false));
  }, [pathname]);

  useEffect(() => {
    // On window, so it runs after Next's own handler: a prevented click is one Next is opening.
    const onClick = (e: MouseEvent) => {
      const link = e.target instanceof Element && e.target.closest("a");
      if (link && e.defaultPrevented && link.origin === location.origin && link.pathname !== location.pathname) setIsLoading(true);
    };
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, []);

  return (
    <div className={isLoading ? "gd-page-loader" : "gd-page-loader is-done"} role="status">
      <svg width="72" height="72" viewBox="0 0 64 64" aria-hidden="true">
        <path className="gd-page-loader-ring" d="M46.5 17.5A20.5 20.5 0 1 0 52.5 32" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
        <path d="M27 23.8v16.4L41 32z" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      </svg>
      <span className="tk-sr-only">Loading</span>
    </div>
  );
}
