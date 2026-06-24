import { decode_rgb } from '../rgb-helpers'
import type { Packet } from '../types'

const on_hold = new Map<number, Map<number, [Packet, Transferable[]][]>>()
let zerocopy = true

function decode_eos(wid: number) {}

function decode_draw_packet(packet: Packet, start: number) {
  const wid = packet[1] as number
  const width = packet[4] as number
  const height = packet[5] as number
  const coding = packet[6] as string
  const packet_sequence = packet[8] as number

  function send_back(raw_buffers: Transferable[]) {
    const wid_hold = on_hold.get(wid)
    if (wid_hold) {
      let seq_holding = 0
      for (const seq of wid_hold.keys()) {
        if (seq > seq_holding && seq < packet_sequence) seq_holding = seq
      }
      if (seq_holding) {
        const held = wid_hold.get(seq_holding)
        if (held) {
          held.push([packet, raw_buffers])
          return
        }
      }
    }
    do_send_back(packet, raw_buffers)
  }

  function do_send_back(p: Packet, raw_buffers: Transferable[]) {
    self.postMessage({ draw: p, start }, raw_buffers)
  }

  function decode_error(message: string) {
    self.postMessage({ error: message, packet, start })
  }

  function hold() {
    let wid_hold = on_hold.get(wid)
    if (!wid_hold) {
      wid_hold = new Map()
      on_hold.set(wid, wid_hold)
    }
    wid_hold.set(packet_sequence, [])
    return wid_hold
  }

  function release() {
    const wid_hold = on_hold.get(wid)
    if (!wid_hold) return
    const held = wid_hold.get(packet_sequence)
    if (!held) return
    for (let index = 0; index < held.length; index++) {
      const held_packet = held[index][0]
      const held_raw_buffers = held[index][1]
      do_send_back(held_packet, held_raw_buffers)
    }
    wid_hold.delete(packet_sequence)
    if (wid_hold.size === 0 && on_hold.has(wid)) on_hold.delete(wid)
  }

  function send_rgb32_back(data: Uint8Array, actual_width: number, actual_height: number, options: ImageBitmapOptions) {
    const img = new ImageData(new Uint8ClampedArray(data.buffer), actual_width, actual_height)
    hold()
    createImageBitmap(img, 0, 0, actual_width, actual_height, options).then(
      function (bitmap) {
        packet[6] = 'bitmap:rgb32'
        packet[7] = bitmap
        send_back([bitmap])
        release()
      },
      function (error) {
        decode_error(`failed to create ${actual_width}x${actual_height} rgb32 bitmap from buffer ${data}: ${error}`)
        release()
      }
    )
  }

  let options: Record<string, any> = {}
  if (packet.length > 10) options = packet[10]
  const bitmap_options: ImageBitmapOptions = { premultiplyAlpha: 'none' }
  const scaled_size = options['scaled_size']
  if (scaled_size) {
    delete options['scaled-size']
    bitmap_options.resizeWidth = width
    bitmap_options.resizeHeight = height
    bitmap_options.resizeQuality = 'medium'
  }

  try {
    if (coding === 'rgb24' || coding === 'rgb32') {
      const data = decode_rgb(packet)
      send_rgb32_back(data, width, height, bitmap_options)
    } else if (coding.startsWith('png') || coding === 'jpeg' || coding === 'webp' || coding === 'avif') {
      const data = packet[7] as Uint8Array
      if (!data.buffer) {
        decode_error(`missing pixel data buffer: ${typeof data}`)
        return
      }
      let buffer: ArrayBuffer | Uint8Array = data
      if (zerocopy) buffer = data.buffer
      const blob = new Blob([buffer], { type: `image/${coding}` })
      hold()
      createImageBitmap(blob, bitmap_options).then(
        function (bitmap) {
          packet[6] = `bitmap:${coding}`
          packet[7] = bitmap
          send_back([bitmap])
          release()
        },
        function (error) {
          console.info(`decode worker failed to create ${coding} image bitmap: ${error}`)
          console.info(`using ${blob} + ${JSON.stringify(bitmap_options)} from data=${data}`)
          console.info(`data from ${(buffer as any).constructor.name} of length ${data.length}`)
          console.info('sending it back for decoding directly in the client')
          send_back([])
          release()
          if (zerocopy) {
            console.warn('turning off zerocopy')
            zerocopy = false
          }
        }
      )
    } else {
      send_back([])
    }
  } catch (error) {
    decode_error(`error processing ${coding} packet ${packet_sequence}: ${error}`)
  }
}

function check_image_decode(
  format: string,
  image_bytes: number[],
  success_callback: (format: string) => void,
  fail_callback: (format: string, message: string) => void
) {
  console.info('checking', format, `with test image: ${image_bytes.length} bytes`)
  try {
    const timer = setTimeout(function () {
      fail_callback(format, `timeout, no ${format} picture decoded`)
    }, 2000)
    const data = new Uint8Array(image_bytes)
    const blob = new Blob([data], { type: `image/${format}` })
    createImageBitmap(blob, { premultiplyAlpha: 'none' }).then(
      function () {
        clearTimeout(timer)
        success_callback(format)
      },
      function (error) {
        clearTimeout(timer)
        fail_callback(format, `${error}`)
      }
    )
  } catch (error) {
    fail_callback(format, `${error}`)
  }
}

self.onmessage = function (e) {
  const data = e.data
  switch (data.cmd) {
    case 'check': {
      const encodings = data.encodings as string[]
      console.info('decode worker checking:', encodings)
      const CHECKS: Record<string, number[]> = {
        png: [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120, 218, 99, 252, 207, 192, 80, 15, 0, 4, 133, 1, 128, 132, 169, 140, 33, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130],
        webp: [82, 73, 70, 70, 58, 0, 0, 0, 87, 69, 66, 80, 86, 80, 56, 32, 46, 0, 0, 0, 178, 2, 0, 157, 1, 42, 2, 0, 2, 0, 46, 105, 52, 154, 77, 34, 34, 34, 34, 34, 0, 104, 75, 40, 0, 5, 206, 150, 90, 0, 0, 254, 247, 159, 127, 253, 15, 63, 198, 192, 255, 242, 240, 96, 0, 0],
      }
      const errors: string[] = []
      const formats: string[] = ['rgb24', 'rgb32']
      const done = (format: string) => {
        delete CHECKS[format]
        if (Object.keys(CHECKS).length === 0) {
          if (errors.length === 0) self.postMessage({ result: true, formats })
          else self.postMessage({ result: false, errors })
        }
      }
      const success = (format: string) => {
        if (encodings.includes(format)) formats.push(format)
        done(format)
      }
      const failure = (format: string, message: string) => {
        if (encodings.includes(format)) {
          errors.push(message)
          console.warn(`Warning: decode worker error on '${format}': ${message}`)
        } else {
          console.info(`decode worker failure on '${format}': ${message}`)
        }
        done(format)
      }
      for (const format in CHECKS) {
        const image_bytes = CHECKS[format]
        check_image_decode(format, image_bytes, success, failure)
      }
      break
    }
    case 'eos':
      decode_eos(data.wid)
      break
    case 'remove':
      decode_eos(data.wid)
      on_hold.delete(data.wid)
      break
    case 'decode':
      decode_draw_packet(data.packet, data.start)
      break
    case 'close':
      on_hold.clear()
      break
    default:
      console.error(`decode worker got unknown message: ${data.cmd}`)
  }
}
