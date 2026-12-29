import { staticPageMetadata } from "#shared/seo";
import { ContactPageView } from "#shared/ui";
import { site } from "../../site.config";

export const metadata = staticPageMetadata(site, "contact", {
  title: "Contact GifDesk - Bug Reports, Ideas and Questions",
  description:
    "Email Shoaib Arif about GifDesk: bug reports, tool ideas, translations and sponsorship. No contact form, just a direct email address.",
});

export default function Page() {
  return <ContactPageView site={site} />;
}
