import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { GridSplitter } from "../../components/tools/lazy.tsx";
import { postsFor } from "../../content/blog-meta.ts";
import { INSTAGRAM_POSTS, INSTAGRAM_PROFILE_GRID } from "../../lib/data/platforms.ts";
import { thumbCrop } from "../../lib/layout/grid.ts";
import { site } from "../../site.config";

const SLUG = "instagram-grid-splitter";
export const metadata = pageMetadata(site, SLUG, {
  title: "Instagram Grid Splitter - 3x3 and Carousel Tiles",
  description:
    "Split one image into 3, 6 or 9 Instagram grid tiles or a continuous carousel, numbered in posting order and saved as a ZIP. Free and private in your browser.",
  keywords: [
    "instagram grid maker",
    "split image for instagram",
    "3x3 grid instagram",
    "panorama carousel split",
    "image splitter for instagram",
  ],
});

const steps = [
  { title: "Drop your image", text: "Use a JPG, PNG or WebP. A sample is loaded, so you can try the controls first." },
  { title: "Choose rows and frame the crop", text: "Pick 1 to 5 rows of three tiles, or a carousel of 2 to 10 slides. Then move the picture behind the grid and zoom in." },
  { title: "Download the ZIP and post tile 01 first", text: "The files are numbered in upload order. Post them one after another." },
];

const faqs = [
  {
    q: "Which tile do I post first?",
    a: "Post the file named 01-post-first. It is the bottom right tile of the picture. A profile shows the newest post at the top left, so each later post pushes the earlier ones along until the picture is complete.",
  },
  {
    q: "Why do my lines not match on the grid?",
    a: "The profile shows 3:4 thumbnails, so a 4:5 tile loses about 34 px on its left and right sides there. Lines that cross two tiles then miss each other. Choose the 3:4 tile shape to avoid that crop, and use gap correction if the thin gaps between thumbnails still bother you.",
  },
  {
    q: "What size are the tiles?",
    a: "Every tile is 1080 px wide. The height is 1350 px for 4:5, 1080 px for 1:1 and 1440 px for 3:4. A 3x3 set of 4:5 tiles therefore covers 3240 by 4050 px of your picture.",
  },
  {
    q: "Can I make a continuous carousel?",
    a: "Yes. Choose Carousel and set 2 to 10 slides. The slides are cut edge to edge with no pixels missing, so the picture carries on as people swipe. Add them to one post in number order.",
  },
  {
    q: "Will this lower the quality?",
    a: "Tiles are saved as JPG at 92 percent quality, and you can raise that or choose PNG. If your picture is smaller than the full grid it has to be enlarged, and the tool warns you and shows by how much. Instagram may compress the files again after you upload them.",
  },
];

const about = (
  <>
    <h2>How the grid order works</h2>
    <p>
      A profile fills from the top left, with the newest post first. To show one picture across several posts, you have to
      upload it backwards, starting with the bottom right corner. This tool does that numbering for you. In a 3x3 set, file 01
      is the bottom right tile and file 09 is the top left.
    </p>
    <p>
      The profile preview shows how the finished rows will look above your older posts. Always post full rows of three. A single
      extra post later moves every tile one place along, and the picture breaks until you add two more.
    </p>
    <h2>Tile sizes and what the profile cuts off</h2>
    <p>
      People see your post at one shape in the feed and at another on your profile. The table shows the three shapes you can
      export and how much of each side is hidden in a {INSTAGRAM_PROFILE_GRID.ratio} thumbnail.
    </p>
    <table>
      <thead>
        <tr>
          <th scope="col">Tile</th>
          <th scope="col">Size</th>
          <th scope="col">Hidden on the profile</th>
          <th scope="col">Good for</th>
        </tr>
      </thead>
      <tbody>
        {(["4:5", "3:4", "1:1"] as const).map((ratio) => {
          const { width, height } = INSTAGRAM_POSTS[ratio];
          const hidden = Math.round(thumbCrop(width, height, INSTAGRAM_PROFILE_GRID.width / INSTAGRAM_PROFILE_GRID.height).x);
          return (
            <tr key={ratio}>
              <th scope="row">{ratio}</th>
              <td>
                {width} x {height} px
              </td>
              <td>{hidden ? `${hidden} px on the left and right` : "Nothing"}</td>
              <td>
                {{ "4:5": "Posts that also stand alone in the feed", "3:4": "Lines and faces that cross tiles", "1:1": "Square artwork and logos" }[ratio]}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
    <p>
      Checked December 2026. Instagram&apos;s{" "}
      <a href={INSTAGRAM_POSTS["3:4"].source} rel="noopener" target="_blank">
        help page
      </a>{" "}
      gives the range of post shapes, from 1.91:1 to 3:4. The 3:4 thumbnail shape comes from{" "}
      <a href={INSTAGRAM_PROFILE_GRID.source} rel="noopener" target="_blank">
        Buffer&apos;s size guide
      </a>
      , because we found no official page that states it. Apps change, so look at your own profile before a big launch.
    </p>
    <h2>Grid or carousel?</h2>
    <p>
      Use a grid when the profile page itself is the poster, such as a shop launch or an event. Use a carousel when you have a
      wide view, such as a valley or a group photo, and want it in a single post. A carousel is easier to keep, because later
      posts cannot break it. Only its first slide shows on the profile.
    </p>
    <h2>Tips for a clean split</h2>
    <ul>
      <li>Keep faces and words inside one tile. The lines on the picture show where each cut falls.</li>
      <li>Turn on the 3:4 or 1:1 overlay under Advanced to see which edges a thumbnail hides.</li>
      <li>Check that each tile makes sense alone, since followers meet them one at a time in the feed.</li>
      <li>Start with a large picture. One row of 4:5 tiles needs 3240 by 1350 px to stay sharp.</li>
      <li>Clear areas in a PNG are filled with white.</li>
    </ul>
    <p>
      If you want several photos in one post instead, use the <Link href="/">Collage Maker</Link>. To join tall screenshots into
      one picture, use the <Link href="/image-stitcher/">Image Stitcher</Link>. You can also try the look of a caption and photo
      with the <Link href="/social-post-mockup/">Social Post Mockup</Link>.
    </p>
    <h2>Your picture stays on your device</h2>
    <p>
      The splitting happens in your browser, and your image is not uploaded. Nothing is kept after you
      refresh the page. This site is not connected to Instagram and cannot post for you.
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} relatedPosts={postsFor(SLUG)}>
      <GridSplitter />
    </ToolPage>
  );
}
