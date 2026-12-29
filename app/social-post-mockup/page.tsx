import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { SocialMockup } from "../../components/tools/lazy.tsx";
import { postsFor } from "../../content/blog-meta.ts";
import { site } from "../../site.config";

const SLUG = "social-post-mockup";

export const metadata = pageMetadata(site, SLUG, {
  title: "Social Post Mockup - Preview Posts Before Posting",
  description:
    "Preview a photo and caption inside a generic social feed card or story frame, for client approval or planning. Light and dark styles, RTL captions, all local.",
  keywords: ["social media post mockup", "instagram post preview", "post mockup generator", "social media preview tool"],
});

const steps = [
  { title: "Drop the image", text: "Drop one photo, or up to ten for a carousel. The sample picture is replaced by yours." },
  { title: "Add the details and pick a layout", text: "Type the name, handle and caption. Then choose a photo post, text post, story frame or link preview, in light or dark." },
  { title: "Export PNG", text: "Save a picture 1080 px wide, copy it into a chat, or choose JPG for a smaller file." },
];

const faqs = [
  {
    q: "Does this use real platform logos?",
    a: "No. The cards are plain shapes made for this tool. They hold no platform names, logos or copied screens. The tick badge is also our own drawing, and it is off until you turn it on.",
  },
  {
    q: "Where will the caption be cut?",
    a: "The mockup cuts after a set number of lines and shows the word more. That is a planning guide, because each app has its own rule and changes it. Put the main point in the first line. You can also turn the cut off to show the full caption.",
  },
  {
    q: "Can I write in Urdu or Arabic?",
    a: "Yes. When the caption starts with Urdu or Arabic letters, the text aligns to the right and gets taller lines. The letters use the fonts on your device, so the style may differ on another computer.",
  },
  {
    q: "Is this for fake posts?",
    a: "No. It is for planning and design previews of posts you or your client will publish. Do not use it to show words a real person did not write. Keep the watermark on if a mockup could be taken for a real post.",
  },
];

const about = (
  <>
    <h2>Show the post before it is public</h2>
    <p>
      A caption in an email and a photo in a folder are hard to judge apart. A mockup puts them in one picture, so a client
      can approve the crop, the wording and the first line together. The cards are generic on purpose, so nobody spends the review comparing icons with the real app.
    </p>
    <p>
      This tool is for planning and design previews, not for faking posts by real people. All the names in the examples are
      made up.
    </p>

    <h2>Four layouts</h2>
    <table>
      <thead>
        <tr>
          <th>Layout</th>
          <th>Picture</th>
          <th>Caption cut after</th>
          <th>Watermark at start</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Photo post</td>
          <td>Square, 1080 x 1080 px</td>
          <td>2 lines</td>
          <td>Off</td>
        </tr>
        <tr>
          <td>Text post</td>
          <td>None</td>
          <td>6 lines</td>
          <td>Off</td>
        </tr>
        <tr>
          <td>Story frame</td>
          <td>Full frame, 1080 x 1920 px</td>
          <td>3 lines</td>
          <td>On</td>
        </tr>
        <tr>
          <td>Link preview</td>
          <td>Wide, above a page title</td>
          <td>3 lines</td>
          <td>Off</td>
        </tr>
      </tbody>
    </table>
    <p>
      Every export is 1080 px wide. The height of the feed cards grows with the caption. Photos fill their space and are
      trimmed equally from opposite sides, so keep faces and text away from the edges.
    </p>

    <h2>Writing for the cut</h2>
    <p>
      The line under the preview tells you about how many characters show before the cut. Use it to test your opening. Say
      what is new, where or when in the first sentence. Move hashtags and long details to the end. Captions can have up to
      2,200 characters here. Line breaks are kept, and an empty line counts as a line.
    </p>

    <h2>Carousel previews</h2>
    <p>
      Add up to ten images to see dots under the photo. Select a picture in the strip to show it, then use the move buttons
      to change the order. Each export holds the picture you selected. To send the whole set, export once for each picture.
      For one image that runs across several posts, cut it first with the{" "}
      <Link href="/instagram-grid-splitter/">Instagram grid splitter</Link>.
    </p>

    <h2>A simple approval routine</h2>
    <ul>
      <li>Write a clear time text, such as Draft for approval.</li>
      <li>Leave the like and comment counts blank. Invented numbers distract people and can mislead them.</li>
      <li>Export the light and dark cards if the photo has a white or black edge.</li>
      <li>Send the caption as text too, so the client can correct it.</li>
    </ul>

    <h2>What stays on your device</h2>
    <p>
      Photos, the avatar and captions are handled in your browser and are not uploaded. Nothing is kept after you
      refresh the page.
    </p>
    <p>
      Need several photos in one square? Build it in the <Link href="/">collage maker</Link> and bring the result here. To
      show the finished card on a phone, place it in a <Link href="/device-mockup/">device mockup</Link>.
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} relatedPosts={postsFor(SLUG)}>
      <SocialMockup />
    </ToolPage>
  );
}
