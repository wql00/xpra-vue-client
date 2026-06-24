import type { Packet, ProtocolCallbacks } from './types';
import { u8, getSecureRandomBytes } from './utils';
import { lz4 } from './lib/lz4';
import { rencode, rdecode } from './lib/rencode';

const CONNECT_TIMEOUT = 15_000;

export class XpraProtocol {
  verify_connected_timer = 0;
  is_worker = false;
  packet_handler: ProtocolCallbacks['onPacket'] | null = null;
  websocket: WebSocket | null = null;
  raw_packets: (Uint8Array | null)[] = [];
  cipher_in_block_size: number | null = null;
  cipher_in_params: Record<string, any> | null = null;
  cipher_in_key: CryptoKey | null = null;
  cipher_out_params: Record<string, any> | null = null;
  cipher_out_key: CryptoKey | null = null;
  rQ: Uint8Array[] = [];
  sQ: Packet[] = [];
  mQ: Packet[] = [];
  header: number[] = [];
  process_interval = 0;

  close_event_str(event: CloseEvent | any): string {
    const code_mappings: Record<number, string> = {
      1000: 'Normal Closure',
      1001: 'Going Away',
      1002: 'Protocol Error',
      1003: 'Unsupported Data',
      1004: '(For future)',
      1005: 'No Status Received',
      1006: 'Abnormal Closure',
      1007: 'Invalid frame payload data',
      1008: 'Policy Violation',
      1009: 'Message too big',
      1010: 'Missing Extension',
      1011: 'Internal Error',
      1012: 'Service Restart',
      1013: 'Try Again Later',
      1014: 'Bad Gateway',
      1015: 'TLS Handshake',
    };
    let message = '';
    if (event.code !== undefined) {
      try {
        message +=
          code_mappings[event.code] !== undefined
            ? `'${code_mappings[event.code]}' (${event.code})`
            : `${event.code}`;
        if (event.reason) message += `: '${event.reason}'`;
      } catch (error) {
        this.error('cannot parse websocket event:', error);
        message = 'unknown reason';
      }
    } else {
      message = 'unknown reason (no websocket error code)';
    }
    return message;
  }

  open(uri: string): void {
    this.raw_packets = [];
    this.rQ = [];
    this.sQ = [];
    this.mQ = [];
    this.header = [];
    this.websocket = null;

    const handle = (packet: Packet) => {
      if (this.packet_handler) this.packet_handler(packet);
    };

    this.verify_connected_timer = setTimeout(
      () => handle(['error', 'connection timed out', 0]),
      CONNECT_TIMEOUT,
    );

    try {
      this.websocket = new WebSocket(uri, 'binary');
    } catch (error) {
      handle([`error`, `${error}`, 0]);
      return;
    }

    this.websocket.binaryType = 'arraybuffer';
    this.websocket.addEventListener('open', () => {
      if (this.verify_connected_timer) {
        clearTimeout(this.verify_connected_timer);
        this.verify_connected_timer = 0;
      }
      handle(['open']);
    });
    this.websocket.addEventListener('close', (event) =>
      handle(['close', this.close_event_str(event)]),
    );
    this.websocket.onerror = (event: Event) =>
      handle(['error', this.close_event_str(event), (event as any).code || 0]);
    this.websocket.onmessage = (e: MessageEvent) => {
      this.rQ.push(new Uint8Array(e.data));
      setTimeout(() => this.process_receive_queue(), this.process_interval);
    };
  }

  close(): void {
    if (this.websocket) {
      (this.websocket as any).onopen = null;
      (this.websocket as any).onclose = null;
      (this.websocket as any).onerror = null;
      (this.websocket as any).onmessage = null;
      this.websocket.close();
      this.websocket = null;
    }
  }

  protocol_error(message: string): void {
    this.error('protocol error:', message);
    if (this.websocket) {
      (this.websocket as any).onopen = null;
      (this.websocket as any).onclose = null;
      (this.websocket as any).onerror = null;
      (this.websocket as any).onmessage = null;
    }
    this.header = [];
    this.rQ = [];
    if (this.packet_handler) this.packet_handler(['close', message]);
  }

  process_receive_queue(): void {
    while (this.websocket && this.rQ.length > 0 && this.do_process_receive_queue());
  }

  error(...args: any[]): void {
    console.error(...args);
  }
  log(...args: any[]): void {
    console.log(...args);
  }

