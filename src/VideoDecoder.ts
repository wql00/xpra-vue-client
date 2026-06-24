import type { Packet } from './types'

export const XpraVideoDecoderLoader = {
  hasNativeDecoder(): boolean {
    return typeof VideoDecoder !== 'undefined'
  },
}

export class XpraVideoDecoder {
  initialized = false
  had_first_key = false
  draining = false

  decoder_queue: any[] = []
  decoded_frames: Packet[] = []
  erroneous_frame: string | null = null

  codec: string | null = null
  vp9_params: string | null = null
  frameWaitTimeout = 1
  frame_threshold = 250
  last_timestamp = 0
  videoDecoder!: VideoDecoder
  readonly width: number = 0
  readonly height: number = 0

  prepareVP9params(csc: string): void {
    if (csc === 'YUV444P' && this.vp9_params !== '.01.10.08') {
      this.vp9_params = '.01.10.08'
      this._close()
    } else if (csc === 'YUV444P10' && this.vp9_params !== '.03.10.10') {
      this.vp9_params = '.03.10.10'
      this._close()
    } else if (this.vp9_params !== '.00.20.08.01.02.02') {
      this.vp9_params = '.00.20.08.01.02.02'
      this._close()
    }
  }

  init(coding: string): void {
    this.draining = false
    this.codec = this.resolveCodec(coding)
    this.videoDecoder = new VideoDecoder({
      output: this._on_decoded_frame.bind(this),
      error: this._on_decoder_error.bind(this),
    })
    this.videoDecoder.configure({
      codec: this.codec,
      hardwareAcceleration: 'no-preference',
      optimizeForLatency: true,
      colorSpace: new VideoColorSpace({ fullRange: true }),
    })
    this.last_timestamp = 0
    this.initialized = true
  }

  resolveCodec(coding: string): string {
    if (coding === 'h264') return 'avc1.42C01E'
    if (coding === 'vp8') return 'vp8'
    if (coding === 'vp9') return `vp09${this.vp9_params}`
    throw new Error(`No codec defined for coding ${coding}`)
  }

  private _on_decoded_frame(videoFrame: VideoFrame): void {
    if (this.decoder_queue.length === 0) {
      videoFrame.close()
      return
    }
    const frameTimestamp = videoFrame.timestamp
    let currentFrame = this.decoder_queue.filter((q) => q.p[10]['frame'] === frameTimestamp)
    if (currentFrame.length === 1) {
      this.decoder_queue = this.decoder_queue.filter((q) => q.p[10]['frame'] !== frameTimestamp)
      currentFrame = currentFrame[0]
    } else {
      videoFrame.close()
      return
    }
    if (frameTimestamp === 0) this.last_timestamp = 0
    if (this.decoder_queue.length > this.frame_threshold || this.last_timestamp > frameTimestamp) {
      videoFrame.close()
      const packet = currentFrame.p
      packet[6] = 'throttle'
      packet[7] = null
      this.decoded_frames.push(packet)
      return
    }
    this.last_timestamp = frameTimestamp
    const packet = currentFrame.p
    if (this.draining) {
      videoFrame.close()
      return
    }
    packet[6] = `frame:${packet[6]}`
    packet[7] = videoFrame
    this.decoded_frames.push(packet)
  }

  private _on_decoder_error(error: any): void {
    this.erroneous_frame = `Error decoding frame: ${error}`
    console.error(this.erroneous_frame)
  }

  queue_frame(packet: Packet): Promise<Packet> {
    return new Promise(async (resolve, reject) => {
      const options = packet[10] || {}
      const data = packet[7] as Uint8Array
      const packetSequence = packet[8] as number
      if (this.codec && this.codec.startsWith('avc1') && !this.had_first_key && !(options['type'] === 'IDR')) {
        reject(new Error(`first h264 frame must be a key frame but packet ${packetSequence} is not: ${JSON.stringify(options)}`))
        return
      }
      if (this.videoDecoder.state === 'closed') {
        reject(new Error('video decoder is closed'))
        return
      }
      if (this.draining) {
        reject(new Error('video decoder is draining'))
        return
      }
      this.had_first_key = true
      this.decoder_queue.push({ p: packet })
      const chunk = new EncodedVideoChunk({
        type: options['type'] === 'IDR' ? 'key' : 'delta',
        data,
        timestamp: options['frame'] as number,
      })
      try {
        this.videoDecoder.decode(chunk)
      } catch (error) {
        reject(new Error('failed to decode chunk: ' + error))
        return
      }
      let frameOut = this.decoded_frames.filter((p) => p[8] === packetSequence)
      while (frameOut.length === 0) {
        await new Promise((r) => setTimeout(r, this.frameWaitTimeout))
        if (this.erroneous_frame != null) break
        frameOut = this.decoded_frames.filter((p) => p[8] === packetSequence)
      }
      if (this.erroneous_frame != null) {
        const msg = this.erroneous_frame
        this.erroneous_frame = null
        reject(new Error(msg))
        return
      }
      this.decoded_frames = this.decoded_frames.filter((p) => p[8] !== packetSequence)
      resolve(frameOut[0])
    })
  }

  _close(): void {
    if (this.initialized) {
      if (this.videoDecoder.state !== 'closed') this.videoDecoder.close()
      this.had_first_key = false
      this.draining = true
      this.decoder_queue = []
    }
    this.initialized = false
  }
}
