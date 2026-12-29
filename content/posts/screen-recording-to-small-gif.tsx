import Link from "next/link";
import type { Faq } from "#shared/seo";

export const faqs: Faq[] = [
  { q: "What frame rate is best for a screen recording GIF?", a: "Start at 10 frames per second. Clicks, menus and typing are easy to follow at that speed. Try 15 only if a smooth movement is the thing you want to show." },
  { q: "How long should a GIF be?", a: "Aim for 3 to 8 seconds and one action. If you need more than about 15 seconds, a video is usually the better choice." },
  { q: "Does a GIF have sound?", a: "No. The GIF format has no audio track. Use a video if people need to hear something." },
  { q: "Is my recording uploaded when I convert it here?", a: "No. The video is read and converted by your own browser, on your own device." },
];

export function Body() {
  return (
    <>
      <p>
        A short GIF in a README, a ticket or a chat can replace a paragraph of explanation. It plays by itself, it loops and nobody has to press anything. The problem is weight. A ten second recording can turn into a file that a chat app refuses and a page takes a long time to load. This guide shows why that happens and which settings to change, in order.
      </p>

      <h2>Why GIFs get big</h2>
      <p>
        A GIF is a stack of pictures with a delay between them. Three numbers decide how much there is to store: the pixels in each frame, the number of frames and the number of colours. Multiply the first two and you can see the problem before you convert anything.
      </p>
      <table>
        <thead><tr><th>10 second clip</th><th>Frames</th><th>Pixels to store</th></tr></thead>
        <tbody>
          <tr><td>1920 x 1080 at 30 fps</td><td>300</td><td>622 million</td></tr>
          <tr><td>1280 x 720 at 15 fps</td><td>150</td><td>138 million</td></tr>
          <tr><td>640 x 360 at 10 fps</td><td>100</td><td>23 million</td></tr>
          <tr><td>640 x 360 at 10 fps, cut to 5 seconds</td><td>50</td><td>12 million</td></tr>
        </tbody>
      </table>
      <p>
        The last row has about one fiftieth of the pixels in the first. Compression changes the final file size, so the file will not be exactly fifty times smaller, but the direction is always the same. Fewer seconds, fewer pixels and fewer frames beat every clever setting that comes later.
      </p>

      <p>
        Pixels are not the whole story, because flat colour packs well. We ran the drawn five-second sample in the <Link href="/video-to-gif/">Video to GIF converter</Link> at 256 colours, with every frame stored in full:
      </p>
      <table>
        <thead>
          <tr><th>Size</th><th>10 fps</th><th>20 fps</th></tr>
        </thead>
        <tbody>
          <tr><td>320 x 240</td><td>101 KB</td><td>202 KB</td></tr>
          <tr><td>640 x 480</td><td>189 KB</td><td>378 KB</td></tr>
        </tbody>
      </table>
      <p>
        Twice the frames made twice the file. Four times the pixels made it a little under twice as big, because the sample is mostly flat colour. A real recording has more detail, so expect larger files and a bigger jump with width.
      </p>

      <h2>Record with the GIF in mind</h2>
      <ul>
        <li>Make the window small before you record. A 1000 pixel wide window that is reduced to 640 stays readable. A full monitor reduced to 640 does not.</li>
        <li>Zoom the app to 125% if its labels are small.</li>
        <li>Turn off notifications and hide private tabs, names and addresses.</li>
        <li>Move the mouse slowly and directly. Each wander adds changed pixels to every frame.</li>
        <li>Wait half a second before the first click and after the last one. It gives the loop a natural pause.</li>
      </ul>
      <p>
        Windows has a recorder in the Snipping Tool, and a Mac opens one with <kbd>Cmd</kbd> + <kbd>Shift</kbd> + <kbd>5</kbd>. Any recorder that saves a video your browser can play will do. MP4 with H.264 is the safest choice.
      </p>

      <h2>Convert it, step by step</h2>
      <ol>
        <li>
          <strong>Open the recording</strong> in the <Link href="/video-to-gif/">video to GIF converter</Link>. The file stays on your device.
        </li>
        <li>
          <strong>Trim first.</strong> Set the start just before the action and the end just after the result. Most recordings begin with a few seconds of finding the window, and those seconds are pure waste.
        </li>
        <li>
          <strong>Crop to the part that moves.</strong> If the demo is about a form on the left, the empty right half of the screen does not need to be there.
        </li>
        <li>
          <strong>Set the width.</strong> Try 640 pixels. For a small panel, 480 may be enough. Check the smallest label that a reader must be able to read.
        </li>
        <li>
          <strong>Set 10 frames per second.</strong> This is a third of the frames in a 30 fps recording and still looks fine for clicks and typing.
        </li>
        <li>
          <strong>Keep the option that stores only what changes switched on.</strong> In a screen recording most of the picture stands still, so there is little to store from one frame to the next.
        </li>
        <li>
          <strong>Convert, look, then adjust one thing.</strong> If the file is too big, shorten it or reduce the width before you touch the colours.
        </li>
      </ol>

      <h2>Colours and dither, in plain words</h2>
      <p>
        Each GIF frame can use at most 256 colours. App screens are mostly flat areas, so they often look right with 128 or even 64. Photos and video inside the recording need more.
      </p>
      <p>
        Dither mixes dots of two colours to suggest a third. It hides stripes in gradients, but the dots are noise, and noise does not pack well. For a plain interface, turn dither off or keep it low. For a recording with photos in it, leave a little on.
      </p>

      <h2>Why a still background saves so much</h2>
      <p>
        A GIF frame does not have to cover the whole picture. If only a button changed, the frame can hold just the area around that button, and the pixels that stayed the same can be left clear. This is called frame differencing.
      </p>
      <p>
        It explains some odd results. A long recording of typing can be smaller than a short one of scrolling, because scrolling changes nearly every pixel in each frame. When you can, jump to the right place before you record instead of scrolling to it. Fades, spinning loaders and videos playing in a corner have the same cost.
      </p>

      <h2>Settings to try first</h2>
      <table>
        <thead><tr><th>Where it goes</th><th>Width</th><th>Frame rate</th><th>Length</th></tr></thead>
        <tbody>
          <tr><td>README or docs page</td><td>640 to 800</td><td>10</td><td>5 to 8 seconds</td></tr>
          <tr><td>Bug ticket</td><td>640</td><td>10</td><td>Only the steps that show the fault</td></tr>
          <tr><td>Chat message</td><td>480</td><td>10</td><td>3 to 5 seconds</td></tr>
          <tr><td>Product demo with animation</td><td>640</td><td>15</td><td>3 to 6 seconds</td></tr>
        </tbody>
      </table>
      <p>
        Every site sets its own upload limit and can change it, so check the current limit where you are going to post.
      </p>

      <h2>When to send a video instead</h2>
      <p>
        If the place you are posting to plays MP4 files, compare the two before you decide. Modern video formats store movement far better than GIF does, and they keep more colours. A GIF earns its place where only images are allowed, or where it must start and loop with no player around it. The post on <Link href="/blog/gif-vs-mp4-which-to-use/">GIF vs MP4</Link> goes through the choice, and the <Link href="/gif-to-video/">GIF to video converter</Link> turns a finished GIF into an MP4 if you change your mind.
      </p>

      <h2>Common mistakes</h2>
      <h3>Converting the whole recording</h3>
      <p>Trim first. Every second you remove lets the remaining seconds look better at the same size.</p>
      <h3>Choosing 30 frames per second because the video had it</h3>
      <p>
        GIF delays are counted in hundredths of a second, so 30 fps cannot even be stored exactly. You triple the frames compared with 10 fps, and most viewers will not notice in a demo of a form.
      </p>
      <h3>Making the picture too small to read</h3>
      <p>If the text is too small to read, crop tighter instead of shrinking the whole screen.</p>
      <h3>Showing three features in one loop</h3>
      <p>Viewers join a loop at any point. One action per GIF is easy to follow. Make three files for three actions.</p>
      <h3>Compressing the same file again and again</h3>
      <p>
        Each lossy pass adds marks on top of the marks from before. Go back to the original recording and convert once with better settings. If you no longer have it, use the <Link href="/gif-compressor/">GIF compressor</Link> once, starting from the best copy you have.
      </p>

      <h2>Finish the page around it</h2>
      <p>
        Write one line under the GIF that says what it shows, and add alt text for people who cannot see it. If the page also has still pictures, compress those too, for example with <a href="https://imgshrink.netlify.app">Image Studio</a>, so that the GIF is not competing with heavy photos for the same connection.
      </p>
      <p>
        Work in this order: trim, crop, width, frame rate, and colours last. Most recordings are small enough before you reach the end of that list.
      </p>
    </>
  );
}
