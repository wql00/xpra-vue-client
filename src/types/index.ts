export type Packet = any[];

export type ImageEncoding =
  | 'jpeg'
  | 'png'
  | 'png/P'
  | 'png/L'
  | 'webp'
  | 'avif'
  | 'rgb'
  | 'rgb32'
  | 'rgb24'
  | 'scroll'
  | 'void';

export type VideoEncoding = 'h264' | 'vp8' | 'vp9' | 'mpeg1';

export interface ClientOptions {
  container: HTMLElement;
  host: string;
  port: number;
  ssl?: boolean;
  webtransport?: boolean;
  path?: string;
  username?: string;
  passwords?: string[];
  insecure?: boolean;
  sharing?: boolean;
  steal?: boolean;
  reconnect?: boolean;
  reconnectCount?: number;
  reconnectDelay?: number;
  encryption?: string;
  encryptionKey?: string | null;
  clipboardEnabled?: boolean;
  clipboardPoll?: boolean;
  clipboardPreferredFormat?: string;
  fileTransfer?: boolean;
  printing?: boolean;
  audioEnabled?: boolean;
  audioMediasourceEnabled?: boolean;
  audioAuroraEnabled?: boolean;
  audioHttpStreamEnabled?: boolean;
  audioFramework?: string;
  audioCodec?: string;
  encoding?: string;
  bandwidthLimit?: number;
  scale?: number;
  vrefresh?: number;
  swapKeys?: boolean;
  scrollReverseX?: boolean;
  scrollReverseY?: boolean | 'auto';
  middleEmulationModifier?: string;
  keyboardLayout?: string;
  keyboardEnabled?: boolean;
  debugCategories?: string[];
  offscreenApi?: boolean;
  remoteLogging?: boolean;
  ignoreAudioBlacklist?: boolean;
  startNewSession?: Record<string, any> | null;
  serverDisplay?: string;
  action?: string;
}

export interface ClientCallbacks {
  onProgress?: (state: string, details: string, progress: number) => void;
  onEstablished?: () => void;
  onDisconnected?: (reason: string) => void;
  onPasswordRequired?: (heading: string) => Promise<string | null>;
  onKeycloakRequired?: (url: string) => Promise<string | null>;
  onAudioStateChange?: (state: string, details?: string) => void;
  onWindowCreated?: (wid: number) => void;
  onWindowClosed?: (wid: number) => void;
  onFocusedChanged?: (wid: number) => void;
  onSessionInfo?: (info: any) => void;
  onBell?: () => void;
  onNotification?: (nid: number, title: string, body: string) => void;
  onCursorChanged?: (cursor: any) => void;
  onServerRestarted?: () => void;
  onOpenUrl?: (url: string) => void;
}

export interface WindowCallbacks {
  onMouseMove: (e: PointerEvent, win: any) => void;
  onMouseDown: (e: PointerEvent, win: any) => void;
  onMouseUp: (e: PointerEvent, win: any) => void;
  onWheel: (e: WheelEvent, win: any) => void;
  onGeometryChange: (win: any) => void;
  onFocusRequest: (win: any) => void;
  onCloseRequest: (win: any) => void;
  onMoveResizeDone: (win: any) => void;
}

export interface ProtocolCallbacks {
  onOpen: () => void;
  onClose: (reason: string) => void;
  onError: (message: string, code?: number) => void;
  onPacket: (packet: Packet) => void;
}

export interface WindowMetadata {
  title?: string;
  'window-type'?: string;
  'has-alpha'?: boolean;
  decorations?: number;
  'override-redirect'?: boolean;
  modal?: boolean;
  fullscreen?: boolean;
  maximized?: boolean;
  iconic?: boolean;
  above?: boolean;
  below?: boolean;
  opacity?: number;
  tray?: boolean;
  'size-hints'?: any;
  'class-instance'?: string[];
  'transient-for'?: number;
  shadow?: boolean;
  desktop?: boolean;
}

export interface CursorData {
  wid: number;
  cursor: number[];
  x: number;
  y: number;
  width: number;
  height: number;
  hotx: number;
  hoty: number;
}

export type Logger = (...args: any[]) => void;

export type EncodingOptions = Record<string, any>;

export interface CipherCaps {
  mode: string;
  key_type: string;
  iv_type: string;
  key_hash: string;
  key_stretch_iterations: number;
  key_stretch_salt: string;
  key_stretch_block: string;
  block_size: number;
  iv_size: number;
  key_size: number;
  iv: string;
}

export type AudioState = '' | 'disabled' | 'waiting' | 'playing' | 'stopped' | 'error';

export type FileTransferDirection = 'upload' | 'download';

export interface FileChunkState {
  chunks: number;
  chunkSize: number;
  received: number;
  filename: string;
}

export const TEXT_PLAIN = 'text/plain';
export const UTF8_STRING = 'UTF8_STRING';
export const TEXT_HTML = 'text/html';

/**
 * Connection options for {@link XpraClient}.
 *
 * `host` / `port` / `path` / `username` / `password` are required.
 * All other fields are optional.
 */
export interface XpraOptions {
  host: string;
  port: number;
  path: string;
  username: string;
  password: string;
  ssl?: boolean;
  encryption?: string;
  encoding?: string;
}
