import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { Annotator } from "../../components/tools/lazy.tsx";
import { postsFor } from "../../content/blog-meta.ts";
import { site } from "../../site.config";

const SLUG = "image-annotator";
export const metadata = pageMetadata(site, SLUG, {
  title: "Image Annotator - Arrows, Text and Blur on Screenshots",
  description:
    "Mark up screenshots and photos with arrows, boxes, text, numbered steps, highlighter and blur or pixelate boxes, then export a PNG. Private, in your browser.",
  keywords: ["annotate screenshot online", "add arrow to image", "blur part of image", "mark up screenshot", "add numbers to screenshot"],
});

const steps = [
  { title: "Paste or drop an image", text: "Press Ctrl and V to paste a screenshot, drop a file on the picture, or use Open image. A sample is ready if you want to try first." },
  { title: "Pick a tool and draw", text: "Choose an arrow, box, text, number, highlighter or cover, then drag on the picture. You can change each mark after you draw it." },
  { title: "Export or copy the image", text: "Download a PNG or JPG at the original size, or copy the picture and paste it into a chat or an email." },
];

const faqs = [
  {
    q: "Can blurred text be read again?",
    a: "Sometimes, yes. Blur spreads the shape of the letters around but does not always destroy it, and software can try many guesses until one gives the same smudge. For passwords, account numbers and codes, use the solid box. It replaces every pixel with one colour, so nothing is left to work from.",
  },
  {
    q: "How do I add numbered steps?",
    a: "Pick Number and click where each step belongs. The first badge is 1, and each new one takes the highest number on the picture plus one. If you delete a step in the middle, select a badge and type its new number in the panel.",
  },
  {
    q: "Can I write in Urdu or Arabic?",
    a: "Yes. Type in the text box below the picture and the text is set from right to left, with the letters joined. It uses the fonts on your device, so Urdu may appear in Naskh style if no Nastaliq font is installed.",
  },
  {
    q: "Can I paste from the clipboard?",
    a: "Yes. Take a screenshot, click anywhere on this page and press Ctrl and V, or Cmd and V on a Mac. The pasted picture replaces the one that is open, and Undo brings the old one back.",
  },
  {
    q: "Is the image uploaded?",
    a: "No. The picture is opened, drawn on and saved inside your browser. Nothing is kept after you refresh or close the page, so download your picture first.",
  },
];

const about = (
  <>
    <h2>Which tool to use for what</h2>
    <p>
      A marked screenshot works best when each mark has one job.
    </p>
    <table>
      <thead>
        <tr>
          <th>Tool</th>
          <th>Good for</th>
          <th>How it behaves</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Arrow, line</td>
          <td>Pointing at a button or a mistake</td>
          <td>Shift turns it in 15 degree steps. A soft shadow keeps it visible on busy pictures.</td>
        </tr>
        <tr>
          <td>Rectangle, ellipse</td>
          <td>Marking an area</td>
          <td>Outline only, or with a light tint inside. Shift makes a square or a circle.</td>
        </tr>
        <tr>
          <td>Highlighter</td>
          <td>Lines of text</td>
          <td>40% see-through, four times as wide as the line width. Shift keeps it straight.</td>
        </tr>
        <tr>
          <td>Number</td>
          <td>Steps in a guide</td>
          <td>Counts up by itself. You can change any number.</td>
        </tr>
        <tr>
          <td>Blur, pixelate</td>
          <td>Faces and names that are not secret</td>
          <td>Averages the picture in blocks. The strength goes from 8 to 32 px.</td>
        </tr>
        <tr>
          <td>Solid box</td>
          <td>Passwords, account numbers, codes</td>
          <td>Replaces the area with one flat colour.</td>
        </tr>
      </tbody>
    </table>

    <h2>Hiding private details safely</h2>
    <p>
      Covers are written into the pixels of the exported picture. The PNG or JPG has no layers, so nobody can move a box aside to look under it. Blur can sometimes be reversed, and light pixelation can be guessed when the hidden text is short and the font is known. For anything that would hurt you if it were read, use the solid box. If you prefer the look of pixelation, set the strength to 24 px or more and cover some empty space around the text too.
    </p>
    <p>
      Covers always sit under your arrows and text, and a solid box always wins over blur and pixelate. Two more things to watch: the ZIP download includes the original picture with nothing hidden, so keep it to yourself, and a name may appear in more than one place on a screenshot.
    </p>

    <h2>Size and quality</h2>
    <p>
      The preview is scaled to fit your screen, but every mark is stored in the full size of the picture. On pictures with a side longer than 1600 px, line widths, text and cover strength grow in step with the picture, so a 6 px arrow still shows on a camera photo. Pictures with a side over 4096 px are scaled down to that size when they open.
    </p>
    <p>
      The 2x export draws arrows and text with twice the detail, which helps in slides, but the picture under them gains nothing.
    </p>

    <h2>Changing your mind</h2>
    <p>
      Marks stay separate until you export. Undo goes back up to 50 steps. Cropping only hides the edges, so the Crop tool can open them again later. Closing the tab does lose your work, because pictures are not saved here.
    </p>
    <p>
      The panel also lists every mark by name. With a keyboard you can select one from the list, move it with the arrow keys on the picture, or type exact positions.
    </p>

    <h2>What to do next</h2>
    <p>
      To put a marked screenshot on a clean background with rounded corners, open it in the <Link href="/screenshot-beautifier/">screenshot beautifier</Link>. To add an address bar around a web page, use the{" "}
      <Link href="/browser-window-frame/">browser window frame</Link>. For a guide with several pictures, number the steps here and then join the parts with the <Link href="/image-stitcher/">image stitcher</Link>.
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} relatedPosts={postsFor(SLUG)}>
      <Annotator />
    </ToolPage>
  );
}