  do_process_receive_queue(): boolean {
    if (this.header.length < 8 && this.rQ.length > 0) {
      while (this.header.length < 8 && this.rQ.length > 0) {
        const slice = this.rQ[0];
        const needed = 8 - this.header.length;
        const n = Math.min(needed, slice.length);
        for (let i = 0; i < n; i++) this.header.push(slice[i]);
        if (slice.length > needed) {
          this.rQ[0] = slice.subarray(n);
        } else {
          this.rQ.shift();
        }
      }

      if (this.header[0] !== 80) {
        let message = `invalid packet header format: ${this.header[0]}`;
        if (this.header.length > 1) {
          let hex = '';
          for (const p of this.header) {
            const v = p.toString(16);
            hex += v.length < 2 ? `0${v}` : v;
          }
          message += `: 0x${hex}`;
        }
        this.protocol_error(message);
        return false;
      }
    }

    if (this.header.length < 8) return true;

    let proto_flags = this.header[1] & ~0x8;
    const encrypted = !!(proto_flags & 0x2);
    if (encrypted) proto_flags &= ~0x2;
    if (proto_flags > 1 && proto_flags !== 0x10) {
      this.protocol_error(`we can't handle this protocol flag yet: ${proto_flags}`);
      return false;
    }

    let packet_size = [4, 5, 6, 7].reduce((acc, v) => acc * 0x100 + this.header[v], 0);

    let padding = 0;
    if (encrypted && this.cipher_in_block_size && this.cipher_in_block_size > 0) {
      padding = this.cipher_in_block_size - (packet_size % this.cipher_in_block_size);
      packet_size += padding;
    }

    let rsize = this.rQ.reduce((acc, v) => acc + v.length, 0);
    if (rsize < packet_size) return false;

    const header = this.header;
    this.header = [];

    let packet_data: Uint8Array;
    if (this.rQ[0].length === packet_size) {
      packet_data = this.rQ.shift()!;
    } else {
      packet_data = new Uint8Array(packet_size);
      rsize = 0;
      while (rsize < packet_size) {
        const slice = this.rQ[0];
        const needed = packet_size - rsize;
        if (slice.length > needed) {
          packet_data.set(slice.subarray(0, needed), rsize);
          rsize += needed;
          this.rQ[0] = slice.subarray(needed);
        } else {
          packet_data.set(slice, rsize);
          rsize += slice.length;
          this.rQ.shift();
        }
      }
    }

    if (encrypted) {
      if (!this.cipher_in_key) {
        this.protocol_error('encrypted packet received, but no decryption is configured');
        return false;
      }
      const iv = packet_data.slice(0, 16);
      const encrypted_data = packet_data.subarray(16);
      this.cipher_in_params!['iv'] = iv;
      crypto.subtle
        .decrypt(this.cipher_in_params!, this.cipher_in_key, encrypted_data)
        .then((decrypted) => {
          const expected_length = packet_size - padding - iv.length;
          if (!decrypted || decrypted.byteLength < expected_length) {
            this.protocol_error(
              `expected ${expected_length} bytes, but got ${decrypted.byteLength}`,
            );
            return false;
          }
          let dec_data: Uint8Array;
          if (decrypted.byteLength === packet_size - padding) {
            dec_data = new Uint8Array(decrypted);
          } else {
            dec_data = new Uint8Array(decrypted.slice(0, packet_size - padding));
          }
          this.process_packet_data(header, dec_data);
        })
        .catch((err) => this.protocol_error('failed to decrypt data: ' + err));
      return true;
    }

    this.process_packet_data(header, packet_data);
    return true;
  }

  process_packet_data(header: number[], packet_data: Uint8Array): void {
    const level = header[2];
    const index = header[3];

    if (level !== 0) {
      let inflated: Uint8Array;
      if (level & 0x10) {
        inflated = lz4.decode(packet_data);
      } else if (level & 0x40) {
        inflated = new Uint8Array((self as any).BrotliDecode(packet_data));
      } else {
        throw new Error(`unsupported compressor specified: ${level}`);
      }
      packet_data = inflated;
    }

    if (index > 0) {
      if (index >= 20) {
        this.protocol_error(`invalid packet index: ${index}`);
        return;
      }
      this.raw_packets[index] = packet_data;
      if (this.raw_packets.length >= 20) {
        this.protocol_error(`too many raw packets: ${this.raw_packets.length}`);
      }
      return;
    }

    let packet: any = null;
    try {
      packet = rdecode(packet_data);
      for (const idx in this.raw_packets) {
        packet[idx] = this.raw_packets[idx];
      }
      this.raw_packets = [];
    } catch (error) {
      this.error('error decoding packet', error);
      this.error(`packet=${packet_data}`);
      this.error(`protocol flags=${header[1]}`);
      this.error(` level=${level}`);
      this.error(` index=${index}`);
      this.raw_packets = [];
      return;
    }

    try {
      if (this.is_worker) {
        this.mQ[this.mQ.length] = packet;
        setTimeout(() => this.process_message_queue(), this.process_interval);
      } else {
        if (this.packet_handler) this.packet_handler(packet);
      }
    } catch (error) {
      this.error(`error processing packet ${packet[0]}: ${error}`);
      this.error(` packet data: ${packet_data}`);
    }
  }

