import { isActiveGtmId } from "#shared/core";

const INIT = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
gtag('js', new Date());
// A shared Code to Image link holds the visitor's code after '#': never report that part.
if (location.hash.startsWith('#code=')) gtag('set', 'page_location', location.origin + location.pathname);
dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
`;

/** Google Tag Manager for the root layout's head. Plain tags, not next/script: Google's tag check needs them in the HTML. `defer`, not `async`: React moves async scripts above INIT. */
export function GoogleTag({ gtmId }: { gtmId?: string }) {
  if (!isActiveGtmId(gtmId)) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: INIT }} />
      <script defer src={`https://www.googletagmanager.com/gtm.js?id=${gtmId}`} />
    </>
  );
}
