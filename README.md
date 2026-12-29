# GifDesk

Free browser tools for collages, GIFs and mockups.

**Live site: [gifdesk.netlify.app](https://gifdesk.netlify.app)**

GifDesk has 15 tools for joining photos, making GIFs and tidying up screenshots. Every tool runs inside the browser. Your photos, videos and GIFs stay on your device, because there is no server to receive them.

- No account
- No watermark
- No daily limit
- Exports are yours to use, including for commercial work

The only limit is your own device. A long GIF or a very large picture can be slow on an old phone.

## Tools

### Collage

| Tool | What it does |
|---|---|
| [Collage Maker](https://gifdesk.netlify.app/) | Combine 2 to 9 photos into one image. 39 layouts, adjustable gaps, A4 print export. |
| [Instagram Grid Splitter](https://gifdesk.netlify.app/instagram-grid-splitter/) | Split one image into 3, 6 or 9 tiles or a carousel, numbered in posting order. |
| [Image Stitcher](https://gifdesk.netlify.app/image-stitcher/) | Join screenshots or photos into one long image and trim the repeated parts. |

### GIF

| Tool | What it does |
|---|---|
| [Video to GIF](https://gifdesk.netlify.app/video-to-gif/) | Convert MP4, WebM or MOV clips to GIF. Trim, crop and see the file size first. |
| [GIF Maker and Editor](https://gifdesk.netlify.app/gif-maker-and-editor/) | Make a GIF from photos, or open one to reorder frames, change speed and add text. |
| [GIF Compressor](https://gifdesk.netlify.app/gif-compressor/) | Reduce colours, size and frames, or aim for a target size in KB or MB. |
| [GIF to Video](https://gifdesk.netlify.app/gif-to-video/) | Convert a GIF to MP4 or WebM with the same timing. |
| [GIF Frame Splitter](https://gifdesk.netlify.app/gif-frame-splitter/) | Save the frames of a GIF as PNG, JPG or WebP in a ZIP, or as one sprite sheet. |

### Screenshots

| Tool | What it does |
|---|---|
| [Screenshot Beautifier](https://gifdesk.netlify.app/screenshot-beautifier/) | Put a screenshot on a gradient or solid background with padding and shadow. |
| [Image Annotator](https://gifdesk.netlify.app/image-annotator/) | Add arrows, boxes, text and numbered steps, and hide private details. |
| [Browser Window Frame](https://gifdesk.netlify.app/browser-window-frame/) | Put a website screenshot in a browser window with your own address and tab title. |
| [Before and After Slider](https://gifdesk.netlify.app/before-after-slider/) | Compare two photos with a slider, then export a labelled image, GIF or embed code. |

### Mockups

| Tool | What it does |
|---|---|
| [Device Mockup](https://gifdesk.netlify.app/device-mockup/) | Put a screenshot in a phone, tablet, laptop or monitor frame. |
| [Code to Image](https://gifdesk.netlify.app/code-to-image/) | Turn code into a highlighted image with themes and line numbers. PNG or SVG. |
| [Social Post Mockup](https://gifdesk.netlify.app/social-post-mockup/) | Preview a photo and caption as a feed card or story, in light or dark. |

The site also has a [blog](https://gifdesk.netlify.app/blog/) with six guides on GIF size, print sizes, screenshots and Instagram grids.

## Sponsors

GifDesk stays free with help from its sponsors:

| Sponsor | About |
|---|---|
| [Tool Enhancer](https://toolenhancer.com/) | Enhance your everyday tools |
| [CalcDigit](https://calcdigit.com/) | Free online calculators |

There are five sponsor places in total. A sponsor gets its name, logo and a short line of text on every tool page for as long as it sponsors the site. There are no popups, and the sponsor list loads no ad scripts or tracking pixels.

To sponsor GifDesk, read the [sponsors page](https://gifdesk.netlify.app/sponsors/) and send your brand name, link and a tagline of up to 60 characters. You deal directly with the maker, not an ad network.

## Made by

**Shoaib Arif**, software engineer and independent tool maker, builds and maintains GifDesk.

- Portfolio: [shoaibarif.vercel.app](https://shoaibarif.vercel.app/)
- GitHub: [@shoaibmarif](https://github.com/shoaibmarif)
- LinkedIn: [shoaibmarif](https://www.linkedin.com/in/shoaibmarif/)
- Contact: [gifdesk.netlify.app/contact](https://gifdesk.netlify.app/contact/)

## Privacy and accessibility

- Files are read and exported in the browser. Nothing is uploaded.
- The tools save nothing between visits.
- The site counts visits with Google Analytics, loaded through Google Tag Manager. Google Signals and ad personalisation are off. See the [privacy policy](https://gifdesk.netlify.app/privacy-policy/) and [cookie policy](https://gifdesk.netlify.app/cookie-policy/).
- Fonts are served from the site itself.
- Controls work with a keyboard and have labels for screen readers. Page and menu animations are off for people who ask their device for reduced motion.

## Tech stack

- [Next.js](https://nextjs.org/) 16 (App Router) and React 19, exported as a static site
- TypeScript
- Plain CSS with design tokens, no CSS framework
- [fflate](https://github.com/101arrowz/fflate) for ZIP files, the only other runtime dependency
- GIF encoding, GIF decoding and MP4 writing are written in this repository, in `lib/`
- Netlify for hosting

## Run it locally

You need Node.js 22.18 or newer.

```bash
git clone https://github.com/shoaibmarif/gifdesk.git
cd gifdesk
npm install
npm run dev
```

Then open [http://localhost:4006](http://localhost:4006).

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server on port 4006 |
| `npm run build` | Export the static site to `out/` and draw the share images |
| `npm start` | Serve the built `out/` folder |
| `npm test` | Run the unit tests for `lib/` and `shared/` |
| `npm run typecheck` | Check the types |
| `npm run lint` | Run ESLint |
| `npm run bundle:check` | After a build, fail if a page loads more than 150 KB of JavaScript (gzip) |
| `node scripts/check-text.mjs` | Check the wording of the site text |

## Project structure

```text
app/            Pages, one folder per tool, plus the layout, theme and sitemap
components/
  desk/         Parts shared by the tools
  site/         Tool search and page loader
  tools/        The interface of each tool
content/        Blog posts and their details
lib/            Image, GIF, video, layout and mockup code, with tests
shared/
  core/         Owner, sponsors and helpers
  seo/          Structured data and metadata
  ui/           Header, footer, menus and page templates
public/         Logo, tool card images and icons
scripts/        Build steps and checks
docs/           Brand and project rules
site.config.ts  Site name, address, menu groups and tool list
netlify.toml    Build settings, security headers and caching
```

Common changes:

- **Sponsors:** edit `shared/core/sponsors.ts`
- **Owner links:** edit `shared/core/owner.ts`
- **Colours and spacing:** edit the tokens at the top of `app/theme.css`

## Deployment

Netlify runs `npm run build` and publishes the `out/` folder. The settings are in `netlify.toml`. The build makes plain static files, so another static host works too, but you need to copy the headers from `netlify.toml` yourself.

## Feedback

Found a bug or have an idea? [Open an issue](https://github.com/shoaibmarif/gifdesk/issues) or use the [contact page](https://gifdesk.netlify.app/contact/).