  process_send_queue(): void {
    while (this.sQ.length > 0 && this.websocket) {
      const packet = this.sQ.shift();
      if (!packet) return;

      const traceId = (packet as any).__xpraTraceId;
      if (traceId && packet[0] === 'button-action') {
        console.log(
          `[XPRA-TRACE #${traceId}] T6 process_send_queue picked button-action @ ${performance
            .now()
            .toFixed(2)}ms (remaining sQ=${this.sQ.length})`,
        );
      }

      let bdata: Uint8Array | null = null;
      try {
        bdata = rencode(packet);
      } catch (error) {
        this.error('Error: failed to encode packet:', packet);
        this.error(error);
        continue;
      }

      if (traceId && packet[0] === 'button-action') {
        console.log(
          `[XPRA-TRACE #${traceId}] T6.5 rencode done @ ${performance.now().toFixed(2)}ms (bytes=${
            bdata.length
          })`,
        );
      }

      let payload_size = bdata.length;

      if (this.cipher_out_key) {
        const iv = getSecureRandomBytes(16);
        this.cipher_out_params!['iv'] = iv;
        crypto.subtle
          .encrypt(this.cipher_out_params!, this.cipher_out_key, bdata)
          .then((encrypted) => {
            const enc_u8 = new Uint8Array(encrypted);
            const packet_data = new Uint8Array(iv.byteLength + enc_u8.byteLength);
            packet_data.set(iv, 0);
            packet_data.set(enc_u8, iv.byteLength);
            payload_size += iv.byteLength;
            this.send_packet(packet_data, payload_size, true, traceId);
          })
          .catch((err) => this.protocol_error('failed to encrypt packet: ' + err));
        return;
      }
      this.send_packet(bdata, payload_size, false, traceId);
    }
  }

  make_packet_header(proto_flags: number, level: number, payload_size: number): Uint8Array {
    const header = new Uint8Array(8);
    header[0] = 0x50;
    header[1] = proto_flags;
    header[2] = level;
    header[3] = 0;
    for (let index = 0; index < 4; index++) {
      header[7 - index] = (payload_size >> (8 * index)) & 0xff;
    }
    return header;
  }

  send_packet(bdata: Uint8Array, payload_size: number, encrypted: boolean, traceId?: number): void {
    const level = 0;
    let proto_flags = 0x10;
    if (encrypted) proto_flags |= 0x2;
    const header = this.make_packet_header(proto_flags, level, payload_size);
    const actual_size = bdata.byteLength;
    const packet = new Uint8Array(8 + actual_size);
    packet.set(header, 0);
    packet.set(bdata, 8);
    if (this.websocket) {
      if (traceId)
        console.log(
          `[XPRA-TRACE #${traceId}] T7 websocket.send @ ${performance.now().toFixed(2)}ms (bytes=${
            packet.byteLength
          }, ws.bufferedAmount=${this.websocket.bufferedAmount})`,
        );
      this.websocket.send(packet.buffer);
      if (traceId)
        console.log(
          `[XPRA-TRACE #${traceId}] T8 websocket.send returned @ ${performance
            .now()
            .toFixed(2)}ms (ws.bufferedAmount=${this.websocket.bufferedAmount})`,
        );
    }
  }

