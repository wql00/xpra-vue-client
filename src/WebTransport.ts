import type { Packet } from './types'

const CONNECT_TIMEOUT = 15_000

function wt_lz4_decode(data: Uint8Array): Uint8Array {
  return (window as any).lz4.decode(data)
}

function wt_brotli_decode(data: Uint8Array): Uint8Array {
  return new Uint8Array((window as any).BrotliDecode(data))
}

function wt_rdecode(buf: Uint8Array): any {
  return (window as any).rdecode(buf)
}

function wt_rencode(obj: any): Uint8Array {
  return (window as any).rencode(obj)
}

export class XpraWebTransportProtocol {
  verify_connected_timer = 0
  packet_handler: ((packet: Packet) => void) | null = null
  webtransport: WebTransport | null = null
  stream: WebTransportBidirectionalStream | null = null
  writer: WritableStreamDefaultWriter<Uint8Array> | null = null
  raw_packets: (Uint8Array | null)[] = []
  rQ: Uint8Array[] = []
  sQ: Packet[] = []
  header: number[] = []
  process_interval = 0

  cancel_connected_timer(): void {
    if (this.verify_connected_timer) {
      clearTimeout(this.verify_connected_timer)
      this.verify_connected_timer = 0
    }
  }

  async open(uri: string): Promise<void> {
    this.raw_packets = []
    this.rQ = []
    this.sQ = []
    this.header = []
    this.webtransport = null
    this.stream = null

    const handle = (packet: Packet) => {
      if (this.packet_handler) this.packet_handler(packet)
    }

    this.verify_connected_timer = window.setTimeout(
      () => handle(['error', 'connection timed out', 0]),
      CONNECT_TIMEOUT
    )

    try {
      console.log('opening WebTransport connection to ' + uri)
      this.webtransport = new WebTransport(uri)
    } catch (error) {
      handle(['error', `${error}`, 0])
      return
    }

    try {
      console.log('waiting for connection')
      await this.webtransport.ready
      this.cancel_connected_timer()
    } catch (e: any) {
      console.error('connection failed: ' + e)
      handle(['error', e.toString()])
      this.cancel_connected_timer()
      return
    }

    this.webtransport.closed
      .then(() => {
        handle(['close', 'transport closed'])
      })
      .catch((e: any) => {
        console.error('error closing WebTransport: ' + e)
        handle(['close', 'error', e.toString()])
      })

    console.log('creating stream')
    this.stream = await this.webtransport.createBidirectionalStream()
    console.log('starting read loop with stream=' + this.stream)
    this.read_loop()
      .then(() => {
        console.log('read loop ended, closing')
        handle(['close', 'read loop ended'])
      })
      .catch((e: any) => {
        console.error('error in read loop: ' + e)
        handle(['close', 'read loop error', e.toString()])
      })
    this.writer = this.stream.writable.getWriter()
    handle(['open'])
    console.log('async open end')
  }

