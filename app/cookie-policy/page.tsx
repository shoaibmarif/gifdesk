import { staticPageMetadata } from "#shared/seo";
import { CookiePolicyView } from "#shared/ui";
import { site } from "../../site.config";

export const metadata = staticPageMetadata(site, "cookie-policy", {
  title: "Cookie Policy - GifDesk",
  description:
    "Every cookie GifDesk uses, what each one does, how long it lasts and how to change your consent choice at any time.",
});

export default function Page() {
  return <CookiePolicyView site={site} lastUpdated={site.extendedPages?.lastUpdated} />;
}
