import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { GifCompressor } from "../../components/tools/lazy.tsx";
import { postsFor } from "../../content/blog-meta.ts";
import { site } from "../../site.config";

const SLUG = "gif-compressor";
export const metadata = pageMetadata(site, SLUG, {
  title: "GIF Compressor - Reduce GIF File Size Privately",
  description:
    "Make GIFs smaller by reducing colours, size and frames, or aim for a target size in KB or MB. Compare before and after side by side. Free, nothing uploaded.",
  keywords: ["compress gif", "reduce gif size", "gif optimizer", "make gif smaller", "compress gif to 2mb"],
});

const steps = [
  { title: "Drop a GIF.", text: "Drop one or more GIF files on the tool. It opens with a drawn sample, so you can try it first." },
  { title: "Choose a level or a target size.", text: "Pick Light, Balanced or Strong. Or type a size in KB or MB and let the tool look for settings that fit." },
  { title: "Compare and download.", text: "The original and the new GIF play side by side with both sizes. Save one GIF, or save them all in one ZIP file." },
];

const faqs = [
  {
    q: "How much smaller can a GIF get?",
    a: "It depends on the picture. Our own drawn sample got 11% smaller on Light, 25% on Balanced and 77% on Strong. A GIF that another tool has already compressed will shrink less.",
  },
  {
    q: "Why did my GIF get bigger?",
    a: "Some GIFs are already packed very tightly, and dithering adds fine dots that compress badly. If our result is not smaller, we give you the original file instead and tell you. Try fewer colours, a smaller width or dithering off.",
  },
  {
    q: "Is MP4 smaller than GIF?",
    a: "Usually, yes. Our 269.3 KB sample became a 56.5 KB MP4 at the same size and speed. A GIF still wins where a site accepts only pictures, or where the animation must loop by itself.",
  },
  {
    q: "Can I compress many GIFs at once?",
    a: "Yes. Drop several files and use Download all to get one ZIP file. The same settings are used for every file, and a table shows the size before and after for each one.",
  },
  {
    q: "Is the GIF uploaded?",
    a: "No. The file is read, compressed and saved inside your browser. Nothing is kept after you refresh or close the page.",
  },
];

const about = (
  <>
    <h2>What makes a GIF big</h2>
    <p>
      A GIF stores every frame as a picture with up to 256 colours. It has no sound and none of the tricks that video uses to follow
      movement. So the file grows with three things: the width and height, the number of frames, and how much fine detail changes from one
      frame to the next. This compressor lets you lower each of them and shows the result at once.
    </p>
    <h2>What each setting saved on our sample</h2>
    <p>
      We measured the sample that opens with this tool. It is a drawn boat at dusk: 480 x 270 px, 24 frames, 1.92 seconds, 269.3 KB. Your
      own GIF will give other numbers, but the order is a useful guide.
    </p>
    <table>
      <thead>
        <tr>
          <th scope="col">Setting</th>
          <th scope="col">New size</th>
          <th scope="col">Saved</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Light: 256 colours with dithering</td>
          <td>239.5 KB</td>
          <td>11.1%</td>
        </tr>
        <tr>
          <td>Balanced: 128 colours, no dithering</td>
          <td>202.8 KB</td>
          <td>24.7%</td>
        </tr>
        <tr>
          <td>Balanced with 32 colours</td>
          <td>155.2 KB</td>
          <td>42.4%</td>
        </tr>
        <tr>
          <td>Balanced with every 2nd frame</td>
          <td>135.8 KB</td>
          <td>49.6%</td>
        </tr>
        <tr>
          <td>Balanced at half the width</td>
          <td>67.5 KB</td>
          <td>74.9%</td>
        </tr>
        <tr>
          <td>Strong: 64 colours, 75% size, lossy 30</td>
          <td>61.2 KB</td>
          <td>77.3%</td>
        </tr>
      </tbody>
    </table>
    <p>
      Width saved the most, because half the width also means half the height, so only a quarter of the pixels stay. When you drop frames,
      the kept frames stay on screen longer, so the GIF keeps its speed but looks less smooth.
    </p>
    <h2>Aiming for a size limit</h2>
    <p>
      Turn on the target size and type a number. The tool lowers colours first, then makes the picture smaller, until the file fits. If the
      target is too low, you get the best result it found and a clear message. Common limits, checked December 2026:
    </p>
    <ul>
      <li>Discord: 20 MB for each file on a free account.</li>
      <li>GitHub: 10 MB for pictures and GIFs in comments and issues.</li>
      <li>X: 15 MB for an animated GIF.</li>
    </ul>
    <h3>When to use something else</h3>
    <p>
      If the place you post to accepts video, <Link href="/gif-to-video/">turn the GIF into an MP4</Link>. If you still have the original
      clip, <Link href="/video-to-gif/">make a new GIF from the video</Link> with fewer frames. That looks better than compressing the same
      GIF twice, because lost colours do not come back.
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} relatedPosts={postsFor(SLUG)}>
      <GifCompressor />
    </ToolPage>
  );
}
