import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { Stitcher } from "../../components/tools/lazy.tsx";
import { postsFor } from "../../content/blog-meta.ts";
import { site } from "../../site.config";

const SLUG = "image-stitcher";
export const metadata = pageMetadata(site, SLUG, {
  title: "Image Stitcher - Join Screenshots Top to Bottom",
  description:
    "Join screenshots and photos into one long or wide image, match widths, trim status bars and remove repeated overlap. Free, private and in your browser.",
  keywords: [
    "stitch images together",
    "combine screenshots vertically",
    "merge photos side by side",
    "long screenshot maker",
    "join images online",
  ],
});

const steps = [
  { title: "Drop the images", text: "Add two or more JPG, PNG or WebP files. Your first files replace the sample, and later ones are added at the end." },
  { title: "Set the order and direction", text: "Drag the small pictures into order, or sort them by name or date. Then choose vertical or horizontal and set the gap." },
  { title: "Export PNG or JPG", text: "WebP works too. If the result is too large for one file, you get equal parts in a ZIP." },
];

const faqs = [
  {
    q: "How do I join WhatsApp screenshots into one image?",
    a: "Add the screenshots, sort them by name or date, and turn on Auto-trim repeated area. It removes chat lines that appear twice. Set Cut from top to the height of your status bar (80 px suits many phones), then press Use this trim on all images.",
  },
  {
    q: "Is there a size limit?",
    a: "One saved image can be up to 16,384 px long, and iPhones and iPads also have a lower limit on total pixels. When your result is larger, the tool splits it into equal parts and saves them as a ZIP. Very long sets also need a lot of memory, so close other tabs if the page slows down.",
  },
  {
    q: "Can I put images side by side?",
    a: "Yes. Set the direction to Side by side and the images are matched by height and joined from left to right. Add a gap if you want a border between them.",
  },
  {
    q: "Does it reduce quality?",
    a: "PNG export adds no compression loss. With Smallest, wider images are scaled down to the narrowest one, and you see a warning if any image shrinks to less than half. Choose Keep sizes if you want no scaling at all.",
  },
  {
    q: "Are my chats uploaded?",
    a: "No. The images are opened, joined and saved inside your browser, and they are never sent to a server. Nothing is kept after you refresh or close the page.",
  },
];

const about = (
  <>
    <h2>What the stitcher does</h2>
    <p>
      It puts your images in one line, makes their edges match and saves a single file. The usual job is a long chat or web page
      that took several phone screenshots. It also suits a bill photographed in halves, a set of comic panels or a few product
      photos in a row.
    </p>
    <p>
      Nothing is uploaded. Chats, bills and bank screens are private, so all the work happens on your own device. Before you
      share the result, check it for names, numbers and addresses. You can cover them with the{" "}
      <Link href="/image-annotator/">Image Annotator</Link>.
    </p>
    <h2>How repeated chat lines are removed</h2>
    <p>
      When you scroll and take the next screenshot, a few messages usually appear in both. Turn on auto-trim and the tool
      compares the last 30 percent of one image with the first 30 percent of the next. If at least 40 rows of pixels are the
      same, it keeps them once. A fixed bar at the bottom of the first image, or at the top of the next, is cut at that join
      as well.
    </p>
    <p>
      The rows must match exactly. Original PNG screenshots from one phone are the best input. Screenshots that were sent through
      a chat app are often saved again as JPG, and that changes pixels, so the tool may find nothing. A moving wallpaper or a
      new unread badge can also stop a match. In those cases, select each image and set the trim by hand.
    </p>
    <h2>Which size setting to choose</h2>
    <table>
      <thead>
        <tr>
          <th scope="col">Setting</th>
          <th scope="col">What happens</th>
          <th scope="col">Use it for</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">Smallest</th>
          <td>Larger images are scaled down to the smallest one</td>
          <td>Screenshots from the same phone</td>
        </tr>
        <tr>
          <th scope="row">Largest</th>
          <td>Smaller images are enlarged and may look soft</td>
          <td>Keeping fine text in the largest image</td>
        </tr>
        <tr>
          <th scope="row">Fixed</th>
          <td>Every image gets the size you type, 200 to 6000 px</td>
          <td>A page or shop that asks for a set width</td>
        </tr>
        <tr>
          <th scope="row">Keep sizes</th>
          <td>No scaling, and the empty space is filled with colour</td>
          <td>Mixed images that must stay exact</td>
        </tr>
      </tbody>
    </table>
    <p>The setting controls width when you join top to bottom, and height when you join side by side.</p>
    <h2>Tips for a tidy result</h2>
    <ul>
      <li>Scroll about two thirds of the screen between screenshots, so each pair shares some lines but not too many.</li>
      <li>Sort by name first. Screenshot names usually hold a date or a running number.</li>
      <li>Use PNG for text and JPG for photos. JPG files of photos are usually much smaller.</li>
      <li>Add a thin line between images when two similar screens run into each other.</li>
      <li>See-through images keep their clear areas in PNG and WebP.</li>
    </ul>
    <p>
      For a grid with rows and columns, the <Link href="/">Collage Maker</Link> is the better choice. To show one web page
      screenshot neatly, try the <Link href="/browser-window-frame/">Browser Window Frame</Link>.
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} relatedPosts={postsFor(SLUG)}>
      <Stitcher />
    </ToolPage>
  );
}
