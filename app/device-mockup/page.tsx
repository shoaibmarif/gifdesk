import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { DeviceMockup } from "../../components/tools/lazy.tsx";
import { postsFor } from "../../content/blog-meta.ts";
import { site } from "../../site.config";

const SLUG = "device-mockup";
export const metadata = pageMetadata(site, SLUG, {
  title: "Device Mockup Generator - Phone, Tablet and Laptop",
  description:
    "Put app or website screenshots into clean phone, tablet, laptop and monitor frames, with angle, shadow and transparent background. Free and in your browser.",
  keywords: ["phone mockup generator", "device mockup online", "app screenshot in phone frame", "laptop mockup free"],
});

const steps = [
  {
    title: "Drop a screenshot",
    text: "Drop a file on the tool, paste it, or use the Open screenshot button. For the laptop and phone pair, drop two files.",
  },
  {
    title: "Pick a device and background",
    text: "Choose a phone, tablet, laptop, monitor or watch and a frame colour. Then set the angle and the background.",
  },
  {
    title: "Export PNG",
    text: "Set the height, then download the mockup or copy it to the clipboard.",
  },
];

const faqs = [
  {
    q: "Are these real brand devices?",
    a: "No. Every frame is a simple shape drawn by this tool, with no logo and no brand name. They look like a modern phone or laptop, but they do not copy one product.",
  },
  {
    q: "Can I use the mockups commercially?",
    a: "Yes. You can use the exported pictures in shops, client work, ads and app pages, and no credit is needed. You still need the right to use the screenshot you put inside the frame.",
  },
  {
    q: "How do I get a transparent background?",
    a: "The background is transparent when the tool opens, so you only have to export as PNG or WebP. If you added a colour, choose Transparent again in the background settings. JPG has no transparency and fills the clear area with white.",
  },
  {
    q: "What screenshot size fits best?",
    a: "Use a screenshot with the same shape as the screen. A normal upright phone screenshot fits the phone, a 16:10 screenshot fits the laptop and a 16:9 one fits the monitor. The table on this page lists the exact shapes.",
  },
];

const about = (
  <>
    <h2>What this tool draws</h2>
    <p>
      A mockup shows your app or website on a device, so people understand at once where they would use it. This tool draws five
      devices: phone, tablet, laptop, monitor and watch. There is also a pair with a laptop and a phone in one picture. The frames
      come in graphite, silver, white, pink and mint. The phone can have a punch hole, a notch or a flat front.
    </p>
    <h2>Which screenshot shape fits which device</h2>
    <p>The screens have fixed shapes. A screenshot with the same shape fills the screen without losing anything.</p>
    <table>
      <thead>
        <tr>
          <th>Device</th>
          <th>Screen shape</th>
          <th>Example size in pixels</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Phone</td>
          <td>20:43</td>
          <td>1080 x 2322</td>
        </tr>
        <tr>
          <td>Phone, flat front</td>
          <td>1:2</td>
          <td>1080 x 2160</td>
        </tr>
        <tr>
          <td>Tablet</td>
          <td>13:18</td>
          <td>1560 x 2160</td>
        </tr>
        <tr>
          <td>Laptop</td>
          <td>16:10</td>
          <td>1440 x 900</td>
        </tr>
        <tr>
          <td>Monitor</td>
          <td>16:9</td>
          <td>1920 x 1080</td>
        </tr>
      </tbody>
    </table>
    <p>
      Phone screenshots differ a little from model to model, so a thin strip may be cut. The tool tells you how much of the picture
      is hidden, as a percentage.
    </p>
    <h2>When the shape does not match</h2>
    <p>You have three ways to fix it:</p>
    <ul>
      <li>
        <strong>Fill the screen.</strong> The screenshot covers the whole screen and the extra part is cut. The top always stays,
        because that is where the header and menu are.
      </li>
      <li>
        <strong>Show all of it.</strong> The full screenshot is visible, with a colour of your choice behind it.
      </li>
      <li>
        <strong>Turn the device sideways.</strong> A wide screenshot on an upright phone gets a button that rotates the phone.
        Tablets turn too.
      </li>
    </ul>
    <h2>Small details that make it look real</h2>
    <p>
      A real status bar shows your battery, the time and your notifications. Turn on the clean status bar to cover it with a simple
      one, and set its colour to match your app header. Glass reflection adds a light band from 0 to 30 percent. Keep it low, or the
      text under it becomes hard to read. The angle slider uses true perspective, and 0 keeps the device flat.
    </p>
    <h2>Laptop and phone in one picture</h2>
    <p>
      Choose the pair to show a responsive website. Drop two files at once and the tool puts the wide one on the laptop and the tall
      one on the phone. You can also open each file with its own button. If your screenshot is a long page, cut the part you want first, because only the top of it will show.
    </p>
    <h2>Where to use the result</h2>
    <p>
      The default export is 1200 pixels tall on a transparent background, with 60 pixels of space around the device. That is good for
      a website section or a slide. You can set any height from 300 to 3000 pixels and double it with the 2x option. App stores have
      their own size rules, so check them before you use a mockup as a store screenshot.
    </p>
    <p>
      To show only a web page, the <Link href="/browser-window-frame/">browser window frame</Link> is a better fit and keeps more
      of the page readable. For a screenshot on a coloured background without a device, use
      the <Link href="/screenshot-beautifier/">screenshot beautifier</Link>. A sample post for the phone comes from
      the <Link href="/social-post-mockup/">social post mockup</Link> tool.
    </p>
    <p>Your screenshots stay on your device. Nothing is uploaded.</p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} relatedPosts={postsFor(SLUG)}>
      <DeviceMockup />
    </ToolPage>
  );
}
