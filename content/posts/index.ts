import type { ComponentType } from "react";
import type { Faq } from "#shared/seo";
import * as collageGrid from "./product-collage-and-instagram-grid.tsx";
import * as gifVsMp4 from "./gif-vs-mp4-which-to-use.tsx";
import * as printSizes from "./photo-collage-print-sizes.tsx";
import * as reduceGif from "./reduce-gif-file-size-without-ruining-it.tsx";
import * as screenGif from "./screen-recording-to-small-gif.tsx";
import * as screenshots from "./better-screenshots-for-docs-and-bug-reports.tsx";

export const POST_BODIES: Record<string, { Body: ComponentType; faqs: Faq[] }> = {
  "screen-recording-to-small-gif": screenGif,
  "product-collage-and-instagram-grid": collageGrid,
  "reduce-gif-file-size-without-ruining-it": reduceGif,
  "gif-vs-mp4-which-to-use": gifVsMp4,
  "better-screenshots-for-docs-and-bug-reports": screenshots,
  "photo-collage-print-sizes": printSizes,
};
