import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { GifFrameSplitter } from "../../components/tools/lazy.tsx";
import { postsFor } from "../../content/blog-meta.ts";
import { site } from "../../site.config";

const SLUG = "gif-frame-splitter";
export const metadata = pageMetadata(site, SLUG, {
  title: "GIF Frame Splitter - Extract Frames to PNG ZIP",
  description:
    "Split a GIF into frames and download them as PNG, JPG or WebP in a ZIP, or as one sprite sheet with frame data. Full frames, correct timing, nothing uploaded.",
  keywords: ["split gif into frames", "extract frames from gif", "gif to png frames", "gif to sprite sheet"],
});

const steps = [
  { title: "Drop a GIF.", text: "Every frame appears in a grid with its number and its delay. Animated WebP works too in some browsers." },
  { title: "Select frames or a range.", text: "Click frames to turn them on or off, or type a range such as 1-10, 15." },
  { title: "Choose a format and download.", text: "Pick PNG, JPG, WebP or one PNG sprite sheet. One frame is saved as a picture, and more frames come in a ZIP file." },
];

const faqs = [
  {
    q: "Why do some frames look broken in other tools?",
    a: "Many GIFs store only the part that changed since the last frame. A tool that saves those parts as they are gives you pictures with holes. This tool builds each frame in full first, exactly as it plays.",
  },
  {
    q: "Can I get a sprite sheet?",
    a: "Yes. Choose Sprite sheet and set 1 to 20 columns. You get one PNG file, and you can also save a JSON file with the position and duration of each frame.",
  },
  {
    q: "Can I pick only some frames?",
    a: "Yes. Click frames in the grid, use Every 2nd, or type numbers and ranges such as 1-10, 15. Saved files keep their original frame numbers, so frame 15 is always frame-015.",
  },
  {
    q: "Does it work with animated WebP?",
    a: "Yes, in browsers that can decode it frame by frame, such as current Chrome, Edge and Firefox. If yours cannot, the tool says so. WebP files are always shown as full frames.",
  },
];

const about = (
  <>
    <h2>Full frames and raw parts</h2>
    <p>
      To save space, a GIF often stores only a small rectangle for each new frame. The rest stays on screen from the frame before. Each frame
      also has a rule for what happens to it before the next one is drawn. The splitter follows those rules, so every picture you save is
      complete.
    </p>
    <p>
      Choose Raw parts if you want to see what is really stored. It is a good way to find out why a GIF is large. In our drawn sample of 24
      frames at 480 x 270 px, the full frames made a 2.09 MB ZIP of PNG files, and the raw parts made one of 685.9 KB.
    </p>
    <h2>Which output to choose</h2>
    <table>
      <thead>
        <tr>
          <th scope="col">Output</th>
          <th scope="col">Good for</th>
          <th scope="col">Clear areas</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>PNG</td>
          <td>Editing, drawings and pixel art</td>
          <td>Kept</td>
        </tr>
        <tr>
          <td>JPG</td>
          <td>Thumbnails and photos</td>
          <td>Filled with a colour you pick</td>
        </tr>
        <tr>
          <td>WebP</td>
          <td>Small pictures for a web page</td>
          <td>Kept</td>
        </tr>
        <tr>
          <td>Sprite sheet (PNG)</td>
          <td>Games and CSS animation</td>
          <td>Kept</td>
        </tr>
      </tbody>
    </table>
    <p>
      PNG files are often larger in total than the GIF they came from, because each file holds a complete picture. That is normal.
    </p>
    <h2>Sprite sheets with frame data</h2>
    <p>
      The sheet is filled from left to right, then row by row. The JSON file lists x, y, width and height for every cell, the source frame
      number, and the duration in milliseconds. A 5 column sheet of our sample is 2400 x 1350 px. Browsers have a limit on picture size, so
      a very large sheet is refused with a clear message. Lower the scale or pick fewer frames.
    </p>
    <h2>Timing and scale</h2>
    <p>
      The CSV file lists the start time and delay of each selected frame. Use it to rebuild the same speed in another program. Scale goes
      from 25% to 400% and keeps hard pixel edges. That is right for pixel art, but photos can look blocky.
    </p>
    <h3>What to do with the frames</h3>
    <p>
      To change the order or timing and save a GIF again, open the file in the <Link href="/gif-maker-and-editor/">GIF maker and editor</Link>. To show several frames in one picture, place them in the <Link href="/">collage maker</Link>.
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} relatedPosts={postsFor(SLUG)}>
      <GifFrameSplitter />
    </ToolPage>
  );
}
