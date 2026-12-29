import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { CodeToImage } from "../../components/tools/lazy.tsx";
import { postsFor } from "../../content/blog-meta.ts";
import { site } from "../../site.config";

const SLUG = "code-to-image";

export const metadata = pageMetadata(site, SLUG, {
  title: "Code to Image - Highlighted Code Snippet Pictures",
  description:
    "Turn code into a crisp, highlighted image with themes, line numbers and a window frame. Export PNG or SVG at 2x. Your code stays in your browser, not a server.",
  keywords: ["code to image", "code screenshot generator", "code snippet image", "beautiful code image"],
});

const steps = [
  { title: "Paste code", text: "Paste or type it in the box under the picture. The picture updates as you type." },
  { title: "Check the language and pick a theme", text: "If the colours look wrong, choose the right language from the menu. Then pick a theme, font size and background." },
  { title: "Export PNG or SVG", text: "Save a PNG at 1x, 2x or 3x, copy it, or download an SVG that stays sharp at any size." },
];

const faqs = [
  {
    q: "Which languages are supported?",
    a: "JavaScript and TypeScript (both with JSX), Python, HTML, CSS, JSON, SQL, Bash, Go, Rust, Java, PHP, C and C#. Anything else can use plain text, which keeps your spacing but adds no colours.",
  },
  {
    q: "Is my code sent anywhere?",
    a: "No. The colouring and the export both run in your browser. The code is not saved for your next visit either. If you make a share link, the code is inside that link, so anyone who gets the link can read it.",
  },
  {
    q: "Can I highlight specific lines?",
    a: "Yes. Type line numbers and ranges in the Highlight lines box, such as 2, 4-6. Those lines get a tinted band. If a number is past the last line, the tool tells you which part it did not use.",
  },
  {
    q: "Can I export SVG?",
    a: "Yes. The SVG holds real text and shapes, so it stays sharp when enlarged. It uses the monospace font of the device that opens it, so letters may look slightly different there. Choose PNG when it must look the same everywhere.",
  },
  {
    q: "How do share links work?",
    a: "The tool compresses your code and settings and puts them after the # sign in the link. Opening the link rebuilds the picture on that device. A link can hold about 8,000 characters after compression, and the tool tells you if your code is too long.",
  },
];

const about = (
  <>
    <h2>When a picture of code helps</h2>
    <p>
      A picture keeps the colours and spacing in places that would break them, such as slides, chat apps and social posts.
      It also has a cost. Nobody can copy code from a picture, search it, or hear it with a screen reader. If readers need
      to run the code, post the text or a link next to the image, and describe the snippet in the alt text.
    </p>

    <h2>Settings that work well</h2>
    <table>
      <thead>
        <tr>
          <th>Use</th>
          <th>Font size</th>
          <th>Wraps at</th>
          <th>Best for</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Tweet-size snippet</td>
          <td>16 px</td>
          <td>60 characters</td>
          <td>A few lines in a social post</td>
        </tr>
        <tr>
          <td>README banner</td>
          <td>14 px</td>
          <td>100 characters</td>
          <td>A wide image with a clear background</td>
        </tr>
        <tr>
          <td>Slide code block</td>
          <td>20 px</td>
          <td>72 characters</td>
          <td>Presentations</td>
        </tr>
        <tr>
          <td>Teaching example</td>
          <td>24 px</td>
          <td>60 characters</td>
          <td>Lessons, with line numbers on</td>
        </tr>
      </tbody>
    </table>
    <p>
      These settings change the look and never your code. For slides and phones, fewer lines at a larger size are easier to read
      than a full file.
    </p>

    <h2>PNG or SVG</h2>
    <p>
      Use PNG for chat, social posts and slides. The 2x size has twice the pixels in each direction, so text stays sharp on
      high-density screens. Pick 3x for print. Use SVG for a web page or a design file that will be resized. If a picture is
      too large for the browser, the tool saves it at the largest size that works and shows that size first.
    </p>

    <h2>Long lines, tabs and long files</h2>
    <p>
      Long lines wrap at the column you choose, from 40 to 120. The rest of a wrapped line gets no new number, so numbers
      still match your file. Turn wrapping off to keep every line whole. Tabs become 2 or 4 spaces. Above 200 lines, the tool
      warns you and can split the code into pictures of 100 lines each, saved together as a ZIP.
    </p>

    <h2>Showing a change</h2>
    <p>
      Turn on Diff colours and start added lines with a plus sign and removed lines with a minus sign. Added lines turn green
      and removed lines turn red. The signs stay visible, so the picture still makes sense without colour.
    </p>

    <h2>Where the colours can be wrong</h2>
    <p>
      The tool reads code piece by piece. It does not run or check it. Unusual syntax may get a plain colour, and a string
      that is never closed can colour the lines below it. The text itself is never changed, apart from tabs and wrapping.
    </p>

    <h2>Before you share</h2>
    <p>
      Read the snippet once more and remove passwords, keys and private addresses. This matters for links too, because the
      code can be read from the link itself. Nothing is saved in your browser, so a refresh starts fresh.
    </p>
    <p>
      Have a screenshot of an editor instead? Give it a background with the{" "}
      <Link href="/screenshot-beautifier/">screenshot beautifier</Link>. To show the finished page beside the code, use the{" "}
      <Link href="/browser-window-frame/">browser window frame</Link>. For arrows and notes, open the PNG in the{" "}
      <Link href="/image-annotator/">image annotator</Link>.
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} relatedPosts={postsFor(SLUG)}>
      <CodeToImage />
    </ToolPage>
  );
}
