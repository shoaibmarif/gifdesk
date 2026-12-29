"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  OPEN_CONSENT_EVENT,
  applyConsentMode,
  isActiveGtmId,
  openConsentSettings,
  readConsentCookie,
  writeConsentCookie,
  type ConsentChoice,
} from "#shared/core";

const emptySubscribe = () => () => {};

/** Cookie consent banner + Google Consent Mode v2 loader (Part A10). */
export function ConsentBanner({
  gtmId,
  cookiePolicyHref = "/cookie-policy/",
}: {
  gtmId?: string;
  cookiePolicyHref?: string;
}) {
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [override, setOverride] = useState<ConsentChoice | null>(null);
  const [reopened, setReopened] = useState(false);

  useEffect(() => {
    const onOpen = () => setReopened(true);
    window.addEventListener(OPEN_CONSENT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, onOpen);
  }, []);

  const choice: ConsentChoice | null = hydrated ? (override ?? readConsentCookie()) : null;
  const open = hydrated && (reopened || choice === null);

  const decide = (next: ConsentChoice) => {
    writeConsentCookie(next);
    applyConsentMode(next);
    setOverride(next);
    setReopened(false);
  };

  return (
    <>
      {/* Nothing from Google loads before the visitor accepts. */}
      {choice === "granted" && isActiveGtmId(gtmId) && (
        <>
          <Script id="tk-gtag-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              window.gtag = gtag;
              gtag('consent', 'default', {
                analytics_storage: 'granted',
                ad_storage: 'denied',
                ad_user_data: 'denied',
                ad_personalization: 'denied'
              });
              gtag('js', new Date());
              // A shared Code to Image link holds the visitor's code after '#': never report that part.
              if (location.hash.startsWith('#code=')) gtag('set', 'page_location', location.origin + location.pathname);
              dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
            `}
          </Script>
          <Script src={`https://www.googletagmanager.com/gtm.js?id=${gtmId}`} strategy="afterInteractive" />
        </>
      )}

      {open && (
        <div className="tk-consent" role="dialog" aria-modal="false" aria-label="Cookie preferences">
          <div className="tk-consent-inner tk-wrap">
            <p className="tk-consent-text">
              Can we use analytics cookies to see which tools get used? See the{" "}
              <Link href={cookiePolicyHref}>Cookie policy</Link>.
            </p>
            <div className="tk-consent-actions">
              <button type="button" className="tk-btn tk-btn-sm" onClick={() => decide("granted")}>
                Accept analytics
              </button>
              <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => decide("denied")}>
                Decline
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Footer button that reopens the consent dialog on demand (Part A2/A10). */
export function CookieSettingsButton({ label = "Cookie settings" }: { label?: string }) {
  return (
    <button type="button" className="tk-footer-btn" onClick={() => openConsentSettings()}>
      {label}
    </button>
  );
}
