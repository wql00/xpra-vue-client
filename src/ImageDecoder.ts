import { decode_rgb } from './rgb-helpers'
import type { Packet } from './types'

export class XpraImageDecoder {
  async convertToBitmap(packet: Packet): Promise<Packet> {
    const width = packet[4] as number
    const height = packet[5] as number
    const coding = packet[6] as string
    if (coding.startsWith('rgb')) {
      const data = decode_rgb(packet)
      const bitmap = await createImageBitmap(
        new ImageData(new Uint8ClampedArray(data.buffer), width, height),
        0, 0, width, height,
      )
      packet[6] = `bitmap:${coding}`
      packet[7] = bitmap
    } else {
      const paintCoding = coding.split('/')[0]
      const options = packet[10] as Record<string, any> || {}
      const bitmapOptions: ImageBitmapOptions = { premultiplyAlpha: 'none' }
      if ('scaled_size' in options) {
        bitmapOptions.resizeWidth = width
        bitmapOptions.resizeHeight = height
        bitmapOptions.resizeQuality = options['scaling-quality'] || 'medium'
      }
      const blob = new Blob([(packet[7] as Uint8Array).buffer], { type: `image/${paintCoding}` })
      const bitmap = await createImageBitmap(blob, bitmapOptions)
      packet[6] = `bitmap:${coding}`
      packet[7] = bitmap
    }
    return packet
  }
}
