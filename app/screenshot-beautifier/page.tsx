import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { Beautifier } from "../../components/tools/lazy.tsx";
import { postsFor } from "../../content/blog-meta.ts";
import { site } from "../../site.config";

const SLUG = "screenshot-beautifier";
export const metadata = pageMetadata(site, SLUG, {
  title: "Screenshot Beautifier - Backgrounds, Padding, Shadow",
  description:
    "Paste a screenshot and place it on a gradient or solid background with padding, rounded corners and shadow, sized for social posts. Free and fully private.",
  keywords: ["screenshot beautifier", "add background to screenshot", "screenshot mockup", "pretty screenshot for twitter"],
});

const steps = [
  {
    title: "Paste or drop a screenshot",
    text: "Press Ctrl+V (Cmd+V on a Mac), drop a file on the tool, or use the Open screenshot button.",
  },
  {
    title: "Choose a background and size",
    text: "Pick a gradient, a colour, your own picture or no background. Then set the padding, corners and shape.",
  },
  {
    title: "Copy or download",
    text: "Copy the picture to the clipboard, or save it as PNG, JPG or WebP at 1x or 2x size.",
  },
];

const faqs = [
  {
    q: "What size works for LinkedIn and X?",
    a: "For LinkedIn, size guides commonly list 1200 x 1200 pixels for a square post. For X, they list a 16:9 picture, for example 1600 x 900. Both were checked in December 2026, and either site can change its layout later.",
  },
  {
    q: "Can I save my own style?",
    a: "Yes. Set the look you want, type a name and save it. You can keep up to 10 styles while the page is open, so the next screenshot needs one click. They are cleared when you refresh the page. Your pictures and captions are not part of a saved style.",
  },
  {
    q: "Can I keep a transparent background?",
    a: "Yes. Choose the transparent background and save as PNG or WebP. The shadow and the round corners stay soft on any page colour. JPG cannot hold transparency, so clear areas turn white in a JPG.",
  },
  {
    q: "Is the screenshot uploaded?",
    a: "No. The picture is opened, drawn and saved by your own browser, and it is never sent to a server. Nothing is kept after you refresh or close the page.",
  },
];

const about = (
  <>
    <h2>Why a plain screenshot looks weak in a feed</h2>
    <p>
      Most app windows are white or light grey. So are most feeds and blog pages. The edge of the screenshot disappears, and
      readers cannot tell where your picture ends. A coloured background, some space and a soft shadow fix that, and the screenshot itself stays as it was.
    </p>
    <h2>Settings that work for most screenshots</h2>
    <p>
      The tool opens with a sample at 1600 pixels wide, 64 pixels of padding, 12 pixel corners and a soft shadow. That is a safe
      start. Change these four things first:
    </p>
    <ul>
      <li>
        <strong>Padding</strong> goes from 0 to 200 pixels. More padding makes the text inside the screenshot smaller, so use less
        when people must read it on a phone.
      </li>
      <li>
        <strong>Corner radius</strong> goes from 0 to 40 pixels. Match the corners of your app if it has round windows.
      </li>
      <li>
        <strong>Shadow</strong> can be none, soft, medium or hard. On a dark background a shadow is hard to see. Turn on the thin
        border there.
      </li>
      <li>
        <strong>Window bar</strong> adds a light or dark bar on top. Use it when the screenshot was cut without its own window
        frame.
      </li>
    </ul>
    <h2>Sizes to use</h2>
    <table>
      <thead>
        <tr>
          <th>Where</th>
          <th>Size in pixels</th>
          <th>Shape</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>LinkedIn post</td>
          <td>1200 x 1200</td>
          <td>Square, 1:1</td>
        </tr>
        <tr>
          <td>X post</td>
          <td>1600 x 900</td>
          <td>Wide, 16:9</td>
        </tr>
        <tr>
          <td>Product Hunt gallery</td>
          <td>1270 x 760</td>
          <td>About 5:3</td>
        </tr>
        <tr>
          <td>Notion or blog header</td>
          <td>1500 x 600</td>
          <td>Very wide, 5:2</td>
        </tr>
      </tbody>
    </table>
    <p>
      The Product Hunt size is the one its help pages recommend for gallery images, checked December 2026. The header size is our
      own choice for a wide banner. You can type any size from 200 to 4000 pixels.
    </p>
    <h2>Keep the text sharp</h2>
    <p>
      A small screenshot on a large canvas has to be enlarged, and enlarged text looks soft. This tool never enlarges a screenshot
      more than two times. When it reaches that limit it shows a warning and leaves more background around the picture. To avoid
      this, take the screenshot at a larger browser zoom, or cut it to the part that matters. If you need to hide a name or point
      at a button first, do that in the <Link href="/image-annotator/">image annotator</Link> and then paste the result here.
    </p>
    <h2>Tilt and caption</h2>
    <p>
      Two tilt sliders turn the screenshot up to 15 degrees with real perspective, so the far side gets smaller. Small angles, about
      5 to 8 degrees, look calm. Bigger angles are fine for a header where nobody has to read the text. You can also add a caption
      of up to 140 characters above or below the picture. Use it for the one thing that changed.
    </p>
    <h2>PNG, JPG or WebP</h2>
    <p>
      PNG keeps text edges clean and is the best choice for screenshots. JPG makes smaller files when the background is a photo, but
      it can leave marks around letters. WebP is usually smaller than PNG and keeps transparency, but some older apps cannot open it.
    </p>
    <h2>When another tool fits better</h2>
    <p>
      For a website with an address bar and a tab, use the <Link href="/browser-window-frame/">browser window frame</Link>. For an
      app screenshot inside a phone or laptop, use the <Link href="/device-mockup/">device mockup</Link> tool.
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} relatedPosts={postsFor(SLUG)}>
      <Beautifier />
    </ToolPage>
  );
}
