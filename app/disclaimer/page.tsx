import { staticPageMetadata } from "#shared/seo";
import { DisclaimerPageView } from "#shared/ui";
import { site } from "../../site.config";

export const metadata = staticPageMetadata(site, "disclaimer", {
  title: "Disclaimer - GifDesk",
  description:
    "What to check before you publish or print: export quality, platform size changes, mockup use, trademarks and the limits of browser-based image tools.",
});

export default function Page() {
  return <DisclaimerPageView site={site} lastUpdated={site.extendedPages?.lastUpdated} />;
}
