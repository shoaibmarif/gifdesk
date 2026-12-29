import assert from "node:assert/strict";
import { test } from "node:test";
import { muxMp4 } from "./mp4.ts";

test("box sizes add up and the index points at the first sample", () => {
  const samples = [
    { data: Uint8Array.of(9, 9, 9), key: true, time: 0 },
    { data: Uint8Array.of(7, 7), key: false, time: 40_000 },
  ];
  const file = muxMp4(samples, { width: 64, height: 48, avcC: Uint8Array.of(1, 66, 0, 30), endTime: 120_000 });
  const view = new DataView(file.buffer);
  const names: string[] = [];
  let at = 0;
  while (at < file.length) {
    names.push(String.fromCharCode(...file.subarray(at + 4, at + 8)));
    at += view.getUint32(at);
  }
  assert.equal(at, file.length);
  assert.deepEqual(names, ["ftyp", "moov", "mdat"]);
  const latin = Buffer.from(file).toString("latin1");
  const offset = view.getUint32(latin.indexOf("stco") + 12);
  assert.deepEqual([...file.subarray(offset, offset + 5)], [9, 9, 9, 7, 7]);
  // 40 ms and 80 ms in 90 kHz ticks
  const stts = latin.indexOf("stts");
  assert.equal(view.getUint32(stts + 16), 3600);
  assert.equal(view.getUint32(stts + 24), 7200);
});
