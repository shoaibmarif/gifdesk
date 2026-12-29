import { staticPageMetadata } from "#shared/seo";
import { TermsPageView } from "#shared/ui";
import { site } from "../../site.config";

export const metadata = staticPageMetadata(site, "terms", {
  title: "Terms and Conditions - GifDesk",
  description:
    "The terms for using GifDesk: free tools provided as is, your rights over the files you edit, acceptable use, liability and governing law.",
});

export default function Page() {
  return <TermsPageView site={site} lastUpdated={site.extendedPages?.lastUpdated} />;
}
