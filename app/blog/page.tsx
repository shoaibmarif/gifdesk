import { staticPageMetadata } from "#shared/seo";
import { BlogIndexView } from "#shared/ui";
import { BLOG_POSTS } from "../../content/blog-meta";
import { site } from "../../site.config";

export const metadata = staticPageMetadata(site, "blog", {
  title: "Collage, GIF and Screenshot Guides - Blog",
  description:
    "Practical guides to smaller GIFs, better screenshots, product collages, Instagram grids and print sizes, each with steps you can follow in your browser.",
});

export default function Page() {
  return <BlogIndexView site={site} posts={BLOG_POSTS} />;
}
