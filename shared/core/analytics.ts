/** Google Tag Manager helpers (Part A10). */

export type AnalyticsEvent =
  | { name: "tool_start"; params: { tool: string } }
  | { name: "tool_complete"; params: { tool: string; file_count: number; duration_ms: number } }
  | { name: "tool_download"; params: { tool: string; type: "single" | "zip" } }
  | { name: "tool_error"; params: { tool: string; error_code: string } }
  | { name: "sponsor_click"; params: { sponsor: string } }
  | { name: "blog_read"; params: { post: string } };

/** True when a real Tag Manager container ID is configured (placeholders stay inert). */
export function isActiveGtmId(gtmId?: string): gtmId is string {
  return !!gtmId && /^GTM-[A-Z0-9]+$/.test(gtmId) && !/^GTM-X+$/.test(gtmId);
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/** Sends a GA4 event through Tag Manager. */
export function trackEvent<E extends AnalyticsEvent>(name: E["name"], params: E["params"]): void {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("event", name, params);
}
