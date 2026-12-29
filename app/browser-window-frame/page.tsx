import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { BrowserFrame } from "../../components/tools/lazy.tsx";
import { postsFor } from "../../content/blog-meta.ts";
import { site } from "../../site.config";

const SLUG = "browser-window-frame";
export const metadata = pageMetadata(site, SLUG, {
  title: "Browser Window Frame - Website Screenshot Mockup",
  description:
    "Wrap website screenshots in a clean browser window frame with your own address and tab title, light or dark, then export PNG or a scrolling clip. Private.",
  keywords: ["browser frame mockup", "screenshot in browser window", "website screenshot frame", "browser mockup png"],
});

const steps = [
  {
    title: "Drop a screenshot",
    text: "Drop, paste or open a picture of the web page. A long full-page screenshot works too.",
  },
  {
    title: "Set the address and style",
    text: "Write any address and tab title you like. Then pick a light, dark or bar only window and a background.",
  },
  {
    title: "Export",
    text: "Save a still picture, or make a GIF or WebM clip that scrolls down the page.",
  },
];

const faqs = [
  {
    q: "Can I change the address bar text?",
    a: "Yes. Type any address, and it appears in the bar at once. Very long addresses are cut after 80 characters. Use your own address or example.com, and do not make a page look like it belongs to someone else.",
  },
  {
    q: "Can I make a scrolling animation?",
    a: "Yes. Choose the clip option, set a length from 2 to 10 seconds, and export a GIF or WebM file. The screenshot must be taller than the window, because there has to be something to scroll.",
  },
  {
    q: "Is there a dark version?",
    a: "Yes. The dark style has a dark tab strip, a dark address bar and light text. It suits dark websites and dark slides.",
  },
  {
    q: "Is my screenshot uploaded?",
    a: "No. Your browser draws the window and makes the file on your own device. Nothing is saved, so the tool starts fresh when you refresh the page.",
  },
];

const about = (
  <>
    <h2>Why put a website in a browser window</h2>
    <p>
      A bare screenshot of a web page can look like a poster or an app. The address bar tells people that it is a real page they can
      open. This helps in a portfolio, a client report or a slide, where the reader sees the picture for only a few seconds. The
      frame here is a neutral shape, not a copy of one browser, so it does not look old after the next browser update.
    </p>
    <h2>Get a clean start</h2>
    <p>
      Many screenshots already contain a browser bar. If you put a new window around them, you get two bars. Use the trim slider to
      cut up to 400 pixels from the top until only the page is left. Then pick a style:
    </p>
    <ul>
      <li>
        <strong>Light</strong> has a tab and a white address bar. It fits most pages.
      </li>
      <li>
        <strong>Dark</strong> is the same window in dark colours.
      </li>
      <li>
        <strong>Bar only</strong> has no tab. Use it for small pictures, where a tab would take too much space.
      </li>
    </ul>
    <h2>Still picture, GIF or WebM</h2>
    <table>
      <thead>
        <tr>
          <th>Export</th>
          <th>Good for</th>
          <th>Keep in mind</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>PNG</td>
          <td>Portfolios, slides, documents</td>
          <td>Sharp text, can be transparent</td>
        </tr>
        <tr>
          <td>GIF</td>
          <td>Chats, email, places that do not play video</td>
          <td>Bigger file, at most 256 colours in a frame</td>
        </tr>
        <tr>
          <td>WebM</td>
          <td>Your own website</td>
          <td>Smaller file, but some apps cannot open it</td>
        </tr>
      </tbody>
    </table>
    <p>
      A still picture can be 400 to 4000 pixels wide, and the 2x option doubles it. JPG and WebP are there too. Clips are never
      transparent, so a clear background becomes white in them.
    </p>
    <h2>How the scrolling clip works</h2>
    <p>
      In clip mode the window is 16:10, like a laptop screen, and the page moves up inside it. The preview starts paused. Press Play
      to watch it, or drag the position slider to check one moment. Clips are 480, 640, 800 or 1080 pixels wide.
    </p>
    <p>
      A WebM clip is recorded while it plays, so a 6 second clip takes about 6 seconds to make. Keep the tab open until it is done. A
      GIF is made frame by frame at 12.5 frames per second, and you can cancel it at any time. If the GIF is too big to send, make it
      shorter or narrower first, then try the <Link href="/gif-compressor/">GIF compressor</Link>.
    </p>
    <h2>Limits with very long pages</h2>
    <p>
      Pictures longer than 4096 pixels on one side are made smaller when they open, to save memory. A full-page screenshot of 1440 x
      12000 pixels becomes about 490 pixels wide, and its text gets soft. For a long page, take a screenshot of the first three or
      four screens only. If your screenshot is in several parts, join them with
      the <Link href="/image-stitcher/">image stitcher</Link> before you open it here.
    </p>
    <h2>Before and after a redesign</h2>
    <p>
      Make one picture of the old page and one of the new page with the same width, style and padding. The frames then line up
      exactly. Put both files into the <Link href="/before-after-slider/">before and after slider</Link>, and the reader can drag
      between them. For a screenshot that is not a web page, the <Link href="/screenshot-beautifier/">screenshot beautifier</Link> has
      more background and text options.
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} relatedPosts={postsFor(SLUG)}>
      <BrowserFrame />
    </ToolPage>
  );
}
