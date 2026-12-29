import Link from "next/link";
import { localizedPath, pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { Collage } from "../components/tools/lazy.tsx";
import { BLOG_POSTS } from "../content/blog-meta.ts";
import { site } from "../site.config";

const SLUG = "";

export const metadata = pageMetadata(site, SLUG, {
  title: "Photo Collage Maker - Free, No Watermark, No Upload",
  description:
    "Make a photo collage in your browser: 39 layouts, adjustable gaps, rounded corners and 1080 px or A4 print export. Free, no watermark, nothing uploaded.",
  keywords: ["photo collage maker", "make a collage online", "2x2 photo collage", "collage maker no watermark", "picture collage for instagram"],
});

const steps = [
  { title: "Drop your photos or paste them", text: "Add up to 20 photos at once from a folder, your phone's photo picker or the clipboard. They fill the cells in order." },
  { title: "Pick a layout and style it", text: "Choose any layout and your photos stay in place. Then set the gap, corners and background, and drag a photo to move it inside its cell." },
  { title: "Choose JPG, PNG or WebP and press Download", text: "Save the full-size picture to your device, or copy it to the clipboard with the copy button." },
];

const faqs = [
  { q: "Is there a watermark?", a: "No. The file you save holds your photos, your gaps and your background, and nothing else. There is no paid version that removes a mark, because no mark is ever added." },
  { q: "What size should a collage be for Instagram?", a: "Use 1080 x 1350 px (4:5) for a feed post, because it takes the most screen height. Use 1080 x 1080 px for a square and 1080 x 1920 px for a story or reel cover. All three are in the size list." },
  { q: "Can I print the collage on A4?", a: "Yes. Choose the A4 size, then save the PNG or JPG and print it later. Start with large photos, since a small picture spread over a whole page will look soft." },
  { q: "How many photos can I add?", a: "Up to 20. The ready-made layouts hold two to nine photos, so extra photos wait in the film strip until you swap them in or pick a bigger layout." },
  { q: "Why does one photo look blurry?", a: "It has fewer pixels than its cell needs at the export size, so it is being stretched. The tool marks that photo as soft. Zoom out, move it to a smaller cell or use a larger original." },
  { q: "Are my photos uploaded?", a: "No. Your browser opens the photos, draws the collage and writes the file on your own device. You can load this page, switch off your internet connection and still finish a collage." },
];

const SHELVES = [
  { title: "Collage", text: "Put several pictures into one, or split one picture into a grid." },
  { title: "GIF", text: "Make GIFs, shrink them, take them apart or turn them into video." },
  { title: "Screenshots", text: "Frame, mark up and compare screenshots before you share them." },
  { title: "Mockups", text: "Show a design, some code or a post draft the way it will look." },
];

const shelves = (
  <>
    {SHELVES.map((shelf) => {
      const slugs = site.navGroups?.find((group) => group.label === shelf.title)?.slugs ?? [];
      return (
        <section className="gd-shelf tk-wrap" key={shelf.title}>
          <h2>{shelf.title}</h2>
          <p>{shelf.text}</p>
          <ul className="gd-cards">
            {site.tools
              .filter((tool) => slugs.includes(tool.slug))
              .map((tool) => (
                <li key={tool.slug}>
                  <Link href={localizedPath(tool.slug)}>
                    <img src={`/cards/${tool.slug || "collage-maker"}.webp`} alt="" width={640} height={480} loading="lazy" />
                    <strong>{tool.name}</strong>
                    <span>{tool.description}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      );
    })}
  </>
);

const about = (
  <>
    <h2>How to make a collage that looks tidy</h2>
    <p>
      Most untidy collages have the same two problems: uneven gaps, and photos that are all the same size. Two changes fix it. Keep one gap size around
      every photo, including the outside edge, and let one photo be clearly larger than the rest. The layouts with one wide
      cell are made for this. Put your strongest photo there and let the others support it.
    </p>
    <p>
      Next, look at the crop. A photo that fills its cell usually loses a little from two sides. Drag it so faces, hands and
      products stay whole, and use the wheel, a pinch or the zoom slider to come closer. If you drop one photo on another, the
      two swap places and keep their cells.
    </p>
    <h3>Which size to choose</h3>
    <table>
      <thead>
        <tr>
          <th>Where it goes</th>
          <th>Size</th>
          <th>Shape</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Instagram feed post</td>
          <td>1080 x 1350 px</td>
          <td>4:5 portrait</td>
        </tr>
        <tr>
          <td>Square post or shop listing</td>
          <td>1080 x 1080 px</td>
          <td>1:1 square</td>
        </tr>
        <tr>
          <td>Story or reel cover</td>
          <td>1080 x 1920 px</td>
          <td>9:16 tall</td>
        </tr>
        <tr>
          <td>Printed page</td>
          <td>A4</td>
          <td>210 x 297 mm</td>
        </tr>
      </tbody>
    </table>
    <p>
      The guide to <Link href="/blog/photo-collage-print-sizes/">collage sizes for print</Link> shows how many pixels each
      paper size needs.
    </p>
    <h3>JPG or PNG</h3>
    <p>
      Choose JPG for photos. The file is much smaller and the difference is hard to see at a high quality setting. Choose PNG
      when the collage holds screenshots, text or logos. JPG has
      no transparency.
    </p>
    <h3>What is saved for next time</h3>
    <p>
      Nothing is kept. The collage starts fresh each time you open or refresh the page, so save a project file if you want to
      come back to it later.
    </p>
    <p>
      For one long strip of screenshots, use the <Link href="/image-stitcher/">Image Stitcher</Link>. To go the other way and
      cut one photo into profile tiles, use the <Link href="/instagram-grid-splitter/">Instagram Grid Splitter</Link>. If the
      finished file is too big to send, the image compressor on{" "}
      <a href="https://imgshrink.netlify.app/">Image Studio</a> can make it smaller.
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} belowTool={shelves} relatedPosts={BLOG_POSTS.slice(0, 2)}>
      <Collage />
    </ToolPage>
  );
}
