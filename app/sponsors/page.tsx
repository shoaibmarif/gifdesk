import { staticPageMetadata } from "#shared/seo";
import { SponsorsPageView } from "#shared/ui";
import { site } from "../../site.config";

export const metadata = staticPageMetadata(site, "sponsors", {
  title: "Sponsor GifDesk - Ad Places on Free Image Tools",
  description:
    "Place your brand beside free collage, GIF and mockup tools used by sellers, creators and developers. See the current sponsors and how to take a slot.",
});

export default function Page() {
  return <SponsorsPageView site={site} />;
}
