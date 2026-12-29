import Link from "next/link";
import type { Faq } from "#shared/seo";

export const faqs: Faq[] = [
  { q: "What pixel size is an A4 collage at 300 DPI?", a: "2480 x 3508 pixels. A4 is 210 x 297 mm, which is about 8.27 x 11.69 inches, and each inch needs 300 pixels." },
  { q: "Is 150 DPI good enough for a photo collage?", a: "Often, yes, when people look at it from a distance, such as a poster on a wall. For a page held in the hand, stay near 300 DPI." },
  { q: "Should I print from PNG or JPG?", a: "For photos, a high quality JPG is smaller and looks the same on paper. Choose PNG when the page has sharp text or flat colour." },
  { q: "Why does my printer cut off the edges?", a: "Most home printers cannot print to the edge of the paper. Keep faces and text away from the border, or print with a margin." },
];

export function Body() {
  return (
    <>
      <p>
        A collage can look sharp on your phone and soft on paper. The reason is nearly always the same: there are too few pixels for the size of the page. This guide gives the exact sizes for A4 and Letter, explains DPI with small sums you can do yourself, and walks through a print from start to finish.
      </p>

      <h2>The short answer</h2>
      <table>
        <thead>
          <tr><th>Paper</th><th>Size</th><th>Pixels at 300 DPI</th><th>Pixels at 150 DPI</th></tr>
        </thead>
        <tbody>
          <tr><td>A4 portrait</td><td>210 x 297 mm</td><td>2480 x 3508</td><td>1240 x 1754</td></tr>
          <tr><td>Letter portrait</td><td>8.5 x 11 in</td><td>2550 x 3300</td><td>1275 x 1650</td></tr>
          <tr><td>A3 portrait</td><td>297 x 420 mm</td><td>3508 x 4961</td><td>1754 x 2480</td></tr>
          <tr><td>Photo print</td><td>4 x 6 in</td><td>1200 x 1800</td><td>600 x 900</td></tr>
          <tr><td>Square print</td><td>8 x 8 in</td><td>2400 x 2400</td><td>1200 x 1200</td></tr>
        </tbody>
      </table>
      <p>
        For a landscape page, swap the two numbers. The formula is <strong>pixels = inches x DPI</strong>.
      </p>

      <h2>What DPI means in practice</h2>
      <p>
        DPI stands for dots per inch. When people talk about photos they mean how many pixels of your picture land on one inch of paper. A 2400 pixel wide picture printed 8 inches wide gives 300 pixels for each inch. Print the same file 16 inches wide and it drops to 150. The file is the same, but each inch of paper gets fewer pixels.
      </p>
      <p>
        That is why the DPI value written inside a file does not make a picture sharper on its own. Changing it from 72 to 300 in a settings box adds no detail. What counts is the number of pixels and the size of the paper.
      </p>
      <p>
        300 DPI is the common target for a page you hold in your hands. A poster that hangs on a wall is seen from further away, so 150 DPI can look fine. Below about 100, square pixels and soft edges start to show in fine detail such as hair and text.
      </p>

      <h2>Check your photos before you start</h2>
      <p>
        A large canvas does not rescue a small photo. Each photo only has to fill its own cell, so work out the cell size first. On an A4 page with a 2 x 2 layout, each cell is close to 1240 x 1754 pixels. On a 3 x 3 layout, each cell is close to 827 x 1169.
      </p>
      <ul>
        <li>A photo straight from a modern phone is normally several thousand pixels wide, so it fills either cell with room to crop.</li>
        <li>A picture saved from a chat app may have been shrunk on the way. Ask the sender for the original file.</li>
        <li>A screenshot from a phone is often around 1080 pixels wide. It suits a small cell and will look soft across a full page.</li>
      </ul>
      <p>
        This gives you a useful trick. If one photo is small, put it in a small cell and give the biggest cell to the biggest file. A layout with one large and several small cells is kinder to mixed photos than an even grid.
      </p>

      <h2>Make an A4 collage, step by step</h2>
      <ol>
        <li>
          Open the <Link href="/">collage maker</Link> and add your photos. They stay on your device, so family pictures are not sent anywhere.
        </li>
        <li>
          Set <strong>Canvas size</strong> to <strong>A4 print 2480 x 3508</strong> before you arrange anything. For Letter paper choose <strong>Letter print 2550 x 3300</strong>. Changing the shape later will crop your photos differently.
        </li>
        <li>
          Pick a layout that has as many cells as you have photos. Give the photo with the most detail the largest cell.
        </li>
        <li>
          Drag inside each cell to place faces. Leave a little space around heads, because a tight crop looks tighter once there is a border around it.
        </li>
        <li>
          Set the gap. A 24 pixel gap is about 2 mm on paper at 300 DPI, because 300 pixels make 25.4 mm. For a 5 mm gap you need about 59 pixels.
        </li>
        <li>
          Add an outer border if your printer cannot print to the edge. Many home printers leave a few millimetres blank on every side.
        </li>
        <li>
          Export at 1x. The A4 canvas is already 300 DPI for A4 paper. Use 2x only if you plan to print the same collage on larger paper and your photos have the pixels for it.
        </li>
      </ol>

      <h2>JPG, PNG or WebP?</h2>
      <p>
        For photos, choose JPG and a high quality setting. The file is much smaller than PNG, and print shops accept it everywhere. PNG keeps every pixel exact, which helps when a page has small text, line art or flat blocks of colour. WebP is a good web format, but many print counters and older photo kiosks do not open it, so avoid it for paper.
      </p>
      <p>
        If a print shop has an upload limit and your JPG is too large, reduce the quality a little before you reduce the pixels. A separate tool such as <a href="https://imgshrink.netlify.app">Image Studio</a> can show the size and the result while you compress.
      </p>

      <h2>Print settings that matter</h2>
      <ul>
        <li><strong>Paper size.</strong> The dialog must say A4 if your collage is A4. A4 and Letter are close enough that the wrong one slips through, and you get an odd white strip or a trimmed edge.</li>
        <li><strong>Scale.</strong> Choose actual size or 100% if you left your own border. Choose fit to page if the collage runs to the edge and your printer cannot.</li>
        <li><strong>Quality.</strong> Draft mode saves ink and shows bands in skies and skin. Use the photo or high setting with photo paper.</li>
        <li><strong>Browser headers.</strong> If you print from a browser, turn off headers and footers, or the page address may appear at the top.</li>
      </ul>
      <p>
        Print one test page on plain paper first. The colours will be duller, but you will see cut faces, uneven borders and wrong paper size at almost no cost.
      </p>

      <h2>Common mistakes</h2>
      <h3>Starting from a social media size</h3>
      <p>
        A square post of 1080 x 1080 pixels printed 8 inches wide gives only 135 DPI. If you want both a post and a print, make the print version first, then change the canvas and export a second file for the screen.
      </p>
      <h3>Enlarging a finished collage</h3>
      <p>
        Stretching a small collage in another program adds pixels but no detail. Go back to the project, pick a larger canvas and export again, so that every photo is drawn from its original file. Save the project before you close the tab for this reason.
      </p>
      <h3>Text too close to the edge</h3>
      <p>
        A shop may trim a millimetre or two from each side. Keep names, dates and faces at least 5 mm inside the page, which is about 59 pixels at 300 DPI.
      </p>
      <h3>Expecting screen colours on paper</h3>
      <p>
        A screen gives out light and paper reflects it, so prints look darker. If a photo is already dim, brighten it before you place it.
      </p>

      <h2>One collage, more than one use</h2>
      <p>
        If you print a set of cards or a flyer, you may also want it on social media. The post about <Link href="/blog/product-collage-and-instagram-grid/">making a product collage and an Instagram grid</Link> covers screen sizes and posting order. To cut one large picture into profile tiles, use the <Link href="/instagram-grid-splitter/">Instagram grid splitter</Link>. To place whole pictures one under another with no cropping, the <Link href="/image-stitcher/">image stitcher</Link> is simpler than a collage.
      </p>
      <p>
        Before you print, check three things: the canvas matches the paper, each photo has enough pixels for its cell, and nothing important sits at the edge.
      </p>
    </>
  );
}
