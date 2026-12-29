import { staticPageMetadata } from "#shared/seo";
import { AboutPageView } from "#shared/ui";
import { site } from "../../site.config";

export const metadata = staticPageMetadata(site, "about", {
  title: "About GifDesk - Free Collage, GIF and Mockup Tools",
  description:
    "Who builds GifDesk, why every tool runs in your browser with nothing uploaded, and how to reach the maker, Shoaib Arif, about the site.",
});

export default function Page() {
  return <AboutPageView site={site} />;
}
