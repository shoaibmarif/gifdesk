import { BLOG_POSTS } from "../../../content/blog-meta";
import { site } from "../../../site.config";

export const dynamic = "force-static";

const xml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function GET() {
  const items = BLOG_POSTS.map((post) => {
    const url = `${site.url}/blog/${post.slug}/`;
    return `<item><title>${xml(post.title)}</title><link>${url}</link><guid>${url}</guid><pubDate>${new Date(post.datePublished).toUTCString()}</pubDate><description>${xml(post.description)}</description></item>`;
  }).join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${xml(site.name)} Blog</title>
<link>${site.url}/blog/</link>
<description>Guides to smaller GIFs, better screenshots, collages and print sizes.</description>
<language>en</language>
<atom:link href="${site.url}/blog/rss.xml" rel="self" type="application/rss+xml"/>
${items}
</channel></rss>`;
  return new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
