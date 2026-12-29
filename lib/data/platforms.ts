export interface PlatformSize {
  name: string;
  width: number;
  height: number;
  ratio: string;
  source: string;
  /** ISO date the source was last read. */
  lastChecked: string;
}

const HELP = "https://help.instagram.com/1631821640426723/";
const BUFFER = "https://buffer.com/resources/instagram-image-size/";
const lastChecked = "2026-12-29";

/** Feed post sizes at 1080 px wide. Instagram's help page gives the range: 1.91:1 to 3:4. */
export const INSTAGRAM_POSTS = {
  "4:5": { name: "Portrait post", width: 1080, height: 1350, ratio: "4:5", source: BUFFER, lastChecked },
  "1:1": { name: "Square post", width: 1080, height: 1080, ratio: "1:1", source: BUFFER, lastChecked },
  "3:4": { name: "Tall portrait post", width: 1080, height: 1440, ratio: "3:4", source: HELP, lastChecked },
} as const satisfies Record<string, PlatformSize>;

export type InstagramRatio = keyof typeof INSTAGRAM_POSTS;

/** Shape of the thumbnails on a profile. Instagram publishes no pixel size, so only the ratio is certain. */
export const INSTAGRAM_PROFILE_GRID: PlatformSize = {
  name: "Profile grid thumbnail",
  width: 1080,
  height: 1440,
  ratio: "3:4",
  source: BUFFER,
  lastChecked,
};
