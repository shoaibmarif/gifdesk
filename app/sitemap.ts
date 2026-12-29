import { sitemapFor } from "#shared/seo";
import { BLOG_POSTS } from "../content/blog-meta";
import { site } from "../site.config";

export const dynamic = "force-static";

export default function sitemap() {
  return sitemapFor(site, { posts: BLOG_POSTS });
}
