import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { GifToVideo } from "../../components/tools/lazy.tsx";
import { postsFor } from "../../content/blog-meta.ts";
import { site } from "../../site.config";

const SLUG = "gif-to-video";
export const metadata = pageMetadata(site, SLUG, {
  title: "GIF to MP4 and WebM Converter - In Browser",
  description:
    "Convert GIF to MP4 or WebM in your browser with the same timing, a background for transparent areas and loop count. Often far smaller. Nothing uploaded.",
  keywords: ["gif to mp4", "convert gif to video", "gif to webm", "gif to mp4 for whatsapp"],
});

const steps = [
  { title: "Drop a GIF.", text: "Open a GIF from your device, or try the drawn sample first." },
  { title: "Choose the format, loops and background.", text: "MP4 works in most places. Set how many times the GIF plays, and pick a colour to fill its transparent areas." },
  { title: "Convert and download.", text: "MP4 converts by itself. For WebM, press Convert and wait while it records. Then save the file." },
];

const faqs = [
  {
    q: "Why convert a GIF to MP4?",
    a: "The file is often much smaller, and people can pause it. Many chat apps and social sites also handle video better than GIF. Our 269.3 KB sample became a 56.5 KB MP4.",
  },
  {
    q: "Why is MP4 not available in my browser?",
    a: "MP4 needs a video encoder inside the browser, and some browsers do not offer one. In that case the tool records the video in real time instead and tells you which format you got. The current version of Chrome or Edge is a good first choice.",
  },
  {
    q: "What happens to transparent parts?",
    a: "They are filled with the background colour you choose. White is the default. Pick the colour of the page or slide where the video will be shown, and the edges will blend in.",
  },
  {
    q: "Can I loop the video?",
    a: "A video file cannot tell the player to repeat forever, as a GIF can. You can repeat the GIF up to 10 times inside the video. On your own web page or slide, turn on the loop setting of the player.",
  },
];

const about = (
  <>
    <h2>Why the video is usually smaller</h2>
    <p>
      A GIF keeps its frames as pictures with up to 256 colours. A video stores a full picture now and then, and mostly describes what moved
      in between. It can also use many more colours. That is why the same animation is often smaller as a video.
    </p>
    <p>
      We measured the sample that opens with this tool: a drawn boat at dusk, 480 x 270 px, 24 frames, 1.92 seconds. All rows use one loop,
      full size and automatic bitrate.
    </p>
    <table>
      <thead>
        <tr>
          <th scope="col">Format</th>
          <th scope="col">File size</th>
          <th scope="col">Saved</th>
          <th scope="col">How it is made</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>GIF</td>
          <td>269.3 KB</td>
          <td>None</td>
          <td>The original</td>
        </tr>
        <tr>
          <td>MP4 (H.264)</td>
          <td>56.5 KB</td>
          <td>79%</td>
          <td>Converted at full speed</td>
        </tr>
        <tr>
          <td>WebM</td>
          <td>30.1 KB</td>
          <td>88.8%</td>
          <td>Recorded while it plays</td>
        </tr>
      </tbody>
    </table>
    <p>Your browser contains the video encoder, so another browser can give other sizes.</p>
    <h2>How looping works in a video</h2>
    <p>
      A GIF repeats forever without growing. A video has to store every pass. When we set the sample to play 6 times, it ran for 11.5 seconds and the MP4 grew to 664.5 KB. That is larger than the GIF. Use one loop if the player can repeat the
      video, and more loops only when a very short clip would end too soon.
    </p>
    <h2>Timing, size and background</h2>
    <ul>
      <li>
        <strong>Timing:</strong> every GIF frame can have its own delay, and the MP4 keeps those delays. If an editing app does not like
        uneven timing, choose Even 30 fps.
      </li>
      <li>
        <strong>WebM length:</strong> a recorded WebM can end a fraction of a second early. Choose MP4 when exact timing matters.
      </li>
      <li>
        <strong>Size:</strong> scale from 50% to 200%. Scaling up adds no detail. Video sizes must be even numbers, so an odd width or
        height gets 1 px more.
      </li>
      <li>
        <strong>Sound:</strong> a GIF has no sound, so the video has none.
      </li>
    </ul>
    <h2>How many times to play it</h2>
    <p>
      &quot;Play it&quot; sets how many times the GIF runs, from 1 to 10. For WhatsApp, aim for about 10 seconds in total. A WhatsApp
      status video can last up to 90 seconds, and MP4 is supported (checked December 2026). For X, about 6 seconds is enough. For a
      slide deck, play it once and set the slide to loop the video.
    </p>
    <h3>When to stay with GIF</h3>
    <p>
      Some places accept only pictures, such as many email signatures. In that case <Link href="/gif-compressor/">make the GIF smaller</Link>{" "}
      instead. To go the other way, use <Link href="/video-to-gif/">video to GIF</Link>.
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} relatedPosts={postsFor(SLUG)}>
      <GifToVideo />
    </ToolPage>
  );
}
