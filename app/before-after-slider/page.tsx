import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { BeforeAfter } from "../../components/tools/lazy.tsx";
import { postsFor } from "../../content/blog-meta.ts";
import { site } from "../../site.config";

const SLUG = "before-after-slider";

export const metadata = pageMetadata(site, SLUG, {
  title: "Before and After Slider - Image, GIF and Embed",
  description:
    "Compare two photos with a draggable slider, then export a labelled side-by-side image, a sweeping GIF or a small embed snippet. Free, nothing is uploaded.",
  keywords: ["before and after slider", "before after image maker", "comparison slider image", "before after gif"],
});

const steps = [
  { title: "Drop the before and after images", text: "Drop both files at once. The first becomes the before image. You can also add each side with its own button, or split one image in half." },
  { title: "Align and set labels", text: "Crop both images to match, or fit them whole. Then edit the two labels and choose the divider colour, width and handle." },
  { title: "Choose an output and save it", text: "Pick a still image, a GIF, a WebM video or website code. Then save the file, or copy the code for your website." },
];

const faqs = [
  {
    q: "What if my two photos are different sizes?",
    a: "The tool scales both to one shared frame, so different pixel sizes are fine. If the shapes differ, it warns you and crops both to the same shape from the centre. Choose Fit to keep every part of each photo, with white bars where a photo does not fill the frame.",
  },
  {
    q: "Can I make a before-and-after GIF?",
    a: "Yes. Choose GIF, then Sweep to slide from the first photo to the second, or Flash to switch between them. Set a length from 1 to 6 seconds. The file loops forever, and an estimated size appears before you make it.",
  },
  {
    q: "How do I put the slider on my website?",
    a: "Upload both photos to your own website and paste their addresses into the Website code panel. Copy the code into an HTML block on your page. The slider works by mouse, touch and keyboard and loads nothing from this site.",
  },
  {
    q: "Can I change the labels?",
    a: "Yes. Type any text up to 40 characters for each side, in any language your device can show. You can move the labels to the top or bottom, or turn them off. Long labels are squeezed to stay inside the picture.",
  },
];

const about = (
  <>
    <h2>One pair of photos, four ways to share it</h2>
    <p>
      The large picture on this page is a working slider. Drag anywhere on it to move the divider. You can also select the
      handle with the Tab key and use the arrow keys. Hold Shift to move in steps of ten. The same pair, labels and divider
      feed every output, so you set them once.
    </p>
    <table>
      <thead>
        <tr>
          <th>Output</th>
          <th>Good for</th>
          <th>What you get</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Still image</td>
          <td>Print, chat, documents</td>
          <td>PNG or JPG with both photos side by side or stacked</td>
        </tr>
        <tr>
          <td>GIF</td>
          <td>Places that play GIFs but not video</td>
          <td>A looping sweep or flash, up to 1080 px on the longest side</td>
        </tr>
        <tr>
          <td>WebM video</td>
          <td>Web pages and apps that accept WebM</td>
          <td>The same movement in full colour, with smoother steps</td>
        </tr>
        <tr>
          <td>Website code</td>
          <td>Your own site</td>
          <td>A real slider that visitors can drag</td>
        </tr>
      </tbody>
    </table>

    <h2>How the two photos are lined up</h2>
    <p>
      The frame uses the width of the narrower photo, so no photo is ever enlarged in width. With Crop to match, the frame
      takes the shorter height and both photos are trimmed equally from opposite edges. With Fit, the frame takes the taller
      height and nothing is lost. The tool does not detect objects or rotate photos. For the cleanest result, take both
      pictures from the same place, at the same height and with the same zoom.
    </p>
    <p>
      Have one picture that already holds both halves? Use Split one image. It cuts the file through the middle, left and
      right or top and bottom, to follow your divider direction. If the join is not exactly in the middle, crop the picture
      first.
    </p>

    <h2>Keeping the GIF small</h2>
    <p>
      A GIF can hold 256 colours at a time. This tool picks one set of colours from both photos, so shades stay steady while
      the divider moves. It also stores only the pixels that change between frames. In a sweep, most of the picture stays
      still, so a longer sweep adds less than you might expect. Picture size matters more. Going from 640 to 320 px leaves a
      quarter of the pixels.
    </p>
    <p>
      The size shown before you start comes from encoding two small copies of your own pair and following how the size
      grows, so the real size can be a little different. If the final file is still too big, pass it through the{" "}
      <Link href="/gif-compressor/">GIF compressor</Link>, or choose WebM.
    </p>

    <h2>What the website code does</h2>
    <p>
      The code is plain HTML and CSS with one short line of script. It has no library and makes no call to this site. Your
      photos stay at the addresses you give, so the slider stops working if you move or delete them. Labels and addresses are
      escaped, which means a quote mark or a bracket in a label cannot break your page. Some site builders remove script from
      pasted code. In that case the two photos show but the divider will not move, and a GIF is the better choice.
    </p>

    <h2>Ideas to start from</h2>
    <ul>
      <li>
        <strong>Room makeover:</strong> a white divider with plain before and after labels.
      </li>
      <li>
        <strong>Phone screen repair:</strong> made for a repair shop, for example one in Saddar, that sends finished work to
        customers.
      </li>
      <li>
        <strong>Photo restoration:</strong> shows an old print next to the repaired copy. The{" "}
        <a href="https://picfixer.netlify.app/old-photo-restorer/">Old Photo Restorer</a> on our sister site Photo Magic can
        help with the repair itself.
      </li>
      <li>
        <strong>Website redesign:</strong> compares two screenshots. Capture both at the same window size.
      </li>
    </ul>
    <p>
      Need more than two pictures? Use the <Link href="/">collage maker</Link>. To point at one detail in a photo, add an
      arrow with the <Link href="/image-annotator/">image annotator</Link> before you bring it here.
    </p>

    <h2>What stays on your device</h2>
    <p>
      Photos are opened, joined and encoded in your browser. They are not sent anywhere and are gone when you close the tab.
      Labels, divider style and website addresses are not kept either, so the tool starts fresh on every visit.
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} relatedPosts={postsFor(SLUG)}>
      <BeforeAfter />
    </ToolPage>
  );
}
