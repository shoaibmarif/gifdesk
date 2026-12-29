import Link from "next/link";
import type { Faq } from "#shared/seo";

export const faqs: Faq[] = [
  { q: "Is MP4 always smaller than GIF?", a: "For clips with real movement, nearly always. A tiny icon with a few flat colours and a few frames can be smaller as a GIF." },
  { q: "Can an MP4 loop like a GIF?", a: "Yes, on a web page, if the video tag has the loop, muted, autoplay and playsinline attributes. In a chat or an email, the app decides." },
  { q: "Does converting a GIF to MP4 improve its quality?", a: "No. The colours and frames that were lost when the GIF was made do not come back. Convert from the original video when you have it." },
  { q: "Can I use an MP4 in an email?", a: "Do not count on it. Many email apps do not play video inside a message. Use a GIF or a still picture that links to the video." },
];

export function Body() {
  return (
    <>
      <p>
        Use MP4 when the place you are posting to can play video. Use GIF when it only accepts images, or when the clip is tiny and must start and loop with no player. Below are the reasons, the exceptions and a way to test your own clip.
      </p>

      <h2>The differences that matter</h2>
      <table>
        <thead><tr><th></th><th>GIF</th><th>MP4 (H.264)</th></tr></thead>
        <tbody>
          <tr><td>Colours</td><td>Up to 256 in a frame</td><td>Millions</td></tr>
          <tr><td>Sound</td><td>None</td><td>Yes</td></tr>
          <tr><td>Clear background</td><td>Yes, fully clear or fully solid</td><td>No</td></tr>
          <tr><td>Works as an image</td><td>Yes, almost anywhere</td><td>No, it needs a video player</td></tr>
          <tr><td>Starts and loops alone</td><td>Yes</td><td>Only where the page or app allows it</td></tr>
          <tr><td>Can be paused</td><td>Not in most places</td><td>Yes, with controls</td></tr>
          <tr><td>Movement</td><td>Stores changed pixels again</td><td>Describes how blocks move</td></tr>
        </tbody>
      </table>

      <h2>Why a video is usually smaller</h2>
      <p>
        GIF is a format from the 1980s. It looks for repeated runs of pixels in each frame. The best it can do between frames is skip the pixels that did not change. If the camera moves, every pixel changes, and almost all of it is stored again.
      </p>
      <p>
        H.264, the format inside most MP4 files, works differently. It can say that a block of the picture moved a little to the left and store only the small difference that is left. It also throws away fine detail that the eye is likely to miss. For a clip of a person walking, that is a very large advantage.
      </p>
      <p>
        The advantage shrinks when nothing moves. A small loading icon with three flat colours is a good fit for GIF, and a video file carries some fixed overhead that such a tiny clip cannot win back.
      </p>

      <h3>One measured example</h3>
      <p>
        We ran the sample from our own <Link href="/gif-to-video/">GIF to video converter</Link> through both formats. It is a drawn boat, 480 x 270 pixels, 24 frames and just under two seconds long, played once.
      </p>
      <table>
        <thead><tr><th scope="col">File</th><th scope="col">Size</th><th scope="col">Saved</th></tr></thead>
        <tbody>
          <tr><td>Original GIF</td><td>269 KB</td><td>-</td></tr>
          <tr><td>MP4</td><td>57 KB</td><td>79%</td></tr>
          <tr><td>WebM</td><td>30 KB</td><td>89%</td></tr>
        </tbody>
      </table>
      <p>
        This is one short drawing, and your own clip will give different numbers. The WebM file is recorded by the browser, and its size changes from one browser to another.
      </p>

      <h2>Choose by where it is going</h2>
      <h3>Your own web page</h3>
      <p>
        Use a video. Add the attributes for silent looping and it behaves like a GIF, with less to download. Include a still picture as the poster, so that something is shown while it loads, and write a short text description for people who cannot see it.
      </p>
      <h3>A README or a documentation page</h3>
      <p>
        A GIF is the safe option, because it is placed like any other image and shows up in most viewers. Keep it short. Some platforms accept uploaded video too, so check yours.
      </p>
      <h3>Email</h3>
      <p>
        Use a GIF or a still image with a link. Put the most important message in the first frame, because some email apps show only that one.
      </p>
      <h3>Social media</h3>
      <p>
        Use MP4. Feeds are built for video, and a GIF is often converted during upload anyway. If you convert it yourself, you see the result before others do.
      </p>
      <h3>Chat</h3>
      <p>
        Both work in most apps. GIF feels lighter for a reaction. MP4 is better for anything longer than a few seconds, and for anything with sound.
      </p>
      <h3>Slides and documents</h3>
      <p>
        A GIF plays in most slide programs with no setup. A video gives you a start button, which is useful when you want to talk first.
      </p>

      <h2>Test your own clip, step by step</h2>
      <ol>
        <li>Start from the original video if you have it. Trim it to the part you need.</li>
        <li>Make a GIF with the <Link href="/video-to-gif/">video to GIF converter</Link> at 640 pixels wide and 10 frames per second. Write down the size.</li>
        <li>Open that GIF in the <Link href="/gif-to-video/">GIF to video converter</Link>, choose MP4 and convert it. The page shows both sizes.</li>
        <li>Play the two side by side. Look at skin, skies and small text.</li>
        <li>Check the list above for the place where you are posting, then choose.</li>
      </ol>
      <p>
        If you have only a GIF, start at step three. Everything runs in your browser, so you can test private clips without sending them to a server.
      </p>

      <h2>What about WebM and animated WebP?</h2>
      <p>
        WebM is another video format, often a little smaller than H.264 at the same quality. Modern browsers play it. Some older devices and some social apps do not, so MP4 remains the safer file to hand to somebody else.
      </p>
      <p>
        Animated WebP is an image format, like GIF, with full colour and soft transparency. It is a good choice on your own site. For a file that will be passed around, GIF still opens in more places.
      </p>

      <h2>Looping a video on a web page</h2>
      <p>This is the smallest useful version. Replace the file names and the description with your own.</p>
      <pre>
        <code>{`<video autoplay loop muted playsinline
  width="640" height="360" poster="demo.jpg"
  aria-label="A form is filled in and saved">
  <source src="demo.mp4" type="video/mp4">
</video>`}</code>
      </pre>
      <p>
        Muted is needed, because browsers block videos with sound from starting by themselves. The playsinline attribute stops iPhones from opening the clip in full screen. The width and height keep the page from jumping while it loads. If the clip runs for more than five seconds, give people a way to pause it, for example by adding the controls attribute. Constant movement makes text hard to read for some readers.
      </p>

      <h2>Common mistakes</h2>
      <h3>Renaming the file</h3>
      <p>Changing .gif to .mp4 in the name does not convert anything. The content is still a GIF, and many players will refuse it.</p>
      <h3>Going from video to GIF and back to video</h3>
      <p>
        Colours are lost on the way to GIF and stay lost. Use the first video for the final MP4, and use a converted GIF only when nothing else is left.
      </p>
      <h3>Expecting a clear background in MP4</h3>
      <p>
        Clear areas have to be filled with a colour. Pick the colour of the page where the video will sit, or stay with GIF or WebP.
      </p>
      <h3>Using a GIF for a long demo</h3>
      <p>
        People cannot pause it, skip back or see how long it is. After about 15 seconds, a video with controls is kinder to them.
      </p>
      <h3>Fighting with a GIF that should be a video</h3>
      <p>
        If you have cut colours and frames and the file is still too large, the format is the problem. The guide to <Link href="/blog/reduce-gif-file-size-without-ruining-it/">reducing GIF file size</Link> shows how far you can go before it is time to switch. If you need only one frame, save it as a still picture and compress it with <a href="https://imgshrink.netlify.app">Image Studio</a>.
      </p>

      <h2>The decision in four questions</h2>
      <ol>
        <li>Does it need sound or a pause button? Use MP4.</li>
        <li>Does the place accept only images? Use GIF.</li>
        <li>Does it need a clear background? Use GIF, or WebP on your own site.</li>
        <li>For anything else, convert both, compare the sizes and send the smaller one that looks right.</li>
      </ol>
    </>
  );
}
