import Link from "next/link";
import type { Faq } from "#shared/seo";

export const faqs: Faq[] = [
  { q: "What size should a product collage be for Instagram?", a: "Use 1080 x 1350 pixels for a portrait post or 1080 x 1080 for a square one. Portrait takes up more of the screen in the feed." },
  { q: "In which order do I post grid tiles?", a: "Post the bottom right tile first, move left, then go up a row. The newest post always appears at the top left of the profile." },
  { q: "Can I change one tile after posting?", a: "You cannot swap the picture of a published post. Deleting and posting again puts the tile at the top, so check all tiles before you start." },
  { q: "Do I need nine photos for a 3 x 3 grid?", a: "No. A grid splitter cuts one large picture into nine tiles. You can also plan nine separate photos that share a background and colours." },
];

export function Body() {
  return (
    <>
      <p>
        Picture a small clothing seller in Lahore with four new kurtas, one phone and one free afternoon. The shop needs a post for today and a profile that looks tidy to someone who visits it for the first time. Both can come from the same set of photos. This walkthrough uses that example shop to go from the shoot to a collage, and then to a nine-tile grid.
      </p>

      <h2>Shoot the four products as one set</h2>
      <p>
        A collage looks calm when the photos already match. Editing can help afterwards, but it is much easier to get this right in the room.
      </p>
      <ul>
        <li><strong>Background.</strong> Use a plain wall, a sheet or a single table for every product.</li>
        <li><strong>Light.</strong> Stay near the same window and finish within an hour or so, before the light changes.</li>
        <li><strong>Distance.</strong> Mark your standing place on the floor with tape. The products will come out at the same scale.</li>
        <li><strong>Space around the product.</strong> Step back a little. You can crop in later, but you cannot add a sleeve that was cut off.</li>
      </ul>
      <p>
        Take one front view and one close detail of each item, such as the collar or the stitching. That gives eight usable pictures: four for the collage and more for the grid. If a wall or a table is distracting, remove the background with <a href="https://picfixer.netlify.app">Photo Magic</a> and place every product on the same plain colour.
      </p>

      <h2>Choose the canvas before the layout</h2>
      <p>
        The canvas decides how each photo is cropped, so set it first. For Instagram there are three sizes worth knowing, all 1080 pixels wide:
      </p>
      <table>
        <thead><tr><th>Shape</th><th>Pixels</th><th>Good for</th></tr></thead>
        <tbody>
          <tr><td>Portrait 4:5</td><td>1080 x 1350</td><td>Most product posts, tall clothing</td></tr>
          <tr><td>Square 1:1</td><td>1080 x 1080</td><td>Flat items, a post you also use elsewhere</td></tr>
          <tr><td>Tall 3:4</td><td>1080 x 1440</td><td>Posts that match the profile thumbnail</td></tr>
        </tbody>
      </table>
      <p>
        Instagram accepts feed photos from 1.91:1 wide to 3:4 tall, according to its <a href="https://help.instagram.com/1631821640426723/">help page</a>, which we checked on 29 December 2026. Profile thumbnails are shown at about 3:4, so a square or 4:5 post loses a strip at the sides there. Keep the product and any price away from the left and right edges.
      </p>

      <h2>Build the collage</h2>
      <ol>
        <li>Open the <Link href="/">collage maker</Link> and add the four front views.</li>
        <li>Choose <strong>Portrait 1080 x 1350</strong> as the canvas size.</li>
        <li>Pick the 2 x 2 layout. For a set with one hero product, use a layout with one tall cell and three small ones.</li>
        <li>Drag each photo inside its cell until the collars line up across each row. The eye notices this more than the exact crop.</li>
        <li>Set the gap between 12 and 20 pixels and match the outer border to it. Equal spacing makes a collage look planned.</li>
        <li>Use a background colour that already appears in the photos, such as the cream of the wall, rather than bright white.</li>
        <li>Add one short line of text if you need it, for example: New lawn collection. Put prices in the caption, where you can correct them later.</li>
        <li>Export a JPG at 1x. The size is already right for the feed.</li>
      </ol>
      <p>
        Save the project as well. Next month you can open it, swap the four photos and keep the same spacing and colours.
      </p>

      <h2>Plan the nine-tile grid</h2>
      <p>
        A grid is one wide picture spread over nine posts, three across and three down. It makes a strong first impression, but each tile is also a post of its own. A tile that shows only half a sleeve and a wall is a dull post for people who see it in the feed.
      </p>
      <p>
        So design the big picture as nine small ones. Give each tile something complete: a product, a detail, a word or a deliberate block of colour. A simple plan for the four kurtas:
      </p>
      <ul>
        <li><strong>Top row:</strong> kurta one, shop name on plain colour, kurta two.</li>
        <li><strong>Middle row:</strong> fabric detail, the full rail of clothes, stitching detail.</li>
        <li><strong>Bottom row:</strong> kurta three, how to order, kurta four.</li>
      </ul>
      <p>
        You can lay this out in the collage maker with a 3 x 3 layout and no gap, then export at 2x so that the tiles have enough pixels.
      </p>

      <h2>Split it and post in the right order</h2>
      <ol>
        <li>Open the exported picture in the <Link href="/instagram-grid-splitter/">Instagram grid splitter</Link> and choose <strong>Profile grid</strong> with three rows.</li>
        <li>Pick the tile shape. A 3:4 tile matches the profile thumbnail, so nothing is trimmed there.</li>
        <li>Turn on the view that shows what a thumbnail cuts off, and check every face, word and product.</li>
        <li>Move the picture until no cut line runs through a face or a word.</li>
        <li>Download the tiles and post them starting from the <strong>bottom right</strong>. Go left along the bottom row, then the middle row, then the top row. The top left tile goes last.</li>
      </ol>
      <p>
        The order feels backwards because a profile shows the newest post first, at the top left. Everything you post earlier is pushed to the right and down.
      </p>
      <p>
        Post in sets of three. Every single new post moves all tiles by one place and breaks the picture, but three new posts move the rows down whole and the columns still line up. Pinned posts also sit at the top and take places, so unpin them if you want the grid in the first three rows.
      </p>

      <h2>Check it before customers do</h2>
      <p>
        Look at the profile on a phone, not only on a computer. Can you read the shop name in the small thumbnail? Do the horizontal lines carry on from tile to tile? You can also try the caption, picture and shop name together in the <Link href="/social-post-mockup/">social post mockup</Link> before you publish the first tile. Label it as a mockup if you share it with others.
      </p>

      <h2>Common mistakes</h2>
      <h3>Posting from the top left</h3>
      <p>
        This puts the picture upside down by rows and mirrored by columns. If it happens on tile one, delete it and start again. If it happens on tile nine, you have nine posts to redo.
      </p>
      <h3>Letting a gutter cut a face</h3>
      <p>
        Instagram leaves a thin space between tiles. An eye or a letter on that line looks broken. Move the subject into the middle of a tile. If long lines look slightly out of step, a small gap correction drops the slice of picture that would sit behind the space.
      </p>
      <h3>Enlarging a small picture</h3>
      <p>
        Nine 3:4 tiles at full size need a picture 3240 pixels wide and 4320 pixels tall. A 1080 pixel photo split into three columns leaves 360 real pixels for each tile, and it will look blurry. Start from original phone photos, not copies saved from a chat.
      </p>
      <h3>Too many styles at once</h3>
      <p>
        Four fonts, three borders and a sticker on each product compete with the clothes. Pick one font, one border and one accent colour, and repeat them.
      </p>

      <h2>Get more from the same shoot</h2>
      <p>
        The detail pictures can become a carousel. A worn item that you restored, or a room before and after a new display, works well in the <Link href="/before-after-slider/">before and after slider</Link>. If you want a printed sheet for the shop counter, read <Link href="/blog/photo-collage-print-sizes/">photo collage print sizes</Link> first, because a 1080 pixel post is too small for A4 paper.
      </p>
      <p>
        Start with four products and one background. You can shoot them in an afternoon, post the collage the same day and use the single photos for the rest of the week.
      </p>
    </>
  );
}
