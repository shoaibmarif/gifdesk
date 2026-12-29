import Link from "next/link";
import type { Faq } from "#shared/seo";

export const faqs: Faq[] = [
  { q: "What reduces GIF size the most?", a: "Cutting length and making the picture smaller. Half the width and height leaves a quarter of the pixels in every frame." },
  { q: "Can I compress a GIF without losing quality?", a: "A little. Storing only the pixels that change and removing hidden comments does not alter the picture. Larger savings need fewer frames, pixels or colours." },
  { q: "What does lossy GIF compression do?", a: "It swaps some pixels for near matches so that longer runs repeat and the file packs tighter. Low values are hard to see. High values look grainy." },
  { q: "Why did my GIF get bigger after I edited it?", a: "The editor may have saved every frame in full, or added dither. Both give the file more to store than the original had." },
];

export function Body() {
  return (
    <>
      <p>
        Your GIF is too big for the upload form, and the first online tool you tried made it small and ugly. The usual reason is that it changed everything at once. There are five changes that make a GIF smaller, and they do not cost the same. Make them in the order below, stop as soon as the file is small enough, and you keep the quality you did not need to give away.
      </p>

      <h2>The five changes, cheapest first</h2>
      <table>
        <thead><tr><th>Change</th><th>What you give up</th><th>What it removes</th></tr></thead>
        <tbody>
          <tr><td>1. Trim</td><td>Seconds nobody needed</td><td>Whole frames</td></tr>
          <tr><td>2. Resize or crop</td><td>Some detail</td><td>Pixels in every frame</td></tr>
          <tr><td>3. Drop frames</td><td>Smooth movement</td><td>Every second or third frame</td></tr>
          <tr><td>4. Cut colours</td><td>Soft gradients</td><td>Variety that is hard to pack</td></tr>
          <tr><td>5. Lossy</td><td>Clean flat areas</td><td>Small differences between pixels</td></tr>
        </tbody>
      </table>

      <h2>1. Trim the start and end</h2>
      <p>
        Look at the first and last second. Is anything happening? A GIF of 60 frames that loses 15 idle frames has a quarter fewer pictures to store, and nobody will miss them. Trimming also makes the loop better, because the action starts sooner.
      </p>
      <p>
        One warning: if the idle frames are identical, they may already be cheap, since a frame with no change takes almost no space. Trimming moving frames saves more.
      </p>

      <h2>2. Make the picture smaller</h2>
      <p>
        Size works on both directions at once. A GIF at 800 x 600 has 480,000 pixels in each frame. At 400 x 300 it has 120,000, which is a quarter. Even a modest step from 800 to 640 wide removes 36% of the pixels.
      </p>
      <p>
        Ask how wide the GIF will be shown. If a page displays it 500 pixels wide, a 1000 pixel file is mostly wasted, although a little extra helps on sharp phone screens. If text becomes hard to read, crop the empty edges instead of shrinking further.
      </p>

      <h2>3. Drop frames</h2>
      <p>
        Keeping every second frame halves the count. The delay of each removed frame has to be added to the one before it, or the GIF will play at double speed. The <Link href="/gif-compressor/">GIF compressor</Link> does this for you, so the length stays the same.
      </p>
      <p>
        A GIF at 20 frames per second normally survives this step well. One that starts at 10 becomes 5 and begins to stutter. Stop there and try the next change.
      </p>

      <h2>4. Reduce the colours</h2>
      <p>
        A GIF frame can hold up to 256 colours. Cartoons, logos and app screens often look the same with 64. Photos, skin and skies show bands sooner, so try 128 first and look closely at faces.
      </p>
      <p>
        Dither works against you here. It adds dots to hide the bands, and the dots make the file larger. If you cut colours to save space, turn dither down as well. If the bands look bad without it, go back up one step in colours.
      </p>

      <h2>5. Add lossy compression last</h2>
      <p>
        GIF packs a frame by finding runs of pixels that repeat. Lossy compression helps by replacing a few pixels with a close colour, so that more runs repeat. At a low setting the change is hard to see. At a high one you get grain and streaks, most of all in flat areas next to moving edges.
      </p>
      <p>
        Move the slider up in small steps and watch the most delicate part of the picture, such as a face or thin text. When you first notice damage, go back one step.
      </p>

      <h2>A walkthrough you can copy</h2>
      <ol>
        <li>Open your GIF in the <Link href="/gif-compressor/">GIF compressor</Link>. It runs in your browser, and the original on your device is not changed.</li>
        <li>Note the size in the results, and write down the limit you have to meet.</li>
        <li>Start with <strong>Balanced</strong>. If that is enough, download it and stop.</li>
        <li>If not, open the advanced section and cut idle frames from the start and the end.</li>
        <li>Lower <strong>Size</strong> until the picture is as wide as the place where it will be shown.</li>
        <li>Set <strong>Keep frames</strong> to every second one if the movement still looks right.</li>
        <li>Bring <strong>Colours</strong> down to 128, then 64, with low dither.</li>
        <li>Raise <strong>Lossy</strong> a little, and only now.</li>
        <li>Compare the original and the result side by side before you download.</li>
      </ol>
      <p>
        If you care about the number more than the method, type a <strong>target size</strong> and let the tool search for settings that meet it. If it cannot reach the target, the GIF is too long or too wide for that limit, and you should change one of those first.
      </p>

      <h2>What each step saved in our test</h2>
      <p>
        We compressed the sample in the <Link href="/gif-compressor/">GIF compressor</Link>, a drawn boat at 480 x 270 pixels with 24 frames. The original is 269 KB. Every row starts again from that original.
      </p>
      <table>
        <thead><tr><th scope="col">Change</th><th scope="col">Size</th><th scope="col">Saved</th></tr></thead>
        <tbody>
          <tr><td>256 colours, no dither</td><td>228 KB</td><td>15%</td></tr>
          <tr><td>Balanced (128 colours, no dither)</td><td>203 KB</td><td>25%</td></tr>
          <tr><td>64 colours, no dither</td><td>182 KB</td><td>32%</td></tr>
          <tr><td>32 colours, no dither</td><td>155 KB</td><td>42%</td></tr>
          <tr><td>Balanced, every 2nd frame</td><td>136 KB</td><td>50%</td></tr>
          <tr><td>Balanced, half the width</td><td>68 KB</td><td>75%</td></tr>
          <tr><td>Strong (64 colours, 75% size, some lossy)</td><td>61 KB</td><td>77%</td></tr>
        </tbody>
      </table>
      <p>
        Fewer pixels saved far more than fewer colours. Your file will give other numbers, but the order is a good guide to what to try first.
      </p>

      <h2>Know what kind of GIF you have</h2>
      <ul>
        <li><strong>Screen recording.</strong> Few colours and a still background. Cut colours early, avoid dither, and make sure only changed areas are stored.</li>
        <li><strong>Cartoon or logo.</strong> Flat colour packs very well. Try 32 or 64 colours. Lossy brings little and leaves visible dirt.</li>
        <li><strong>Clip from a film or phone.</strong> Every pixel changes in every frame. Width and length are the only big levers, so MP4 or WebM often suits this kind better.</li>
        <li><strong>GIF with clear areas.</strong> Watch the edges after you resize. A thin halo can appear where soft edges are forced to be fully clear or fully solid.</li>
      </ul>

      <h2>Common mistakes</h2>
      <h3>Compressing a file that was already compressed</h3>
      <p>
        Lossy marks and dither dots from the first round look like real detail to the second round, so it works hard to keep them. Always return to the oldest copy you have. If you still have the video, convert it again with the steps in <Link href="/blog/screen-recording-to-small-gif/">how to turn a screen recording into a small GIF</Link>.
      </p>
      <h3>Changing five sliders together</h3>
      <p>If the result looks bad, you cannot tell which one did it. Change one, look, then change the next.</p>
      <h3>Checking only the first frame</h3>
      <p>Damage often appears in the middle, where movement is fastest. Watch one full loop at normal size.</p>
      <h3>Forgetting the loop setting</h3>
      <p>Some editors drop the instruction that makes a GIF repeat. Play the file to the end once and see that it starts again.</p>

      <h2>When the GIF will not get small enough</h2>
      <p>
        There is a floor. A ten second clip from a film, at a size where you can still see faces, will be large as a GIF whatever you do. Turn it into an MP4 with the <Link href="/gif-to-video/">GIF to video converter</Link> if the site accepts video. If only an image is allowed, use the <Link href="/gif-maker-and-editor/">GIF maker</Link> to build a shorter loop from the few frames that matter. For a still picture, a normal image format is much better, and <a href="https://imgshrink.netlify.app">Image Studio</a> can compress it.
      </p>
      <p>
        Trim, resize, drop frames, cut colours, then lossy. Stop as soon as you meet the limit, because each extra step costs some quality.
      </p>
    </>
  );
}
