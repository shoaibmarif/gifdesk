import Link from "next/link";
import { pageMetadata } from "#shared/seo";
import { ToolPage } from "#shared/ui";
import { VideoToGif } from "../../components/tools/lazy.tsx";
import { postsFor } from "../../content/blog-meta.ts";
import { site } from "../../site.config";

const SLUG = "video-to-gif";

export const metadata = pageMetadata(site, SLUG, {
  title: "Video to GIF Converter - MP4, WebM and MOV to GIF",
  description:
    "Convert MP4, WebM or MOV clips to GIF in your browser. Trim, crop, set width, frame rate and colours, add a caption and see the file size before you download.",
  keywords: ["video to gif", "mp4 to gif", "convert screen recording to gif", "make gif from video", "mov to gif"],
});

const steps = [
  { title: "Drop a video", text: "Drop an MP4, WebM or MOV file on the page, or press Open video. The first 5 seconds are selected for you." },
  { title: "Trim it and choose the settings", text: "Drag the two handles to pick up to 30 seconds. Then set the width, frame rate and colours." },
  { title: "Press Make GIF and download", text: "The tool reads the frames one by one, builds the GIF and shows its real size next to the download button." },
];

const faqs = [
  {
    q: "How long can the GIF be?",
    a: "You can select up to 30 seconds. Above 10 seconds the tool shows a warning, because the file gets large and slow to load. For most uses, 2 to 6 seconds is enough to show one action.",
  },
  {
    q: "Why is my GIF so big?",
    a: "A GIF stores a full picture for many moments, and it has no modern video compression. Make the clip shorter first, then reduce the width, the frame rate and the colours. For a screen recording, also turn on \"Store only what changes\".",
  },
  {
    q: "Does the GIF keep sound?",
    a: "No. The GIF format has no place for sound, so the audio is always lost. If you need sound, share the video file instead.",
  },
  {
    q: "Why can my browser not open this MOV file?",
    a: "MOV is a container, and the video inside can use different formats. Many phones record in HEVC (H.265), which some browsers cannot play. Save or export the clip as MP4 with H.264 and open that file.",
  },
  {
    q: "Is my video uploaded?",
    a: "No. Your browser opens the file, reads the frames and builds the GIF on your own device. The video is not sent to a server.",
  },
  {
    q: "What frame rate should I use?",
    a: "Use 10 frames per second for screen recordings and 12 to 15 for people or moving objects. Go to 20 or more only when fast motion looks jumpy. In our sample clip, 20 frames per second made the file twice as large as 10.",
  },
];

const about = (
  <>
    <h2>Turn a short video into a GIF</h2>
    <p>
      A GIF is useful when a clip must play by itself: in a README, a help page, a ticket or a chat. This tool takes one part of a
      video and turns it into a looping GIF.
    </p>
    <p>
      These settings are a good start. For a screen recording, use 640 px, 10 frames per second and 128 colours, and turn on
      &quot;Store only what changes&quot;. For a reaction GIF, use 320 px and 15 frames per second. For a product spin, use 480 px and
      12 frames per second.
    </p>

    <h2>What width and frame rate do to the file size</h2>
    <p>
      We made the same GIF four times from the sample clip on this page. It is a simple drawing of a bouncing ball, 5 seconds long. The
      settings were 256 colours, Floyd-Steinberg dither, normal speed and no crop, with &quot;Store only what changes&quot; turned off.
    </p>
    <div className="tk-table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">GIF size</th>
            <th scope="col">Frame rate</th>
            <th scope="col">Frames</th>
            <th scope="col">File size</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>320 x 240 px</td>
            <td>10 fps</td>
            <td>50</td>
            <td>101.1 KB</td>
          </tr>
          <tr>
            <td>320 x 240 px</td>
            <td>20 fps</td>
            <td>100</td>
            <td>202.2 KB</td>
          </tr>
          <tr>
            <td>640 x 480 px</td>
            <td>10 fps</td>
            <td>50</td>
            <td>188.9 KB</td>
          </tr>
          <tr>
            <td>640 x 480 px</td>
            <td>20 fps</td>
            <td>100</td>
            <td>377.7 KB</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      Twice the frame rate gave twice the file size. Twice the width gave a little less than twice the size here, because the drawing has
      large flat areas. A real camera clip has more detail and noise, so expect much bigger files than these.
    </p>

    <h2>How to keep the GIF small</h2>
    <ul>
      <li>Trim first. Cut the wait before the action and the pause after it.</li>
      <li>Crop to the part that matters. You can crop freely or use 1:1, 4:5 or 16:9.</li>
      <li>Pick the width at which people will see it. A GIF shown at 480 px does not need 1080 px.</li>
      <li>Try 128 or 64 colours for screens, charts and flat drawings. Keep 256 for skin and skies.</li>
    </ul>
    <p>
      If the result is still too big, open it in the <Link href="/gif-compressor/">GIF compressor</Link> and lower it further. If the place
      where you post accepts video, a video file is usually the better choice. You can turn an old GIF into one with{" "}
      <Link href="/gif-to-video/">GIF to video</Link>.
    </p>

    <h2>Speed, direction and captions</h2>
    <p>
      Speed goes from 0.5x to 2x. The frame rate stays the same, so a faster GIF is shorter and has fewer frames. &quot;Play backwards&quot; turns
      the clip around. &quot;Boomerang&quot; plays it forward and then back, which hides the jump in the loop but almost doubles the frames.
    </p>
    <p>
      The caption is one short line at the top or bottom. If you need several texts, or text on only some frames, make the GIF here and
      then open it in the <Link href="/gif-maker-and-editor/">GIF maker and editor</Link>. You can also hold single frames longer here:
      type a list of delays in seconds, one for each frame.
    </p>

    <h2>Limits to know about</h2>
    <p>
      The tool can only open video that your browser can play. GIF also has at most 256 colours in each frame, so soft gradients can
      show bands. Where your browser can make WebP images, you can save an animated WebP as well. 
    </p>
  </>
);

export default function Page() {
  return (
    <ToolPage site={site} slug={SLUG} steps={steps} faqs={faqs} about={about} relatedPosts={postsFor(SLUG)}>
      <VideoToGif />
    </ToolPage>
  );
}
