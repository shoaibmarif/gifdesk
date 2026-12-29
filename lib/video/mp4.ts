/** Smallest MP4 writer that plays everywhere: one H.264 track, index before the data. */

export interface VideoSample {
  data: Uint8Array;
  key: boolean;
  /** Start time in microseconds. */
  time: number;
}

const TIMESCALE = 90_000;
const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);

function u16(value: number) {
  return [(value >>> 8) & 255, value & 255];
}
function u32(value: number) {
  return [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
}
function text(value: string) {
  return [...value].map((c) => c.charCodeAt(0));
}
function join(parts: ArrayLike<number>[]) {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
function box(type: string, ...parts: ArrayLike<number>[]) {
  const body = join(parts);
  return join([u32(body.length + 8), text(type), body]);
}

/**
 * shortcut: samples must be in display order (no B-frames), add a ctts box if an encoder ever reorders them.
 * @param endTime end of the last sample in microseconds
 */
export function muxMp4(
  samples: VideoSample[],
  options: { width: number; height: number; avcC: Uint8Array; endTime: number },
): Uint8Array<ArrayBuffer> {
  if (!samples.length) throw new Error("There are no frames to save.");
  const { width, height, avcC } = options;
  const ticks = [...samples.map((s) => s.time), options.endTime].map((us) => Math.round((us * TIMESCALE) / 1e6));
  const durations = samples.map((_, i) => Math.max(1, ticks[i + 1]! - ticks[i]!));
  const total = durations.reduce((a, b) => a + b, 0);

  const runs: [count: number, duration: number][] = [];
  for (const duration of durations) {
    const last = runs.at(-1);
    if (last?.[1] === duration) last[0]++;
    else runs.push([1, duration]);
  }
  const keys = samples.flatMap((sample, i) => (sample.key ? [i + 1] : []));

  const entry = box(
    "avc1",
    [0, 0, 0, 0, 0, 0, 0, 1],
    new Uint8Array(16),
    u16(width),
    u16(height),
    u32(0x480000),
    u32(0x480000),
    u32(0),
    u16(1),
    new Uint8Array(32),
    u16(24),
    [255, 255],
    box("avcC", avcC),
  );
  const ftyp = box("ftyp", text("isom"), u32(512), text("isomiso2avc1mp41"));
  const moov = (offset: number) =>
    box(
      "moov",
      box("mvhd", u32(0), u32(0), u32(0), u32(TIMESCALE), u32(total), u32(0x10000), u16(0x100), new Uint8Array(10), MATRIX, new Uint8Array(24), u32(2)),
      box(
        "trak",
        box("tkhd", u32(3), u32(0), u32(0), u32(1), u32(0), u32(total), new Uint8Array(16), MATRIX, u32(width * 65536), u32(height * 65536)),
        box(
          "mdia",
          box("mdhd", u32(0), u32(0), u32(0), u32(TIMESCALE), u32(total), u16(0x55c4), u16(0)),
          box("hdlr", u32(0), u32(0), text("vide"), new Uint8Array(12), text("VideoHandler\0")),
          box(
            "minf",
            box("vmhd", u32(1), new Uint8Array(8)),
            box("dinf", box("dref", u32(0), u32(1), box("url ", u32(1)))),
            box(
              "stbl",
              box("stsd", u32(0), u32(1), entry),
              box("stts", u32(0), u32(runs.length), runs.flatMap(([count, duration]) => [...u32(count), ...u32(duration)])),
              box("stss", u32(0), u32(keys.length), keys.flatMap(u32)),
              box("stsc", u32(0), u32(1), u32(1), u32(samples.length), u32(1)),
              box("stsz", u32(0), u32(0), u32(samples.length), samples.flatMap((s) => u32(s.data.length))),
              box("stco", u32(0), u32(1), u32(offset)),
            ),
          ),
        ),
      ),
    );
  const dataStart = ftyp.length + moov(0).length + 8;
  return join([ftyp, moov(dataStart), box("mdat", ...samples.map((s) => s.data))]);
}
