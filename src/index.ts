/**
 * @wql00/xpra-vue-client
 *
 * Xpra HTML5 client refactored for Vue / modern bundlers (Vite, Webpack 5).
 *
 * Usage:
 * ```ts
 * import { XpraClient } from '@wql00/xpra-vue-client'
 * const client = new XpraClient('screen') // id of the container element
 * client.host = '1.2.3.4'
 * client.port = 10000
 * client.path = '/'
 * client.username = 'foo'
 * client.passwords = ['bar']
 * client.ssl = true
 * client.init()
 * client.connect()
 * ```
 *
 * NOTE: This package requires a bundler that understands
 * `new Worker(new URL('./workers/*.worker.ts', import.meta.url), { type: 'module' })`
 * — Vite >= 4 and Webpack 5 both work out of the box.
 */

// Register vendored BrotliDecode as a global so Protocol.ts / WebTransport.ts
// (which read `(self as any).BrotliDecode`) can find it without the consumer
// having to wire it up manually.
import { BrotliDecode } from './lib/brotli_decode.js';
(self as any).BrotliDecode = BrotliDecode;

export { XpraClient } from './Client';
export { BrotliDecode } from './lib/brotli_decode.js';

export type {
  Packet,
  ImageEncoding,
  VideoEncoding,
  ClientOptions,
  ClientCallbacks,
  WindowCallbacks,
  ProtocolCallbacks,
  WindowMetadata,
  CursorData,
  Logger,
  EncodingOptions,
  CipherCaps,
  AudioState,
  FileTransferDirection,
  FileChunkState,
  XpraOptions,
} from './types';

export { TEXT_PLAIN, UTF8_STRING, TEXT_HTML } from './types';
