import Link from "next/link";
import type { Faq } from "#shared/seo";

export const faqs: Faq[] = [
  { q: "Is blur safe for hiding a password in a screenshot?", a: "No. Cover secrets with a solid box. Blurred or pixelated text can sometimes be worked out, above all when it is short and in a common font." },
  { q: "Should documentation screenshots be PNG or JPG?", a: "Use PNG or lossless WebP for screens with text and flat colour. JPG adds faint marks around letters." },
  { q: "How wide should a screenshot be for a guide?", a: "Capture the panel you are writing about, not the whole desktop. If the text in the picture is as easy to read as the text around it, the width is right." },
  { q: "How many arrows should one screenshot have?", a: "One is best. If you need more than three or four marks, use numbered steps, or split the picture in two." },
];

export function Body() {
  return (
    <>
      <p>
        A good screenshot answers a question before the reader asks it. A poor one makes them search: which button, which page, what was supposed to happen? You do not need design skill to fix that. The steps below take about a minute per picture.
      </p>

      <h2>Decide what the picture has to prove</h2>
      <p>
        Write one sentence before you capture anything. For a guide it might be: the export button is in the top right corner. For a bug report it might be: the total shows 0 although there are two items in the cart. Everything in the picture should help that sentence. Everything else can be cropped, closed or covered.
      </p>
      <p>
        If your sentence needs the word <em>and</em> twice, take two screenshots.
      </p>

      <h2>Get the screen ready</h2>
      <ul>
        <li>Close other tabs, chat windows and notifications. They distract, and they can leak private details.</li>
        <li>Use sample data. A test account called Sample Shop is safer than a real customer record that you then have to hide.</li>
        <li>Set the browser zoom to 100% for bug reports, so the layout is the one that users see. For guides, 110% or 125% can make small labels easier to read.</li>
        <li>Make the window narrower. A page at 1280 pixels wide has far less empty space than the same page stretched over a large monitor.</li>
      </ul>

      <h2>Capture less than you think</h2>
      <p>
        On Windows, press <kbd>Windows</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> and drag over the part you need. On a Mac, press <kbd>Cmd</kbd> + <kbd>Shift</kbd> + <kbd>4</kbd>. A full desktop capture shrinks when it is placed in a page, and the button you wanted to show becomes a few grey pixels.
      </p>
      <p>
        Do not cut so tightly that the place is lost. Keep one landmark in the picture, such as the page title or the side menu, so that readers can find the same spot on their own screen.
      </p>

      <h2>Mark it up, step by step</h2>
      <ol>
        <li>
          Open the <Link href="/image-annotator/">image annotator</Link> and paste the screenshot with <kbd>Ctrl</kbd> + <kbd>V</kbd>. It is handled in your browser and is not uploaded.
        </li>
        <li>
          Cover private details first, while you are thinking about them. Use a solid box for names, email addresses, keys and account numbers.
        </li>
        <li>
          Draw one box around the thing you are talking about, or point one arrow at it. Start the arrow in empty space so that it does not cross other labels.
        </li>
        <li>
          If the order matters, add numbered steps and use the same numbers in your text.
        </li>
        <li>
          Add words only when the arrow is not enough. Two or three words are plenty, for example: total should be 45.
        </li>
        <li>
          Export as PNG so that small text stays crisp, and give the file a name that says what it shows, such as cart-total-zero.png.
        </li>
      </ol>
      <p>
        Pick one colour for marks and keep it in every picture of the same guide. A strong pink or red stands out on most screens. If the screen itself is red, switch to blue.
      </p>

      <h2>Screenshots for bug reports</h2>
      <p>
        A developer reads a screenshot as evidence. It should show the wrong result, where it happened and any message on the screen. Include the address bar when the page matters, but look at the address first, because some links carry a private token.
      </p>
      <p>The picture works best beside four short lines of text:</p>
      <ol>
        <li><strong>What I did:</strong> added two items and opened the cart.</li>
        <li><strong>What I expected:</strong> the total of both items.</li>
        <li><strong>What happened:</strong> the total shows 0.</li>
        <li><strong>Where:</strong> browser and version, device, and the page.</li>
      </ol>
      <p>
        Paste error messages as text as well. Nobody can search or copy from a picture. If the problem is about movement or timing, a still image will not show it. In that case, record a few seconds and follow the guide on <Link href="/blog/screen-recording-to-small-gif/">turning a screen recording into a small GIF</Link>.
      </p>

      <h2>Screenshots for guides and documentation</h2>
      <p>
        Readers look back and forth between your page and their own screen, so consistency matters more than beauty. Use the same window width, the same theme and the same mark colour all the way through.
      </p>
      <p>
        A plain white screenshot on a white page has no visible edge. Give it a thin border or some padding with the <Link href="/screenshot-beautifier/">screenshot beautifier</Link>. For a web page in a public article, a <Link href="/browser-window-frame/">browser window frame</Link> shows at a glance that the picture is a website and lets you write a clean address. Keep this light in technical guides. A large gradient background takes space away from the thing you want people to read.
      </p>
      <p>
        For a long page or a chat, do not send six separate files. Join the captures with the <Link href="/image-stitcher/">image stitcher</Link> and trim the repeated parts.
      </p>

      <h2>Write the alt text</h2>
      <p>
        Some readers cannot see the picture, and sometimes it fails to load. Alt text should carry the same message as the sentence you wrote at the start. Write <em>Cart page with two items and a total of 0</em> instead of just <em>Screenshot</em>. Do not leave a step that exists only in the image: write it in the text too.
      </p>

      <h2>Common mistakes</h2>
      <h3>Hiding secrets with a light blur</h3>
      <p>
        Blur looks hidden to a person, yet the shapes of the letters may still be there. Researchers have shown that pixelated text can sometimes be recovered by comparing it with known text. A solid box leaves nothing to recover. If a real password or key was visible in a picture you have already shared, change it.
      </p>
      <h3>Covering text in an editor that keeps layers</h3>
      <p>
        A black rectangle in a document or a slide may still have the original underneath. Always export a flat picture and share that file, not the project file.
      </p>
      <h3>Saving screens as JPG</h3>
      <p>
        JPG is made for photos. Around small letters it leaves faint dirt that becomes worse each time the file is saved again. Use PNG. If the file is then too heavy for your site, compress it with <a href="https://imgshrink.netlify.app">Image Studio</a> and compare the text before and after.
      </p>
      <h3>Scaling a small capture up</h3>
      <p>
        Stretched text turns soft. Zoom the page or the app before you capture, not the picture afterwards.
      </p>
      <h3>Letting pictures go out of date</h3>
      <p>
        An old screenshot sends readers looking for buttons that have moved. Keep the uncropped originals and a short list of which page uses which file, so that you can replace them when the screen changes.
      </p>

      <h2>A one-minute checklist</h2>
      <ul>
        <li>Can you say in one sentence what the picture shows?</li>
        <li>Is there one clear mark, and one landmark?</li>
        <li>Are names, addresses, keys and tabs safe to share?</li>
        <li>Can you read the smallest useful text at the size it will be shown?</li>
        <li>Does the text around it work without the picture?</li>
      </ul>
      <p>If one of these is not true, fix it before you send the picture. It is quicker than answering the question later.</p>
    </>
  );
}
