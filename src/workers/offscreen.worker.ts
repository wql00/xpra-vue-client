import { XpraVideoDecoder, XpraVideoDecoderLoader } from '../VideoDecoder'
import { XpraImageDecoder } from '../ImageDecoder'
import { DEFAULT_BOX_COLORS } from '../constants'
import type { Packet } from '../types'

const window_decoders = new Map<number, WindowDecoder>()
const ACK_DELAY = 0

const image_coding = ['rgb', 'rgb32', 'rgb24', 'jpeg', 'png', 'png/P', 'png/L', 'webp', 'avif']
const video_coding: string[] = []
if (XpraVideoDecoderLoader.hasNativeDecoder()) {
  video_coding.push('h264', 'vp8')
} else {
  console.warn('Offscreen decoding is available for images only')
  console.warn('Please consider using Google Chrome 94+ in a secure (SSL or localhost) context for h264 offscreen decoding support.')
}

const all_encodings = new Set(['void', ...image_coding, ...video_coding])

function send_decode_error(packet: Packet, error: string) {
  packet[7] = null
  self.postMessage({ error, packet })
}

class WindowDecoder {
  wid: number
  canvas: OffscreenCanvas | null
  context: OffscreenCanvasRenderingContext2D | null
  debug: boolean
  image_decoder: XpraImageDecoder
  video_decoder: XpraVideoDecoder
  decode_queue: Packet[]
  decode_queue_draining: boolean
  closed: boolean

  constructor(wid: number, canvas: OffscreenCanvas, debug: boolean) {
    this.wid = wid
    this.canvas = canvas
    this.context = canvas.getContext('2d')!
    this.debug = debug
    this.image_decoder = new XpraImageDecoder()
    this.video_decoder = new XpraVideoDecoder()
    this.decode_queue = []
    this.decode_queue_draining = false
    this.closed = false
  }

  decode_error(packet: Packet, error: string) {
    const coding = packet[6] as string
    const packet_sequence = packet[8] as number
    const message = `failed to decode '${coding}' draw packet sequence ${packet_sequence}: ${error}`
    console.error(message)
    packet[7] = null
    send_decode_error(packet, message)
  }

  queue_draw_packet(packet: Packet) {
    if (this.closed) return
    this.decode_queue.push(packet)
    if (!this.decode_queue_draining) this.process_decode_queue()
  }

  process_decode_queue() {
    this.decode_queue_draining = true
    const packet = this.decode_queue.shift()
    if (!packet) { this.decode_queue_draining = false; return }
    this.process_packet(packet).then(
      () => {
        if (this.decode_queue.length > 0) this.process_decode_queue()
        else this.decode_queue_draining = false
      },
      (error) => {
        send_decode_error(packet, error)
        this.decode_queue_draining = false
      }
    )
  }

  async process_packet(packet: Packet) {
    let coding = packet[6] as string
    const start = performance.now()
    if (coding === 'eos' && this.video_decoder) {
      this.video_decoder._close()
      return
    } else if (coding === 'scroll' || coding === 'void') {
      // Nothing to do
    } else if (image_coding.includes(coding)) {
      await this.image_decoder.convertToBitmap(packet)
    } else if (video_coding.includes(coding)) {
      if (!this.video_decoder.initialized) this.video_decoder.init(coding)
      packet = await this.video_decoder.queue_frame(packet).catch((error) => {
        this.decode_error(packet, error)
        return packet
      })
    } else {
      this.decode_error(packet, `unsupported encoding: '${coding}'`)
    }

    if (packet[6] === 'throttle') {
      await new Promise((r) => setTimeout(r, 500))
    }

    const options = packet[10] || {}
    const decode_time = Math.round(1000 * (performance.now() - start))
    options['decode_time'] = Math.max(0, decode_time)
    const clonepacket = packet.map((x: any, i: number) => i !== 7 ? x : undefined)
    clonepacket[6] = 'offscreen-painted'
    clonepacket[10] = options

    self.postMessage({ draw: clonepacket, start })

    if (packet[6] === 'throttle') return

    const wid = packet[1] as number
    const x = packet[2] as number
    const y = packet[3] as number
    const w = packet[4] as number
    const h = packet[5] as number
    coding = packet[6] as string
    const image = packet[7]
    this.paint_packet(wid, coding, image, x, y, w, h)
  }

