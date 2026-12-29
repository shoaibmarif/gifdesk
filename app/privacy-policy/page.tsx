import { staticPageMetadata } from "#shared/seo";
import { PrivacyPolicyView } from "#shared/ui";
import { site } from "../../site.config";

export const metadata = staticPageMetadata(site, "privacy-policy", {
  title: "Privacy Policy - GifDesk",
  description:
    "How this site handles data: images and videos stay on your device, analytics run only after consent, and the tools save nothing between visits.",
});

export default function Page() {
  return <PrivacyPolicyView site={site} lastUpdated={site.extendedPages?.lastUpdated} />;
}
