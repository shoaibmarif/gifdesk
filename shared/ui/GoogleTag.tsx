import Script from "next/script";
import { isActiveGtmId } from "#shared/core";

/** Loads Google Tag Manager on every page, with ad signals off (Part A10). */
export function GoogleTag({ gtmId }: { gtmId?: string }) {
  if (!isActiveGtmId(gtmId)) return null;
  return (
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
  );
}