  paint_packet(wid: number, coding: string, image: any, x: number, y: number, width: number, height: number) {
    let painted = false
    try {
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          this.do_paint_packet(wid, coding, image, x, y, width, height)
        })
        painted = true
      }
    } catch {
      console.error('requestAnimationFrame error for paint packet')
      painted = false
    } finally {
      if (!painted) this.do_paint_packet(wid, coding, image, x, y, width, height)
    }
  }

  do_paint_packet(wid: number, coding: string, image: any, x: number, y: number, width: number, height: number) {
    if (!this.canvas) return
    const ctx = this.context!
    if (coding.startsWith('bitmap')) {
      ctx.imageSmoothingEnabled = false
      ctx.clearRect(x, y, width, height)
      ctx.drawImage(image, 0, 0, width, height, x, y, width, height)
      this.paint_box(coding, ctx, x, y, width, height)
    } else if (coding === 'scroll') {
      ctx.imageSmoothingEnabled = false
      for (let index = 0, stop = image.length; index < stop; ++index) {
        const scroll_data = image[index]
        const sx = scroll_data[0]
        const sy = scroll_data[1]
        const sw = scroll_data[2]
        const sh = scroll_data[3]
        const xdelta = scroll_data[4]
        const ydelta = scroll_data[5]
        ctx.drawImage(this.canvas, sx, sy, sw, sh, sx + xdelta, sy + ydelta, sw, sh)
        this.paint_box(coding, ctx, sx, sy, sw, sh)
      }
    } else if (coding.startsWith('frame')) {
      ctx.drawImage(image, 0, 0, width, height, x, y, width, height)
      image.close()
      this.paint_box(coding, ctx, x, y, width, height)
    }
  }

  paint_box(coding: string, ctx: OffscreenCanvasRenderingContext2D, px: number, py: number, pw: number, ph: number) {
    if (!this.debug) return
    const source_encoding = coding.split(':')[1] || ''
    const box_color = DEFAULT_BOX_COLORS[source_encoding]
    if (box_color) {
      ctx.strokeStyle = box_color
      ctx.lineWidth = 2
      ctx.strokeRect(px, py, pw, ph)
    }
  }

  update_geometry(w: number, h: number) {
    if (this.canvas) {
      this.canvas.width = w
      this.canvas.height = h
    }
  }

  redraw() {
    console.info('REDRAW requested')
  }

  eos() {
    const packet: Packet = []
    packet[6] = 'eos'
    this.decode_queue.push(packet)
  }

  close() {
    this.eos()
    this.canvas = null
    this.context = null
    this.decode_queue = []
    this.decode_queue_draining = true
    this.closed = true
  }
}

self.onmessage = function (e) {
  const data = e.data
  let wd: WindowDecoder | undefined
  switch (data.cmd) {
    case 'check': {
      const encodings = [...data.encodings] as string[]
      const common = encodings.filter((value) => all_encodings.has(value))
      function ack() {
        self.postMessage({ result: true, formats: common })
      }
      setTimeout(ack, ACK_DELAY)
      break
    }
    case 'eos':
      wd = window_decoders.get(data.wid)
      if (wd) wd.eos()
      break
    case 'remove':
      wd = window_decoders.get(data.wid)
      if (wd) {
        wd.close()
        window_decoders.delete(data.wid)
      }
      break
    case 'decode': {
      const packet = data.packet as Packet
      const wid = packet[1] as number
      wd = window_decoders.get(wid)
      if (wd) {
        wd.queue_draw_packet(packet)
      } else {
        send_decode_error(packet, `no window decoder found for wid ${wid}, only: ${[...window_decoders.keys()].join(',')}`)
      }
      break
    }
    case 'redraw':
      wd = window_decoders.get(data.wid)
      if (wd) wd.redraw()
      break
    case 'canvas':
      console.log('canvas transfer for window', data.wid, ':', data.canvas, data.debug)
      if (data.canvas) {
        window_decoders.set(data.wid, new WindowDecoder(data.wid, data.canvas, data.debug))
      }
      break
    case 'canvas-geo':
      wd = window_decoders.get(data.wid)
      if (wd) wd.update_geometry(data.w, data.h)
      break
    case 'close':
      for (const decoder of window_decoders.values()) decoder.close()
      window_decoders.clear()
      break
    default:
      console.error(`Offscreen decode worker got unknown message: ${data.cmd}`)
  }
}
