// Global functions from vendored libraries that are used via `self`
declare const lz4: {
  decode(data: Uint8Array): Uint8Array
  compress(src: Uint8Array, maxSize?: number): Uint8Array
  compressBound(srcLen: number): number
  decompressBlock(src: Uint8Array, dst: Uint8Array, srcOff: number, srcLen: number, dstOff: number): void
}

declare function rencode(obj: any): Uint8Array
declare function rdecode(buf: Uint8Array): any
declare function BrotliDecode(data: Uint8Array): Int8Array

// Clipboard API
interface ClipboardItem {
  readonly types: string[]
  readonly presentationStyle: 'unspecified' | 'inline' | 'attachment'
  getType(type: string): Promise<Blob>
}

interface ClipboardItemData {
  [mimeType: string]: Blob
}

interface Clipboard {
  read(): Promise<ClipboardItem[]>
  write(items: ClipboardItem[]): Promise<void>
}

declare var ClipboardItem: {
  new (itemData: ClipboardItemData, options?: { presentationStyle?: string }): ClipboardItem
}

// WebCodecs
interface VideoDecoderConfig {
  codec: string
  hardwareAcceleration?: 'no-preference' | 'prefer-hardware' | 'prefer-software'
  optimizeForLatency?: boolean
  colorSpace?: VideoColorSpace
}

interface VideoFrameInit {
  duration?: number
  timestamp: number
}

// OffscreenCanvas addEventListener types
interface OffscreenCanvas {
  addEventListener<K extends keyof OffscreenCanvasEventMap>(type: K, listener: (this: OffscreenCanvas, ev: OffscreenCanvasEventMap[K]) => any, options?: boolean | AddEventListenerOptions): void
  addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void
  removeEventListener<K extends keyof OffscreenCanvasEventMap>(type: K, listener: (this: OffscreenCanvas, ev: OffscreenCanvasEventMap[K]) => any, options?: boolean | EventListenerOptions): void
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void
}

interface OffscreenCanvasEventMap {
  'contextlost': Event
  'contextrestored': Event
}

// Additional types for ClipboardEvent
interface ClipboardEvent {
  clipboardData: DataTransfer | null
}

declare const detectZoom: {
  zoom(): number
  device(): number
  factor(): number
  isZoomed(): boolean
}

// for WebKit / prefixed APIs
interface Window {
  WebKitMediaSource?: typeof MediaSource
}

// for the AV aurora library
interface AVDemuxer {
  find(codec: string): any
}

interface AVDecoder {
  find(codec: string): any
}

interface Window {
  AV?: {
    Demuxer?: AVDemuxer
    Decoder?: AVDecoder
  }
}
