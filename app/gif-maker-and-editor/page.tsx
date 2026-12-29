import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { GifMaker } from "../../components/tools/lazy.tsx";
import { postsFor } from "../../content/blog-meta.ts";
import { site } from "../../site.config";

const SLUG = "gif-maker-and-editor";

export const metadata = pageMetadata(site, SLUG, {
  title: "GIF Maker and Editor - Make GIFs From Photos Free",
  description:
    "Make a GIF from photos or edit an existing one: reorder frames, set delays, change speed, crop, add text and reverse. Free, no watermark, runs in your browser.",
  keywords: ["gif maker", "make gif from images", "edit gif online", "change gif speed", "reverse gif"],
});

const steps = [
  { title: "Drop images or a GIF", text: "Drop several pictures to make a new GIF, or drop a GIF to edit it. Its frames and delays appear in the film strip." },
  { title: "Arrange frames and set the timing", text: "Drag frames into order in the film strip. Then set how long each one stays, choose the canvas size and add text." },
  { title: "Make the GIF and download", text: "Check the preview, press Make GIF and save the file. You can also save one frame as a PNG picture." },
];

const faqs = [
  {
    q: "How do I change GIF speed?",
    a: "Open the GIF and press 0.5x, 0.75x, 1.5x or 2x. Each button changes the delay of every frame, so 2x cuts all delays in half. You can also set the delay of one frame or all frames, from 0.02 to 10 seconds.",
  },
  {
    q: "Can I reverse a GIF?",
    a: "Yes. Open the GIF and press \"Reverse all\", and the film strip turns around. Each frame keeps its own delay. Press Undo to go back.",
  },
  {
    q: "Can I add text to some frames only?",
    a: "Yes. Add a text, turn off \"Show on all frames\" and choose the first and last frame. You can add more than one text, each with its own range, and drag each text to its place.",
  },
  {
    q: "Does it add a watermark?",
    a: "No. The GIF contains only your frames and the text you add. There is also no sign-up.",
  },
  {
    q: "How many frames can I use?",
    a: "There is no fixed limit on the strip, but above 300 frames you see a warning because the browser needs a lot of memory. An imported GIF is cut at 1,000 frames, or earlier when its pictures are very large. For a small file, 5 to 60 frames is a good range.",
  },
];

const about = (
  <>
    <h2>Make a new GIF or edit one you have</h2>
    <p>
      You can start from two sides. Drop photos, screenshots or drawings, and each one becomes a frame. Or drop a GIF you already have,
      and the tool splits it into frames with their original delays. After that, both work the same way. You can even add photos to an
      existing GIF.
    </p>
    <p>
      New pictures stay on screen for 0.5 seconds each. That is a good speed for a product in five colours or a short set of steps.
    </p>

    <h2>Which delay to use</h2>
    <p>Play the preview and change the delay until the speed looks right.</p>
    <div className="tk-table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">What you make</th>
            <th scope="col">Delay per frame</th>
            <th scope="col">Frames shown in one second</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Photo slideshow with text to read</td>
            <td>1.5 to 3 s</td>
            <td>Less than 1</td>
          </tr>
          <tr>
            <td>Product in several colours</td>
            <td>0.5 to 0.8 s</td>
            <td>1 to 2</td>
          </tr>
          <tr>
            <td>Stop motion or a hand-drawn loop</td>
            <td>0.1 to 0.2 s</td>
            <td>5 to 10</td>
          </tr>
          <tr>
            <td>Smooth movement</td>
            <td>0.04 to 0.08 s</td>
            <td>12 to 25</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      Hold the last frame longer than the others when it carries the message, such as a price or a date. Select it and type a new delay.
    </p>

    <h2>Pictures with different shapes</h2>
    <p>
      All frames of a GIF share one canvas. You can take its size from the first frame, from the largest frame, or type your own width and
      height up to 2,000 px. Then choose what happens to frames of another shape:
    </p>
    <ul>
      <li>
        <strong>Fit inside</strong> shows the whole picture and fills the rest with the background colour.
      </li>
      <li>
        <strong>Fill</strong> covers the canvas and cuts off the edges.
      </li>
      <li>
        <strong>Stretch</strong> changes the shape of the picture. Avoid it for faces and products.
      </li>
    </ul>
    <p>
      The background can also be transparent, which is useful for stickers. A GIF pixel is either fully clear or fully solid, so soft
      shadows and smooth edges become hard.
    </p>

    <h2>Fades, onion skin and colours</h2>
    <p>
      A fade adds 2 to 8 mixed frames between your pictures. Each one lasts 0.05 seconds. It makes a slideshow feel calm, but every added
      frame makes the file bigger. Five photos with a four-step fade become 25 frames.
    </p>
    <p>
      Onion skin helps when you make stop motion. While the preview is paused, it shows the frame before at 30% so you can compare
      positions. It is never saved in the GIF.
    </p>
    <p>
      GIF allows 256 colours in one frame. With one palette per frame, every photo gets its own best colours. One palette for all frames
      keeps colours steady, so a plain background does not flicker.
    </p>

    <h2>Before and after the GIF maker</h2>
    <p>
      Do you have a clip and not pictures? Start with <Link href="/video-to-gif/">video to GIF</Link>, then open the result here to add
      text. Is the finished file too heavy? Use the <Link href="/gif-compressor/">GIF compressor</Link>. If you want your photos side by
      side in one still picture, the <Link href="/">collage maker</Link> is the better tool.
    </p>
    <p>
      Large photos are reduced to 1,600 px on the long side when you add them, and the canvas starts at 800 px or less. This saves memory
      and is more than enough for most GIFs.
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} relatedPosts={postsFor(SLUG)}>
      <GifMaker />
    </ToolPage>
  );
}