  async read_loop(): Promise<void> {
    const reader = this.stream!.readable.getReader()
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      this.rQ.push(value)
      setTimeout(() => this.process_receive_queue(), this.process_interval)
    }
  }

  protocol_error(message: string): void {
    if (this.packet_handler) this.packet_handler(['error', message])
    console.error('protocol error: ' + message)
    this.close()
  }

  close(): void {
    this.cancel_connected_timer()
    const wt = this.webtransport
    if (wt) {
      wt.closed
        .then(() => {
          console.log('closed WebTransport connection')
          if (this.packet_handler) this.packet_handler(['close', 'WebTransport closed'])
        })
        .catch((e: any) => {
          console.log('error closing WebTransport connection: ' + e)
          if (this.packet_handler) this.packet_handler(['close', 'error closing WebTransport connection', e.toString()])
        })
    }
    this.webtransport = null
  }

  process_receive_queue(): void {
    while (this.webtransport && this.do_process_receive_queue());
  }

  do_process_receive_queue(): boolean | void {
    if (this.header.length < 8 && this.rQ.length > 0) {
      while (this.header.length < 8 && this.rQ.length > 0) {
        const slice = this.rQ[0]
        const needed = 8 - this.header.length
        const n = Math.min(needed, slice.length)
        this.header.push(...Array.from(slice.subarray(0, n)))
        if (slice.length > needed) {
          this.rQ[0] = slice.subarray(n)
        } else {
          this.rQ.shift()
        }
      }

      if (this.header[0] !== 80) {
        let message = `invalid packet header format: ${this.header[0]}`
        if (this.header.length > 1) {
          let hex = ''
          for (const p of this.header) {
            const v = p.toString(16)
            hex += v.length < 2 ? `0${v}` : v
          }
          message += `: 0x${hex}`
        }
        this.protocol_error(message)
        return false
      }
    }

    if (this.header.length < 8) {
      return false
    }

    let proto_flags = this.header[1]
    const proto_crypto = proto_flags & 0x2
    if (proto_crypto) {
      throw new Error('crypto packets not supported')
    }

    if (proto_flags & 0x8) {
      proto_flags = proto_flags & ~0x8
    }

    if (proto_flags > 1 && proto_flags !== 0x10) {
      this.protocol_error(`we can't handle this protocol flag yet: ${proto_flags}`)
      return
    }

    const level = this.header[2]
    if (level & 0x20) {
      this.protocol_error('lzo compression is not supported')
      return false
    }
    const index = this.header[3]
    if (index >= 20) {
      this.protocol_error(`invalid packet index: ${index}`)
      return false
    }
    const packet_size = [4, 5, 6, 7].reduce(
      (accumulator, value) => accumulator * 0x1_00 + this.header[value],
      0
    )

    let rsize = this.rQ.reduce(
      (accumulator, value) => accumulator + value.length,
      0
    )
    if (rsize < packet_size) {
      return false
    }

    this.header = []

    let packet_data: Uint8Array
    if (this.rQ[0].length === packet_size) {
      packet_data = this.rQ.shift()!
    } else {
      packet_data = new Uint8Array(packet_size)
      rsize = 0
      while (rsize < packet_size) {
        const slice = this.rQ[0]
        const needed = packet_size - rsize
        if (slice.length > needed) {
          packet_data.set(slice.subarray(0, needed), rsize)
          rsize += needed
          this.rQ[0] = slice.subarray(needed)
        } else {
          packet_data.set(slice, rsize)
          rsize += slice.length
          this.rQ.shift()
        }
      }
    }

    if (level !== 0) {
      let inflated: Uint8Array
      if (level & 0x10) {
        inflated = wt_lz4_decode(packet_data)
      } else if (level & 0x40) {
        inflated = wt_brotli_decode(packet_data)
      } else {
        throw new Error('zlib is no longer supported')
      }
      packet_data = inflated
    }

    if (index > 0) {
      this.raw_packets[index] = packet_data
      if (this.raw_packets.length >= 4) {
        this.protocol_error(`too many raw packets: ${this.raw_packets.length}`)
        return false
      }
    } else {
      let packet: any = null
      try {
        if (proto_flags === 0x10) {
          packet = wt_rdecode(packet_data)
        } else if (proto_flags === 0x1) {
          throw new Error(`rencode legacy mode is not supported, protocol flag: ${proto_flags}`)
        } else {
          throw new Error(`invalid packet encoder flags ${proto_flags}`)
        }
        for (const pi in this.raw_packets) {
          if (this.raw_packets.hasOwnProperty?.(pi) || Object.prototype.hasOwnProperty.call(this.raw_packets, pi)) {
            packet[pi] = this.raw_packets[pi]
          }
        }
        this.raw_packets = []
      } catch (error) {
        console.error('error decoding packet', error)
        console.error(`packet=${packet_data}`)
        console.error(`protocol flags=${proto_flags}`)
        this.raw_packets = []
        return this.rQ.length > 0
      }
      try {
        if (this.packet_handler) this.packet_handler(packet)
      } catch (error) {
        console.error(`error processing packet ${packet[0]}: ${error}`)
        console.error(` packet data: ${packet_data}`)
      }
    }
    return this.rQ.length > 0
  }

  process_send_queue(): void {
    while (this.sQ.length > 0 && this.webtransport) {
      const packet = this.sQ.shift()
      if (!packet) return
      let proto_flags = 0x10
      let bdata: Uint8Array | null = null
      try {
        bdata = wt_rencode(packet)
      } catch (error) {
        console.error('Error: failed to encode packet:', packet)
        console.error(error)
        continue
      }
      const payload_size = bdata.length
      const packet_data = new Uint8Array(payload_size + 8)
      const level = 0
      packet_data[0] = 0x50
      packet_data[1] = proto_flags
      packet_data[2] = level
      packet_data[3] = 0
      for (let idx = 0; idx < 4; idx++) {
        packet_data[7 - idx] = (payload_size >> (8 * idx)) & 0xff
      }
      packet_data.set(bdata, 8)
      if (this.stream && this.writer) {
        this.writer.write(new Uint8Array(packet_data).buffer as any)
      }
    }
  }

  send(packet: Packet): void {
    this.sQ[this.sQ.length] = packet
    setTimeout(() => this.process_send_queue(), this.process_interval)
  }

  set_packet_handler(callback: (packet: Packet) => void): void {
    this.packet_handler = callback
  }

  set_cipher_in(_caps: any, _key: any): void {
    throw new Error('not supported with WebTransport')
  }

  set_cipher_out(_caps: any, _key: any): void {
    throw new Error('not supported with WebTransport')
  }
}
