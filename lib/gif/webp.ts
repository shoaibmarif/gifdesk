/** Joins still WebP pictures (from canvas.toBlob) into one animated WebP. All pictures must share one size. */

const fourCC = (bytes: Uint8Array, at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
const u32 = (n: number) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
const u24 = (n: number) => u32(n).slice(0, 3);
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

function join(parts: readonly ArrayLike<number>[]) {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

const chunk = (name: string, data: Uint8Array) => join([ascii(name), u32(data.length), data, data.length % 2 ? [0] : []]);

/** The picture data of a still file, without its header, colour profile or metadata. */
function pictureChunks(file: Uint8Array) {
  if (fourCC(file, 0) !== "RIFF" || fourCC(file, 8) !== "WEBP") throw new Error("Not a WebP picture.");
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const parts: Uint8Array[] = [];
  for (let at = 12; at + 8 <= file.length; ) {
    const size = view.getUint32(at + 4, true);
    const end = at + 8 + size + (size % 2);
    if (["ALPH", "VP8 ", "VP8L"].includes(fourCC(file, at))) parts.push(file.subarray(at, end));
    at = end;
  }
  if (!parts.length) throw new Error("Not a WebP picture.");
  return join(parts);
}

export function joinWebp(
  frames: readonly { file: Uint8Array; delayMs: number }[],
  { width, height, plays }: { width: number; height: number; plays: number },
) {
  const size = [...u24(width - 1), ...u24(height - 1)];
  const body = join([
    ascii("WEBP"),
    // 0x10 = may hold see-through pixels, 0x02 = animated.
    chunk("VP8X", new Uint8Array([0x12, 0, 0, 0, ...size])),
    chunk("ANIM", new Uint8Array([0, 0, 0, 0, plays & 255, plays >> 8])),
    // The last flag replaces the old picture instead of blending with it.
    ...frames.map(({ file, delayMs }) => chunk("ANMF", join([[0, 0, 0, 0, 0, 0], size, u24(delayMs), [2], pictureChunks(file)]))),
  ]);
  return join([ascii("RIFF"), u32(body.length), body]);
}
