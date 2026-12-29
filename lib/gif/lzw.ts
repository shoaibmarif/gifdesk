/** GIF-flavoured LZW (GIF89a appendix F). `minCodeSize` is 2..8. */
export function lzwEncode(indices: Uint8Array, minCodeSize: number): Uint8Array {
  const clear = 1 << minCodeSize;
  const end = clear + 1;
  let out = new Uint8Array(Math.max(256, indices.length >> 1));
  let len = 0;
  let bits = 0;
  let nBits = 0;
  let width = minCodeSize + 1;
  const HASH = 16384;
  const keys = new Int32Array(HASH).fill(-1);
  const codes = new Uint16Array(HASH);
  let next = end + 1;

  const emit = (code: number) => {
    bits |= code << nBits;
    nBits += width;
    while (nBits >= 8) {
      if (len === out.length) {
        const bigger = new Uint8Array(out.length * 2);
        bigger.set(out);
        out = bigger;
      }
      out[len++] = bits & 255;
      bits >>>= 8;
      nBits -= 8;
    }
  };

  emit(clear);
  if (indices.length) {
    let prefix = indices[0]!;
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i]!;
      const key = (prefix << 8) | k;
      let slot = (Math.imul(key, 0x9e3779b1) >>> 18) & (HASH - 1);
      while (keys[slot] !== -1 && keys[slot] !== key) slot = (slot + 1) & (HASH - 1);
      if (keys[slot] === key) {
        prefix = codes[slot]!;
        continue;
      }
      emit(prefix);
      if (next < 4096) {
        keys[slot] = key;
        codes[slot] = next;
        if (next === 1 << width) width++;
        next++;
      } else {
        emit(clear);
        keys.fill(-1);
        next = end + 1;
        width = minCodeSize + 1;
      }
      prefix = k;
    }
    emit(prefix);
    // The decoder adds an entry after the last code too, which can widen the end code.
    if (next === 1 << width && width < 12) width++;
  }
  emit(end);
  const tail = new Uint8Array(len + (nBits > 0 ? 1 : 0));
  tail.set(out.subarray(0, len));
  if (nBits > 0) tail[len] = bits & 255;
  return tail;
}

/** Returns the pixels it could read; `complete` is false when the data stopped early or was corrupt. */
export function lzwDecode(
  data: Uint8Array,
  minCodeSize: number,
  pixelCount: number,
): { indices: Uint8Array; complete: boolean } {
  const out = new Uint8Array(pixelCount);
  const clear = 1 << minCodeSize;
  const end = clear + 1;
  const prefix = new Uint16Array(4096);
  const suffix = new Uint8Array(4096);
  const stack = new Uint8Array(4097);
  for (let i = 0; i < clear; i++) suffix[i] = i;
  let width = minCodeSize + 1;
  let next = end + 1;
  let old = -1;
  let first = 0;
  let bits = 0;
  let nBits = 0;
  let pos = 0;
  let o = 0;
  while (o < pixelCount) {
    while (nBits < width) {
      if (pos >= data.length) return { indices: out, complete: false };
      bits |= data[pos++]! << nBits;
      nBits += 8;
    }
    let code = bits & ((1 << width) - 1);
    bits >>>= width;
    nBits -= width;
    if (code === clear) {
      width = minCodeSize + 1;
      next = end + 1;
      old = -1;
      continue;
    }
    if (code === end) break;
    if (old === -1) {
      if (code >= clear) return { indices: out, complete: false };
      first = code;
      out[o++] = code;
      old = code;
      continue;
    }
    if (code > next) return { indices: out, complete: false };
    const incoming = code;
    let sp = 0;
    if (code === next) {
      stack[sp++] = first;
      code = old;
    }
    while (code >= clear) {
      stack[sp++] = suffix[code]!;
      code = prefix[code]!;
    }
    first = code;
    stack[sp++] = first;
    while (sp > 0 && o < pixelCount) out[o++] = stack[--sp]!;
    if (next < 4096) {
      prefix[next] = old;
      suffix[next] = first;
      next++;
      if (next === 1 << width && width < 12) width++;
    }
    old = incoming;
  }
  return { indices: out, complete: o === pixelCount };
}
