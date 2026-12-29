"use client";

import dynamic from "next/dynamic";
import { ImageLoader } from "../desk/ImageLoader.tsx";

// Next needs the options written inline on every call.
// Each tool runs only in the browser: it draws its sample on first render,
// and its code stays out of the page's first load.
const loading = () => <ImageLoader />;

export const Collage = dynamic(() => import("./Collage.tsx"), { ssr: false, loading });
export const GridSplitter = dynamic(() => import("./GridSplitter.tsx"), { ssr: false, loading });
export const Stitcher = dynamic(() => import("./Stitcher.tsx"), { ssr: false, loading });
export const BeforeAfter = dynamic(() => import("./BeforeAfter.tsx"), { ssr: false, loading });
export const Annotator = dynamic(() => import("./Annotator.tsx"), { ssr: false, loading });
export const VideoToGif = dynamic(() => import("./VideoToGif.tsx"), { ssr: false, loading });
export const GifMaker = dynamic(() => import("./GifMaker.tsx"), { ssr: false, loading });
export const GifCompressor = dynamic(() => import("./GifCompressor.tsx"), { ssr: false, loading });
export const GifToVideo = dynamic(() => import("./GifToVideo.tsx"), { ssr: false, loading });
export const GifFrameSplitter = dynamic(() => import("./GifFrameSplitter.tsx"), { ssr: false, loading });
export const Beautifier = dynamic(() => import("./Beautifier.tsx"), { ssr: false, loading });
export const DeviceMockup = dynamic(() => import("./DeviceMockup.tsx"), { ssr: false, loading });
export const CodeToImage = dynamic(() => import("./CodeToImage.tsx"), { ssr: false, loading });
export const BrowserFrame = dynamic(() => import("./BrowserFrame.tsx"), { ssr: false, loading });
export const SocialMockup = dynamic(() => import("./SocialMockup.tsx"), { ssr: false, loading });