  process_message_queue(): void {
    while (this.mQ.length > 0) {
      const packet = this.mQ.shift();
      if (!packet) return;

      const raw_buffers: Transferable[] = [];
      if (
        packet[0] === 'draw' &&
        packet[7] &&
        typeof packet[7] === 'object' &&
        'buffer' in packet[7]
      ) {
        raw_buffers.push(packet[7].buffer);
      } else if (
        packet[0] === 'sound-data' &&
        packet[2] &&
        typeof packet[2] === 'object' &&
        Object.hasOwn(packet[2], 'buffer')
      ) {
        raw_buffers.push(packet[2].buffer);
      }

      self.postMessage({ c: 'p', p: packet }, raw_buffers);
    }
  }

  send(packet: Packet): void {
    this.sQ[this.sQ.length] = packet;
    setTimeout(() => this.process_send_queue(), this.process_interval);
  }

  set_packet_handler(callback: ProtocolCallbacks['onPacket']): void {
    this.packet_handler = callback;
  }

  set_cipher_in(caps: Record<string, any>, key: string): void {
    this.setup_cipher(
      caps,
      key,
      'decrypt',
      (block_size: number, params: Record<string, any>, crypto_key: CryptoKey) => {
        this.cipher_in_block_size = block_size;
        this.cipher_in_params = params;
        this.cipher_in_key = crypto_key;
      },
    );
  }

  set_cipher_out(caps: Record<string, any>, key: string): void {
    this.setup_cipher(
      caps,
      key,
      'encrypt',
      (block_size: number, params: Record<string, any>, crypto_key: CryptoKey) => {
        this.cipher_out_params = params;
        this.cipher_out_key = crypto_key;
      },
    );
  }

  private setup_cipher(
    caps: Record<string, any>,
    key: string,
    usage: string,
    setup_function: (
      block_size: number,
      params: Record<string, any>,
      crypto_key: CryptoKey,
    ) => void,
  ): void {
    if (!key) throw new Error('missing encryption key');

    const cipher = caps['cipher'] || 'AES';
    if (cipher !== 'AES') throw new Error(`unsupported encryption specified: '${cipher}'`);

    const DEFAULT_MODE = 'CBC';
    const mode = caps['mode'] || DEFAULT_MODE;
    let block_size = 0;
    if (mode === 'CBC') {
      block_size = 16;
    } else if (!['GCM', 'CTR'].includes(mode)) {
      throw new Error(`unsupported AES mode '${mode}'`);
    }

    const iv = caps['iv'];
    if (!iv) throw new Error('missing IV');

    const salt = u8(caps['key_salt']);
    if (!salt) throw new Error('missing salt');

    const iterations = caps['key_stretch_iterations'];
    if (iterations < 1000 || iterations > 1000000)
      throw new Error(`invalid number of iterations: ${iterations}`);

    const DEFAULT_KEYSIZE = 32;
    const key_size = caps['key_size'] || DEFAULT_KEYSIZE;
    if (![32, 24, 16].includes(key_size)) throw new Error(`invalid key size '${key_size}'`);

    const DEFAULT_KEYSTRETCH = 'PBKDF2';
    const key_stretch = caps['key_stretch'] || DEFAULT_KEYSTRETCH;
    if (key_stretch.toUpperCase() !== 'PBKDF2')
      throw new Error(`invalid key stretching function ${key_stretch}`);

    const DEFAULT_KEY_HASH = 'SHA-1';
    let key_hash = (caps['key_hash'] || DEFAULT_KEY_HASH).toUpperCase();
    if (key_hash.startsWith('SHA') && !key_hash.startsWith('SHA-')) {
      key_hash = 'SHA-' + key_hash.substring(3);
    }

    const params: Record<string, any> = {
      name: 'AES-' + mode,
      iv: u8(iv),
    };

    console.log('importing', 'PBKDF2', 'key', `'${key}'`);
    crypto.subtle
      .importKey('raw', u8(key), { name: 'PBKDF2' }, false, ['deriveKey', 'deriveBits'])
      .then((imported_key) => {
        console.log('imported key:', imported_key);
        console.log('deriving', key_size * 8, 'bits', mode, 'key with:', iterations, key_hash);
        console.log('salt=', salt);
        return crypto.subtle.deriveKey(
          {
            name: 'PBKDF2',
            salt,
            iterations,
            hash: { name: key_hash },
          },
          imported_key,
          { name: 'AES-' + mode, length: key_size * 8 },
          false,
          [usage as any],
        );
      })
      .then((crypto_key) => {
        console.log('derived key for', usage, 'usage:', crypto_key);
        setup_function(block_size, params, crypto_key);
      })
      .catch((err) => {
        this.protocol_error('failed to set up AES key: ' + err);
      });
  }
}
