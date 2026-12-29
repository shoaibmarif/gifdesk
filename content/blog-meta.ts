import type { BlogPostMeta } from "../shared/seo/meta.ts";

/** Newest first. Kept free of runtime imports so the export script can read it. */
export const BLOG_POSTS: BlogPostMeta[] = [
  {
    slug: "screen-recording-to-small-gif",
    title: "How to Turn a Screen Recording into a Small GIF",
    description:
      "Trim, crop and convert a screen recording into a GIF that stays small enough for a README, a ticket or a chat, with the exact settings to try first.",
    datePublished: "2026-12-29",
    dateModified: "2026-12-29",
    keywords: ["screen recording to gif", "make a small gif", "gif for readme"],
    relatedTools: ["video-to-gif", "gif-compressor", "gif-to-video"],
  },
  {
    slug: "product-collage-and-instagram-grid",
    title: "Make a Product Collage and Instagram Grid",
    description:
      "Plan one product shoot into a clean 2x2 collage and a nine-tile Instagram grid, with the right sizes, gaps and posting order for a small online shop.",
    datePublished: "2026-12-29",
    dateModified: "2026-12-29",
    keywords: ["product collage", "instagram grid from one photo", "instagram grid order"],
    relatedTools: ["", "instagram-grid-splitter", "before-after-slider"],
  },
  {
    slug: "reduce-gif-file-size-without-ruining-it",
    title: "Reduce GIF File Size Without Ruining It",
    description:
      "Five changes that make a GIF smaller, in the order to try them: trim, resize, drop frames, cut colours and use lossy. Learn what each one costs you.",
    datePublished: "2026-12-29",
    dateModified: "2026-12-29",
    keywords: ["reduce gif file size", "compress gif", "make gif smaller"],
    relatedTools: ["gif-compressor", "gif-maker-and-editor", "gif-to-video"],
  },
  {
    slug: "gif-vs-mp4-which-to-use",
    title: "GIF vs MP4: Which One Should You Use?",
    description:
      "GIF plays almost anywhere without a player, MP4 is far smaller and sharper. See how each format works, where each is accepted and how to convert both ways.",
    datePublished: "2026-12-29",
    dateModified: "2026-12-29",
    keywords: ["gif vs mp4", "convert gif to mp4", "gif or video"],
    relatedTools: ["gif-to-video", "video-to-gif", "gif-compressor"],
  },
  {
    slug: "better-screenshots-for-docs-and-bug-reports",
    title: "Better Screenshots for Docs and Bug Reports",
    description:
      "Crop, mark up, hide private details and frame a screenshot so the reader sees the point at once. A practical workflow for docs, tickets and tutorials.",
    datePublished: "2026-12-29",
    dateModified: "2026-12-29",
    keywords: ["annotate screenshot", "bug report screenshot", "documentation screenshots"],
    relatedTools: ["image-annotator", "screenshot-beautifier", "browser-window-frame"],
  },
  {
    slug: "photo-collage-print-sizes",
    title: "Photo Collage Print Sizes: A4, Letter and DPI",
    description:
      "Work out how many pixels a printed collage needs, choose A4 or Letter, leave safe margins and check each photo is sharp enough before you print it.",
    datePublished: "2026-12-29",
    dateModified: "2026-12-29",
    keywords: ["photo collage print size", "a4 collage pixels", "300 dpi collage"],
    relatedTools: ["", "image-stitcher", "image-annotator"],
  },
];

export const postsFor = (tool: string) => BLOG_POSTS.filter((post) => post.relatedTools.includes(tool)).slice(0, 3);
