import type { Packet } from './types';
import { lz4 } from './lib/lz4';

export function decode_rgb(packet: Packet): Uint8Array {
  const width = packet[4] as number;
  const height = packet[5] as number;
  const coding = packet[6] as string;
  const rowstride = packet[9] as number;
  let data = packet[7] as Uint8Array;
  const options = (packet[10] as Record<string, any>) || {};
  if (options['zlib'] > 0) {
    throw new Error('zlib compression is not supported');
  }
  if (options['lz4'] > 0) {
    data = lz4.decode(data);
    delete options['lz4'];
  }
  if (coding === 'rgb24') {
    packet[9] = width * 4;
    packet[6] = 'rgb32';
    return rgb24_to_rgb32(data, width, height, rowstride);
  }
  if (rowstride === width * 4) {
    return new Uint8Array(data);
  }
  const uint = new Uint8Array(width * height * 4);
  let psrc = 0;
  let pdst = 0;
  for (let row = 0; row < height; row++) {
    psrc = row * rowstride;
    pdst = row * width * 4;
    for (let col = 0; col < width * 4; col++) {
      uint[pdst++] = data[psrc++];
    }
  }
  return uint;
}

export function rgb24_to_rgb32(
  data: Uint8Array,
  width: number,
  height: number,
  rowstride: number,
): Uint8Array {
  const uint = new Uint8Array(width * height * 4);
  let srcIdx = 0;
  let dstIdx = 0;
  if (rowstride === width * 3) {
    const srcLen = data.length;
    while (srcIdx < srcLen) {
      uint[dstIdx++] = data[srcIdx++];
      uint[dstIdx++] = data[srcIdx++];
      uint[dstIdx++] = data[srcIdx++];
      uint[dstIdx++] = 255;
    }
  } else {
    for (let row = 0; row < height; row++) {
      srcIdx = row * rowstride;
      for (let col = 0; col < width; col++) {
        uint[dstIdx++] = data[srcIdx++];
        uint[dstIdx++] = data[srcIdx++];
        uint[dstIdx++] = data[srcIdx++];
        uint[dstIdx++] = 255;
      }
    }
  }
  return uint;
}
