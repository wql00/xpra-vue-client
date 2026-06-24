import type { Packet } from './types';
import {
  s,
  u,
  u8,
  trimString,
  getHexUUID,
  getSecureRandomString,
  getSecureRandomBytes,
  StringToUint8,
  Uint8ToString,
  ArrayBufferToBase64,
  ToBase64,
  convertToHex,
  gendigest,
  xor,
  normalizeWheel,
  isEventSupported,
  getFirstBrowserLanguage,
  getKeyboardLayout,
  getConnectionInfo,
  getOS,
  getBrowserName,
  getPlatformName,
  getPlatformProcessor,
  getSimpleUserAgentString,
  getColorGamut,
  isSafeHost,
  isMacOS,
  isWindows,
  isFirefox,
  isIE,
  isChrome,
  isSafari,
  ArrayBufferToString,
  VERSION,
  REVISION,
  LOCAL_MODIFICATIONS,
  BRANCH,
} from './utils';
import {
  PACKET_TYPES,
  SAFE_ENCODINGS,
  METADATA_SUPPORTED,
  CLIPBOARD_IMAGES,
  CLIPBOARD_EVENT_DELAY,
  SHOW_START_MENU,
  FILE_SIZE_LIMIT,
  FILE_CHUNKS_SIZE,
  MAX_CONCURRENT_FILES,
  CHUNK_TIMEOUT,
  MOVERESIZE_CANCEL,
} from './constants';
import { XpraWindow } from './Window';
import { XpraProtocol } from './Protocol';
import { XpraProtocolWorkerHost } from './protocol-host';
import {
  KEY_TO_NAME,
  DEAD_KEYS,
  NUMPAD_TO_NAME,
  CHAR_TO_NAME,
  CHARCODE_TO_NAME,
  CHARCODE_TO_NAME_SHIFTED,
  KEYSYM_TO_LAYOUT,
  MODIFIERS_NAMES,
  get_event_modifiers,
  translate_modifiers,
  patch_altgr,
  parse_modifiers,
  parse_server_modifiers,
} from './keycodes';
import { MediaSourceConstants, MediaSourceUtil } from './media-source-util';
import { XpraOffscreenWorker } from './OffscreenDecodeWorkerHelper';
import { XpraWebTransportProtocol } from './WebTransport';
import { noWindowList, addWindowListItem, removeWindowListItem } from './MenuCustom';

const WORKER = Boolean(window.Worker);
const DECODE_WORKER = WORKER && !!window.createImageBitmap;

const FLOAT_MENU_SELECTOR = '#float_menu';
const PASTEBOARD_SELECTOR = '#pasteboard';
const WINDOW_PREVIEW_SELECTOR = '#window_preview';

const BELL_SOUND =
  'data:audio/wav;base64,//uQRAAAAWMSLwUIYAAsYkXgoQwAEaYLWfkWgAI0wWs/ItAAAGDgYtAgAyN+QWaAAihwMWm4G8QQRDiMcCBcH3Cc+CDv/7xA4Tvh9Rz/y8QADBwMWgQAZG/ILNAARQ4GLTcDeIIIhxGOBAuD7hOfBB3/94gcJ3w+o5/5eIAIAAAVwWgQAVQ2ORaIQwEMAJiDg95G4nQL7mQVWI6GwRcfsZAcsKkJvxgxEjzFUgfHoSQ9Qq7KNwqHwuB13MA4a1q/DmBrHgPcmjiGoh//EwC5nGPEmS4RcfkVKOhJf+WOgoxJclFz3kgn//dBA+ya1GhurNn8zb//9NNutNuhz31f////9vt///z+IdAEAAAK4LQIAKobHItEIYCGAExBwe8jcToF9zIKrEdDYIuP2MgOWFSE34wYiR5iqQPj0JIeoVdlG4VD4XA67mAcNa1fhzA1jwHuTRxDUQ//iYBczjHiTJcIuPyKlHQkv/LHQUYkuSi57yQT//uggfZNajQ3Vmz+Zt//+mm3Wm3Q576v////+32///5/EOgAAADVghQAAAAA//uQZAUAB1WI0PZugAAAAAoQwAAAEk3nRd2qAAAAACiDgAAAAAAABCqEEQRLCgwpBGMlJkIz8jKhGvj4k6jzRnqasNKIeoh5gI7BJaC1A1AoNBjJgbyApVS4IDlZgDU5WUAxEKDNmmALHzZp0Fkz1FMTmGFl1FMEyodIavcCAUHDWrKAIA4aa2oCgILEBupZgHvAhEBcZ6joQBxS76AgccrFlczBvKLC0QI2cBoCFvfTDAo7eoOQInqDPBtvrDEZBNYN5xwNwxQRfw8ZQ5wQVLvO8OYU+mHvFLlDh05Mdg7BT6YrRPpCBznMB2r//xKJjyyOh+cImr2/4doscwD6neZjuZR4AgAABYAAAABy1xcdQtxYBYYZdifkUDgzzXaXn98Z0oi9ILU5mBjFANmRwlVJ3/6jYDAmxaiDG3/6xjQQCCKkRb/6kg/wW+kSJ5//rLobkLSiKmqP/0ikJuDaSaSf/6JiLYLEYnW/+kXg1WRVJL/9EmQ1YZIsv/6Qzwy5qk7/+tEU0nkls3/zIUMPKNX/6yZLf+kFgAfgGyLFAUwY//uQZAUABcd5UiNPVXAAAApAAAAAE0VZQKw9ISAAACgAAAAAVQIygIElVrFkBS+Jhi+EAuu+lKAkYUEIsmEAEoMeDmCETMvfSHTGkF5RWH7kz/ESHWPAq/kcCRhqBtMdokPdM7vil7RG98A2sc7zO6ZvTdM7pmOUAZTnJW+NXxqmd41dqJ6mLTXxrPpnV8avaIf5SvL7pndPvPpndJR9Kuu8fePvuiuhorgWjp7Mf/PRjxcFCPDkW31srioCExivv9lcwKEaHsf/7ow2Fl1T/9RkXgEhYElAoCLFtMArxwivDJJ+bR1HTKJdlEoTELCIqgEwVGSQ+hIm0NbK8WXcTEI0UPoa2NbG4y2K00JEWbZavJXkYaqo9CRHS55FcZTjKEk3NKoCYUnSQ0rWxrZbFKbKIhOKPZe1cJKzZSaQrIyULHDZmV5K4xySsDRKWOruanGtjLJXFEmwaIbDLX0hIPBUQPVFVkQkDoUNfSoDgQGKPekoxeGzA4DUvnn4bxzcZrtJyipKfPNy5w+9lnXwgqsiyHNeSVpemw4bWb9psYeq//uQZBoABQt4yMVxYAIAAAkQoAAAHvYpL5m6AAgAACXDAAAAD59jblTirQe9upFsmZbpMudy7Lz1X1DYsxOOSWpfPqNX2WqktK0DMvuGwlbNj44TleLPQ+Gsfb+GOWOKJoIrWb3cIMeeON6lz2umTqMXV8Mj30yWPpjoSa9ujK8SyeJP5y5mOW1D6hvLepeveEAEDo0mgCRClOEgANv3B9a6fikgUSu/DmAMATrGx7nng5p5iimPNZsfQLYB2sDLIkzRKZOHGAaUyDcpFBSLG9MCQALgAIgQs2YwTg4MEMiZWwCIJh64vLQyR3EdA6WUnQNkIDxV4WAsPpUShUVSChIUNqwMFIGfgH1Wvky9qK/09OVfL0XbM2mBVmQq8T7t6TbiEptHfWSMB8Gqlj6Kkx/sz9Tqx2ySDIKXGlnpmwunriTMQ8gIDRySZCcK7DFsJtTFw1Bd3gGHoCMv0yW+CUROy4WEPmigKYhFWDzWbJE5xYXW3OwFk3jp1LxfBq3//uQZBoABQ14yMVxYAIAAAkQoAAAH3WJRoriBQgAACXCAAABOEQ2tOKh/QRhC3jSvQvzDcUiIlEPJzhNBoBUKVLps+g2J0gmqZGTwKEp6WGOAUrOcihg0KK5CS4PkQYNKp0AFJsYgTNW0BgIGoIck6rZR7jLsEwZ5ioe30AACiN2SYIBe6gAgBQ10uQSADZ3H3GBwAAAs0AABAAAEV5RKxVsZLGqJbMqo1VnzBj/ZtSi3I37/BI12K2RP0RYZyoLNMhABAE3TtLwPlMhk3WKgABAE3TtLwPlMhk3WKcAgAJpEjQAAUKnyPofEGAEAAxpCgAAAfH6BT3/g';

const TRY_GPU_TRIGGER = true;

function truncate(input: any): string {
  if (!input) return input;
  const s = input.toString();
  if (s.length > 5) return s.slice(0, 5) + '...';
  return s;
}

function debounce<T extends (...args: any[]) => void>(
  fn: T,
  delay: number,
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

class SimpleCarousel {
  element: HTMLElement;
  currentSlide = 0;
  slideCount = 0;
  slides: HTMLElement[] = [];
  initCallback: ((e: Event, carousel: SimpleCarousel) => void) | null = null;
  changeCallback: ((event: Event, carousel: SimpleCarousel, currentSlide: number) => void) | null =
    null;

  constructor(element: HTMLElement) {
    this.element = element;
  }

  on(event: string, cb: (...args: any[]) => void): void {
    if (event === 'init') this.initCallback = cb;
    if (event === 'afterChange') this.changeCallback = cb;
  }

  off(event: string): void {
    if (event === 'init') this.initCallback = null;
    if (event === 'afterChange') this.changeCallback = null;
  }

  initSlides(): void {
    this.slides = Array.from(
      this.element.querySelectorAll('.window-preview-item-container'),
    ) as HTMLElement[];
    this.slideCount = this.slides.length;
    this.currentSlide = 0;
    this._update();
    setTimeout(() => {
      if (this.initCallback) this.initCallback(new Event('init'), this);
    }, 0);
  }

  goTo(index: number, _animate?: boolean): void {
    if (index < 0) index = this.slideCount - 1;
    if (index >= this.slideCount) index = 0;
    this.currentSlide = index;
    this._update();
    if (this.changeCallback) this.changeCallback(new Event('afterChange'), this, this.currentSlide);
  }

  slickCurrentSlide(): number {
    return this.currentSlide;
  }

  unslick(): void {
    this.slides = [];
    this.slideCount = 0;
    this.currentSlide = 0;
    this.initCallback = null;
    this.changeCallback = null;
  }

  _update(): void {
    for (let i = 0; i < this.slides.length; i++) {
      const slide = this.slides[i];
      if (i === this.currentSlide) {
        slide.style.display = '';
        slide.classList.add('slick-current');
      } else {
        slide.style.display = 'none';
        slide.classList.remove('slick-current');
      }
    }
  }
}

export class XpraClient {
  container: HTMLElement;
  protocol: any = null;
  password_prompt_fn: ((heading: string, cb: (password: string | null) => void) => void) | null =
    null;
  keycloak_prompt_fn: ((salt: string, cb: (password: string | null) => void) => void) | null = null;
  capture_keyboard = false;

  host: string | null = null;
  port: number | null = null;
  ssl: boolean | null = null;
  webtransport = false;
  path = '';
  username = '';
  passwords: string[] = [];
  insecure = false;
  uri = '';
  packet_encoder: string | null = null;
  sharing = false;
  open_url = true;
  steal = true;
  remote_logging = true;
  debug_categories: string[] = [];
  start_new_session: Record<string, any> | null = null;
  clipboard_enabled = false;
  clipboard_poll = false;
  clipboard_preferred_format = 'text/plain';
  file_transfer = false;
  remote_file_size_limit = 0;
  remote_file_chunks = 0;
  send_chunks_in_progress = new Map();
  receive_chunks_in_progress = new Map();
  keyboard_layout: string | null = null;
  printing = false;
  key_packets: Packet[] = [];
  clipboard_delayed_event_time = 0;

  scale = 1;
  displayScale = 1;
  vrefresh = -1;
  bandwidth_limit = 0;
  reconnect = true;
  reconnect_count = 5;
  reconnect_in_progress = false;
  reconnect_delay = 1000;
  reconnect_attempt = 0;
  swap_keys = isMacOS();
  HELLO_TIMEOUT = 30_000;
  OPEN_TIMEOUT = 10_000;
  PING_TIMEOUT = 15_000;
  PING_GRACE = 2000;
  PING_FREQUENCY = 5000;
  INFO_FREQUENCY = 1000;
  uuid = getHexUUID();
  offscreen_api = false;
  try_gpu = TRY_GPU_TRIGGER;

  encoding = 'auto';
  supported_encodings: string[] = [...SAFE_ENCODINGS];
  check_encodings: string[] = [
    'jpeg',
    'png',
    'png/P',
    'png/L',
    'rgb',
    'rgb32',
    'rgb24',
    'scroll',
    'webp',
    'void',
    'avif',
  ];
  encoding_options: Record<string, any> = {};

  connected = false;
  session_name: string | undefined = undefined;
  desktop_width = 0;
  desktop_height = 0;
  server_remote_logging = false;
  server_start_time = -1;
  client_start_time = new Date();
  capabilities: Record<string, any> = {};
  RGB_FORMATS = ['RGBX', 'RGBA', 'RGB'];
  disconnect_reason: string | null = null;

  audio: HTMLAudioElement | null = null;
  audio_enabled = false;
  audio_mediasource_enabled = MediaSourceUtil.getMediaSourceClass() !== undefined;
  audio_aurora_enabled =
    typeof (window as any).AV !== 'undefined' &&
    (window as any).AV !== undefined &&
    (window as any).AV.Decoder !== undefined &&
    (window as any).AV.Player !== undefined &&
    (window as any).AV.Player.fromXpraSource !== undefined;
  audio_codecs: Record<string, any> = {};
  audio_framework: string | null = null;
  audio_aurora_ctx: any = null;
  audio_codec: string | null = null;
  audio_context = new AudioContext();
  audio_state = '';
  aurora_codecs: Record<string, any> = {};
  mediasource_codecs: Record<string, any> = {};

  encryption = false;
  encryption_key: string | null = null;
  cipher_in_caps: any = null;
  cipher_out_caps: any = null;

  browser_language = getFirstBrowserLanguage();
  browser_language_change_embargo_time = 0;
  key_layout: string | null = null;
  last_keycode_pressed = 0;
  last_key_packet: Packet = [];

  buttons_pressed = new Set<number>();
  last_button_event: [number, boolean, number, number] = [-1, false, -1, -1];
  mousedown_event: PointerEvent | null = null;
  mouseup_event: PointerEvent | null = null;
  last_mouse_x: number | null = null;
  last_mouse_y: number | null = null;
  wheel_delta_x = 0;
  wheel_delta_y = 0;
  mouse_grabbed = false;
  scroll_reverse_x = false;
  scroll_reverse_y: boolean | 'auto' = 'auto';
  middle_emulation_modifier = '';
  middle_emulation_button = 2;

  clipboard_direction = 'both';
  clipboard_datatype: string | null = null;
  clipboard_buffer = '';
  clipboard_server_buffers: Record<string, any> = {};
  clipboard_pending = false;
  clipboard_targets = ['text/html', 'UTF8_STRING', 'TEXT', 'STRING', 'text/plain'];

  remote_printing = false;
  remote_file_transfer = false;
  remote_open_files = false;

  hello_timer: ReturnType<typeof setTimeout> | null = null;
  open_timer: ReturnType<typeof setTimeout> | null = null;
  info_timer: ReturnType<typeof setInterval> | null = null;
  info_request_pending = false;
  server_last_info: Record<string, any> = {};

  ping_timeout_timer: ReturnType<typeof setTimeout> | null = null;
  ping_grace_timer: ReturnType<typeof setTimeout> | null = null;
  ping_timer: ReturnType<typeof setInterval> | null = null;
  last_ping_server_time = 0;
  last_ping_local_time = 0;
  last_ping_echoed_time = 0;
  server_ping_latency = 0;
  client_ping_latency = 0;
  server_load: number[] | null = null;
  server_ok = false;

  decode_worker: Worker | null = null;
  decode_worker_timeout: any = 0;

  toolbar_position = 'top';

  server_display = '';
  server_platform = '';
  server_resize_exact = false;
  server_screen_sizes: number[][] = [];
  server_packet_types: string[] = [];
  server_is_desktop = false;
  server_is_shadow = false;
  server_readonly = false;
  server_precise_wheel = false;

  server_connection_data = false;

  xdg_menu: any = null;
  id_to_window: Record<string, XpraWindow> = {};
  ui_events = 0;
  pending_redraw: XpraWindow[] = [];
  draw_pending = 0;
  focused_wid = 0;

  keyboard_map: Record<string, string> = {};
  altgr_state = false;
  num_lock = false;

  server_audio_codecs: string[] = [];

  media_source: MediaSource | null = null;
  audio_source_buffer: SourceBuffer | null = null;
  audio_buffers: Uint8Array[] = [];
  audio_buffers_count = 0;
  audio_source_ready = false;

  packet_handlers: Record<string, (packet: Packet) => void> = {};

  constructor(container: string) {
    this.container = document.querySelector(`#${container}`)!;
    if (!this.container) throw new Error('invalid container element');

    const debouncedResize = debounce((e: Event) => this._screen_resized(e), 250);
    window.addEventListener('resize', debouncedResize);

    this.protocol = null;
    this.init_settings();
    this.init_state();
  }

  init_settings(): void {
    this.host = null;
    this.port = null;
    this.ssl = null;
    this.webtransport = false;
    this.path = '';
    this.username = '';
    this.passwords = [];
    this.insecure = false;
    this.uri = '';
    this.packet_encoder = null;
    this.sharing = false;
    this.open_url = true;
    this.steal = true;
    this.remote_logging = true;
    this.debug_categories = [];
    this.start_new_session = null;
    this.clipboard_enabled = false;
    this.clipboard_poll = false;
    this.clipboard_preferred_format = 'text/plain';
    this.file_transfer = false;
    this.remote_file_size_limit = 0;
    this.remote_file_chunks = 0;
    this.send_chunks_in_progress = new Map();
    this.receive_chunks_in_progress = new Map();
    this.keyboard_layout = null;
    this.printing = false;
    this.key_packets = [];
    this.clipboard_delayed_event_time = 0;
    this.scale = 1;
    this.vrefresh = -1;
    this.bandwidth_limit = 0;
    this.reconnect = true;
    this.reconnect_count = 5;
    this.reconnect_in_progress = false;
    this.reconnect_delay = 1000;
    this.reconnect_attempt = 0;
    this.swap_keys = isMacOS();
    this.HELLO_TIMEOUT = 30_000;
    this.OPEN_TIMEOUT = 10_000;
    this.PING_TIMEOUT = 15_000;
    this.PING_GRACE = 2000;
    this.PING_FREQUENCY = 5000;
    this.INFO_FREQUENCY = 1000;
    this.uuid = getHexUUID();
    this.offscreen_api = false;
    this.try_gpu = TRY_GPU_TRIGGER;
    this.init_encodings();
  }

  init_encodings(): void {
    this.encoding = 'auto';
    this.supported_encodings = [...SAFE_ENCODINGS];
    this.check_encodings = [
      'jpeg',
      'png',
      'png/P',
      'png/L',
      'rgb',
      'rgb32',
      'rgb24',
      'scroll',
      'webp',
      'void',
      'avif',
    ];
    const video_max_size = [1024, 768];
    this.encoding_options = {
      '': this.encoding,
      icons: { max_size: [30, 30], greedy: true },
      transparency: true,
      rgb_lz4: Boolean((window as any).lz4 && (window as any).lz4.decode !== 'undefined'),
      'decoder-speed': { video: 0 },
      'color-gamut': getColorGamut(),
      video_scaling: true,
      video_max_size,
      full_csc_modes: {
        mpeg1: ['YUV420P'],
        h264: ['YUV420P'],
        'mpeg4+mp4': ['YUV420P'],
        'h264+mp4': ['YUV420P'],
        'vp8+webm': ['YUV420P'],
        webp: ['BGRX', 'BGRA'],
        jpeg: ['BGRX', 'BGRA', 'BGR', 'RGBX', 'RGBA', 'RGB', 'YUV420P', 'YUV422P', 'YUV444P'],
        vp8: ['YUV420P'],
      },
      h264: {
        'score-delta': 80,
        YUV420P: {
          profile: 'baseline',
          level: '2.1',
          cabac: false,
          'deblocking-filter': false,
          'fast-decode': true,
        },
      },
      'h264+mp4': {
        'score-delta': 50,
        YUV420P: { profile: 'baseline', level: '3.0' },
      },
      vp8: { 'score-delta': 70 },
      'mpeg4+mp4': { 'score-delta': 40 },
      'vp8+webm': { 'score-delta': 40 },
    };
  }

  init_state(): void {
    this.connected = false;
    this.session_name = undefined;
    this.desktop_width = 0;
    this.desktop_height = 0;
    this.desktop_width = this.container.clientWidth;
    this.desktop_height = this.container.clientHeight;
    this.server_remote_logging = false;
    this.server_start_time = -1;
    this.client_start_time = new Date();
    this.capabilities = {};
    this.RGB_FORMATS = ['RGBX', 'RGBA', 'RGB'];
    this.disconnect_reason = null;
    this.audio = null;
    this.audio_enabled = false;
    this.audio_mediasource_enabled = MediaSourceUtil.getMediaSourceClass() !== undefined;
    this.audio_aurora_enabled =
      typeof (window as any).AV !== 'undefined' &&
      (window as any).AV !== undefined &&
      (window as any).AV.Decoder !== undefined &&
      (window as any).AV.Player !== undefined &&
      (window as any).AV.Player.fromXpraSource !== undefined;
    this.audio_codecs = {};
    this.audio_framework = null;
    this.audio_aurora_ctx = null;
    this.audio_codec = null;
    if (this.audio_context.state === 'closed') this.audio_context = new AudioContext();
    this.audio_state = '';
    this.aurora_codecs = {};
    this.mediasource_codecs = {};
    this.encryption = false;
    this.encryption_key = null;
    this.cipher_in_caps = null;
    this.cipher_out_caps = null;
    this.browser_language = getFirstBrowserLanguage();
    this.browser_language_change_embargo_time = 0;
    this.key_layout = null;
    this.last_keycode_pressed = 0;
    this.last_key_packet = [];
    this.buttons_pressed = new Set();
    this.last_button_event = [-1, false, -1, -1];
    this.mousedown_event = null;
    this.mouseup_event = null;
    this.last_mouse_x = null;
    this.last_mouse_y = null;
    this.wheel_delta_x = 0;
    this.wheel_delta_y = 0;
    this.mouse_grabbed = false;
    this.scroll_reverse_x = false;
    this.scroll_reverse_y = 'auto';
    this.middle_emulation_modifier = '';
    this.middle_emulation_button = 2;
    this.clipboard_direction = 'both';
    this.clipboard_datatype = null;
    this.clipboard_buffer = '';
    this.clipboard_server_buffers = {};
    this.clipboard_pending = false;
    this.clipboard_targets = ['text/html', 'UTF8_STRING', 'TEXT', 'STRING', 'text/plain'];
    this.remote_printing = false;
    this.remote_file_transfer = false;
    this.remote_open_files = false;
    this.hello_timer = null;
    this.open_timer = null;
    this.info_timer = null;
    this.info_request_pending = false;
    this.server_last_info = {};
    this.ping_timeout_timer = null;
    this.ping_grace_timer = null;
    this.ping_timer = null;
    this.last_ping_server_time = 0;
    this.last_ping_local_time = 0;
    this.last_ping_echoed_time = 0;
    this.server_ping_latency = 0;
    this.client_ping_latency = 0;
    this.server_load = null;
    this.server_ok = false;
    this.decode_worker = null;
    this.decode_worker_timeout = 0;
    this.toolbar_position = 'top';
    this.server_display = '';
    this.server_platform = '';
    this.server_resize_exact = false;
    this.server_screen_sizes = [];
    this.server_packet_types = [];
    this.server_is_desktop = false;
    this.server_is_shadow = false;
    this.server_readonly = false;
    this.server_connection_data = false;
    this.xdg_menu = null;
    this.id_to_window = {};
    this.ui_events = 0;
    this.pending_redraw = [];
    this.draw_pending = 0;
    this.focused_wid = 0;

    const screen = document.getElementById('screen')!;
    screen.addEventListener('mousedown', (e: Event) => this.on_mousedown(e as PointerEvent));
    screen.addEventListener('mouseup', (e: Event) => this.on_mouseup(e as PointerEvent));
    screen.addEventListener('mousemove', (e: Event) => this.on_mousemove(e as PointerEvent));

    const div = document.querySelector('#screen')!;
    if (isEventSupported('wheel')) {
      div.addEventListener(
        'wheel',
        (e: Event) => {
          this.on_mousescroll(e as WheelEvent);
          e.preventDefault();
        },
        false,
      );
    } else {
      this.warn('browser does not support scroll wheel events');
    }
  }

  send(...args: any[]): void {
    this.debug('network', 'sending a', args[0], 'packet');
    const traceId = (this as any).__pendingTraceId;
    if (traceId && args[0] && args[0][0] === 'button-action') {
      console.log(
        `[XPRA-TRACE #${traceId}] T3 Client.send before protocol.send @ ${performance
          .now()
          .toFixed(2)}ms`,
      );
      (args[0] as any).__xpraTraceId = traceId;
    }
    if (this.protocol) this.protocol.send.apply(this.protocol, args);
  }

  send_log(level: number, arguments_: any[]): void {
    if (this.remote_logging && this.server_remote_logging && this.connected) {
      try {
        const sargs: string[] = [];
        for (const argument of arguments_) {
          sargs.push(unescape(encodeURIComponent(String(argument))));
        }
        this.send([PACKET_TYPES.logging, level, sargs]);
      } catch {
        this.cerror('remote logging failed');
        for (const index in arguments_) {
          const argument = arguments_[index];
          this.clog(' argument', index, typeof argument, ':', `'${argument}'`);
        }
      }
    }
  }

  exc(...args: any[]): void {
    const exception = args[0];
    let arguments_: any[] = [...args];
    arguments_ = arguments_.splice(1);
    if (arguments_.length > 0) this.cerror(arguments_);
    if (exception && exception.stack) {
      try {
        this.send_log(40, [exception.stack]);
      } catch {}
    }
  }

  error(...args: any[]): void {
    this.send_log(40, args);
    Reflect.apply(this.cerror, this, args);
  }

  cerror(...args: any[]): void {
    console.error(...args);
  }
  warn(...args: any[]): void {
    this.send_log(30, args);
    Reflect.apply(this.cwarn, this, args);
  }
  cwarn(...args: any[]): void {
    console.warn(...args);
  }
  log(...args: any[]): void {
    this.send_log(20, args);
    Reflect.apply(this.clog, this, args);
  }
  clog(...args: any[]): void {
    console.log(...args);
  }

  debug(category: string, ...args: any[]): void {
    const arguments_ = [...args];
    if (this.debug_categories.includes(category)) {
      if (category !== 'network') this.send_log(10, arguments_);
      Reflect.apply(this.cdebug, this, args);
    }
  }
  cdebug(...args: any[]): void {
    console.debug(...args);
  }

  init(ignore_blacklist?: boolean): void {
    this.on_connection_progress('Initializing', '', 20);
    this.init_audio(ignore_blacklist);
    this.init_packet_handlers();
    this.init_keyboard();
    if (this.scale !== 1) {
      this.container.style.width = `${100 * this.scale}%`;
      this.container.style.height = `${100 * this.scale}%`;
      this.container.style.transform = `scale(${1 / this.scale})`;
      this.container.style.transformOrigin = 'top left';
    }
  }

  init_packet_handlers(): void {
    this.packet_handlers = {
      [PACKET_TYPES.control]: this._process_control.bind(this),
      [PACKET_TYPES.ack_file_chunk]: this._process_ack_file_chunk.bind(this),
      [PACKET_TYPES.bell]: this._process_bell.bind(this),
      [PACKET_TYPES.challenge]: this._process_challenge.bind(this),
      [PACKET_TYPES.clipboard_request]: this._process_clipboard_request.bind(this),
      [PACKET_TYPES.clipboard_token]: this._process_clipboard_token.bind(this),
      [PACKET_TYPES.close]: this._process_close.bind(this),
      [PACKET_TYPES.configure_override_redirect]:
        this._process_configure_override_redirect.bind(this),
      [PACKET_TYPES.cursor]: this._process_cursor.bind(this),
      [PACKET_TYPES.desktop_size]: this._process_desktop_size.bind(this),
      [PACKET_TYPES.disconnect]: this._process_disconnect.bind(this),
      [PACKET_TYPES.draw]: this._process_draw.bind(this),
      [PACKET_TYPES.encodings]: this._process_encodings.bind(this),
      [PACKET_TYPES.eos]: this._process_eos.bind(this),
      [PACKET_TYPES.error]: this._process_error.bind(this),
      [PACKET_TYPES.hello]: this._process_hello.bind(this),
      [PACKET_TYPES.info_response]: this._process_info_response.bind(this),
      [PACKET_TYPES.initiate_moveresize]: this._process_initiate_moveresize.bind(this),
      [PACKET_TYPES.lost_window]: this._process_lost_window.bind(this),
      [PACKET_TYPES.new_override_redirect]: this._process_new_override_redirect.bind(this),
      [PACKET_TYPES.new_tray]: this._process_new_tray.bind(this),
      [PACKET_TYPES.new_window]: this._process_new_window.bind(this),
      [PACKET_TYPES.notify_close]: this._process_notify_close.bind(this),
      [PACKET_TYPES.notify_show]: this._process_notify_show.bind(this),
      [PACKET_TYPES.open]: this._process_open.bind(this),
      [PACKET_TYPES.open_url]: this._process_open_url.bind(this),
      [PACKET_TYPES.ping]: this._process_ping.bind(this),
      [PACKET_TYPES.ping_echo]: this._process_ping_echo.bind(this),
      [PACKET_TYPES.pointer_position]: this._process_pointer_position.bind(this),
      [PACKET_TYPES.raise_window]: this._process_raise_window.bind(this),
      [PACKET_TYPES.send_file]: this._process_send_file.bind(this),
      [PACKET_TYPES.send_file_chunk]: this._process_send_file_chunk.bind(this),
      [PACKET_TYPES.set_clipboard_enabled]: this._process_set_clipboard_enabled.bind(this),
      [PACKET_TYPES.setting_change]: this._process_setting_change.bind(this),
      [PACKET_TYPES.sound_data]: this._process_sound_data.bind(this),
      [PACKET_TYPES.startup_complete]: this._process_startup_complete.bind(this),
      [PACKET_TYPES.window_icon]: this._process_window_icon.bind(this),
      [PACKET_TYPES.window_metadata]: this._process_window_metadata.bind(this),
      [PACKET_TYPES.window_move_resize]: this._process_window_move_resize.bind(this),
      [PACKET_TYPES.window_resized]: this._process_window_resized.bind(this),
    };
  }

  on_connection_progress(state: string, details: string, progress: number): void {
    this.clog(state, details);
  }

  callback_close(reason?: string): void {
    if (reason === undefined) reason = 'unknown reason';
    this.clog(`connection closed: ${reason}`);
  }

  connect(): void {
    let details = `${this.host}:${this.port}${this.path}`;
    if (this.ssl) details += ' with ssl';
    this.schedule_open_timer();
    this.on_connection_progress('Connecting to server', details, 30);
    if (this.encryption && !this.encryption_key) {
      this.disconnect('no key specified for encryption');
      return;
    }
    this.initialize_workers();
  }

  initialize_workers(): void {
    if (window.Worker) this.clog('we have webworker support');
    else this.clog('no webworker support at all.');

    if (this.webtransport) {
      this.protocol = new XpraWebTransportProtocol();
    } else if (WORKER) {
      this.protocol = new XpraProtocolWorkerHost();
    } else {
      this.protocol = new XpraProtocol();
    }
    this.open_protocol();

    this.decode_worker_timeout = false;
    if (!DECODE_WORKER) {
      this.supported_encodings = SAFE_ENCODINGS as unknown as string[];
      this.offscreen_api = false;
      this.decode_worker = null;
      return;
    }

    let decode_worker: Worker;
    if (this.offscreen_api) {
      this.offscreen_api =
        DECODE_WORKER && XpraOffscreenWorker && XpraOffscreenWorker.isAvailable(this.ssl);
    }
    if (this.offscreen_api) {
      this.clog('initializing offscreen decode worker');
      decode_worker = new Worker(new URL('./workers/offscreen.worker.ts', import.meta.url), {
        type: 'module',
      });
    } else {
      this.clog('initializing regular decode worker');
      decode_worker = new Worker(new URL('./workers/decode.worker.ts', import.meta.url), {
        type: 'module',
      });
    }
    decode_worker.addEventListener(
      'message',
      (e: MessageEvent) => {
        const data = e.data;
        if (data.draw) {
          this.do_process_draw(data.draw, data.start);
          return;
        }
        if (data.error) {
          const message = data.error;
          const packet = data.packet;
          const wid = packet[1];
          const width = packet[2];
          const height = packet[3];
          const coding = packet[6];
          const packet_sequence = packet[8];
          this.clog('decode error on ', coding, 'packet sequence', packet_sequence, ':', message);
          if (!this.offscreen_api) this.clog(' pixel data:', packet[7]);
          this.do_send_damage_sequence(packet_sequence, wid, width, height, -1, message);
          return;
        }
        switch (data.result) {
          case true: {
            const formats = [...data.formats] as string[];
            this.clog('we can decode using a worker:', decode_worker);
            if (this.decode_worker_timeout) {
              this.clog('but worker initialization took too long!');
              decode_worker.postMessage({ cmd: 'close' });
              this.decode_worker = null;
            } else {
              if (this.offscreen_api) this.set_encoding_option('video_max_size', [4096, 4096]);
              this.supported_encodings = formats;
              this.decode_worker = decode_worker;
            }
            break;
          }
          case false:
            this.clog(`we can't decode using a worker: ${data.errors}`);
            this.decode_worker = null;
            break;
          default:
            this.clog('client got unknown message from the decode worker');
            this.decode_worker = null;
        }
      },
      false,
    );
    decode_worker.postMessage({ cmd: 'check', encodings: this.check_encodings });
  }

  open_protocol(): void {
    this.protocol.set_packet_handler((packet: Packet) => this._route_packet(packet));
    let uri = '';
    if (this.webtransport) uri = 'https';
    else uri = this.ssl ? 'wss' : 'ws';
    uri += '://' + this.host;
    if (this.port) uri += `:${this.port}`;
    uri += this.path;
    this.uri = uri;
    this.on_connection_progress('Opening WebSocket connection', uri, 50);
    this.protocol.open(uri);
  }

  request_refresh(wid: number): void {
    this.send([
      PACKET_TYPES.buffer_refresh,
      wid,
      0,
      100,
      { 'refresh-now': true, batch: { reset: true } },
      {},
    ]);
  }

  redraw_windows(): void {
    for (const wid in this.id_to_window) this.request_redraw(this.id_to_window[wid]);
  }

  remove_windows(): void {
    for (const wid in this.id_to_window) {
      const win = this.id_to_window[wid];
      if (removeWindowListItem) removeWindowListItem(win.wid);
      win.destroy();
    }
    if (this.decode_worker) {
      this.decode_worker.postMessage({ cmd: 'close' });
      this.decode_worker = null;
    }
  }

  send_close_window(win: XpraWindow): void {
    this.send([PACKET_TYPES.close_window, win.wid]);
  }

  close_protocol(): void {
    this.connected = false;
    if (this.protocol) {
      this.protocol.close();
      this.protocol.terminate();
      this.protocol = null;
    }
  }

  clear_timers(): void {
    this.stop_info_timer();
    this.cancel_hello_timer();
    if (this.ping_timer) {
      clearInterval(this.ping_timer);
      this.ping_timer = null;
    }
    if (this.ping_timeout_timer) {
      clearTimeout(this.ping_timeout_timer);
      this.ping_timeout_timer = null;
    }
    if (this.ping_grace_timer) {
      clearTimeout(this.ping_grace_timer);
      this.ping_grace_timer = null;
    }
  }

  set_encoding(encoding: string): void {
    this.clog('encoding:', encoding);
    this.encoding = encoding;
  }
  set_encoding_option(option: string, value: any): void {
    this.encoding_options[option] = value;
  }

  _route_packet(packet: Packet): void {
    const packet_type = s(packet[0]);
    this.debug('network', 'received a', packet_type, 'packet');
    const fn = this.packet_handlers[packet_type];
    if (fn === undefined) {
      this.cerror('no packet handler for ', packet_type);
      this.clog(packet);
    } else fn(packet);
  }

  _screen_resized(_event: Event): void {
    if (!this.connected) return;
    if (
      this.container.clientWidth === this.desktop_width &&
      this.container.clientHeight === this.desktop_height
    )
      return;
    this.desktop_width = this.container.clientWidth;
    this.desktop_height = this.container.clientHeight;
    const dpi = this._get_DPI();
    this.send([
      PACKET_TYPES.configure_display,
      {
        'desktop-size': [this.desktop_width, this.desktop_height],
        monitors: this._get_monitors(),
        dpi: { x: dpi, y: dpi },
        vrefresh: this.vrefresh,
      },
    ]);
    for (const index in this.id_to_window) this.id_to_window[index].screen_resized();
    this.position_float_menu();
  }

  auto_fullscreen_desktop_window(): void {
    let desktop_windows = 0;
    for (const index in this.id_to_window) {
      if (this.id_to_window[index].is_desktop()) desktop_windows++;
    }
    for (const index in this.id_to_window) {
      const win = this.id_to_window[index];
      if (win.is_desktop()) {
        if (desktop_windows === 1) win.set_fullscreen(true);
        else win.set_fullscreen(false);
      }
    }
  }

  init_keyboard(): void {
    this.query_keyboard_map();
  }

  do_init_keyboard(): void {
    this.altgr_state = false;
    this.capture_keyboard = false;
    document.addEventListener('keydown', (e: KeyboardEvent) => {
      const preview_element = document.querySelector(WINDOW_PREVIEW_SELECTOR) as HTMLElement;
      if (e.code === 'Escape' && preview_element && preview_element.style.display !== 'none') {
        this.toggle_window_preview();
        return e.stopPropagation() || e.preventDefault();
      }
      if (e.code === 'Tab') {
        if (preview_element && preview_element.style.display !== 'none') {
          const carousel = (preview_element as any).__carousel as SimpleCarousel;
          if (carousel) {
            const number_slides = carousel.slideCount;
            const current_slide = carousel.slickCurrentSlide();
            let next_index = current_slide;
            next_index = e.shiftKey
              ? (current_slide - 1 + number_slides) % number_slides
              : (current_slide + 1) % number_slides;
            carousel.goTo(next_index, true);
          }
          return e.stopPropagation() || e.preventDefault();
        } else if (e.altKey) {
          this.toggle_window_preview((carousel: SimpleCarousel) => {
            const number_slides = carousel.slideCount;
            const current_slide = carousel.slickCurrentSlide();
            setTimeout(() => carousel.goTo((current_slide + 1) % number_slides, true), 10);
          });
          return e.stopPropagation() || e.preventDefault();
        }
      }
      const r = this._keyb_onkeydown(e);
      if (!r) e.preventDefault();
    });
    document.addEventListener('keyup', (e: KeyboardEvent) => {
      if (
        (e.code === 'Tab' || e.code.startsWith('Alt')) &&
        document.querySelector(WINDOW_PREVIEW_SELECTOR) &&
        (document.querySelector(WINDOW_PREVIEW_SELECTOR) as HTMLElement).style.display !== 'none'
      ) {
        if (e.code.startsWith('Alt')) this.toggle_window_preview();
        return e.stopPropagation() || e.preventDefault();
      }
      const r = this._keyb_onkeyup(e);
      if (!r) e.preventDefault();
    });
  }

  query_keyboard_map(): void {
    const keyboard = navigator.keyboard;
    this.keyboard_map = {};
    if (!navigator.keyboard) {
      this.do_init_keyboard();
      return;
    }
    keyboard!.getLayoutMap().then(
      (keyboardLayoutMap: KeyboardLayoutMap) => {
        for (const key of keyboardLayoutMap.keys()) {
          this.keyboard_map[key] = keyboardLayoutMap.get(key)!;
        }
        this.do_init_keyboard();
      },
      () => {
        this.cwarn('failed to get keyboard layout');
        this.do_init_keyboard();
      },
    );
    if (keyboard!.addEventListener)
      keyboard!.addEventListener('layoutchange', () => this.clog('keyboard layout has changed!'));
  }

  send_keymap(force?: boolean): void {
    const caps = this._get_keyboard_caps();
    if (force) caps.force = true;
    if (
      this.server_packet_types &&
      this.server_packet_types.includes(PACKET_TYPES.keyboard_config)
    ) {
      this.send([PACKET_TYPES.keyboard_config, caps]);
      return;
    }
    this.send(['keymap-changed', caps, force || false]);
  }

  _keyb_get_modifiers(event: KeyboardEvent | MouseEvent): string[] {
    return this.translate_modifiers(get_event_modifiers(event));
  }

  translate_modifiers(modifiers: string[]): string[] {
    let new_modifiers = modifiers;
    if (this.altgr_state) new_modifiers = patch_altgr(modifiers);
    return translate_modifiers(new_modifiers, this.swap_keys);
  }

  _check_browser_language(key_layout?: string | null): void {
    const now = performance.now();
    if (now < this.browser_language_change_embargo_time) return;
    let new_layout: string | undefined;
    if (key_layout) {
      new_layout = key_layout;
    } else {
      const l = getFirstBrowserLanguage();
      if (l && this.browser_language !== l) {
        this.browser_language = l;
        new_layout = getKeyboardLayout();
      } else {
        new_layout = this._get_keyboard_layout() || 'us';
      }
    }
    if (new_layout && this.key_layout !== new_layout) {
      this.key_layout = new_layout;
      this.send_keymap();
      this.browser_language_change_embargo_time = now + 1000;
    } else {
      this.browser_language_change_embargo_time = now + 100;
    }
  }

  _keyb_process(pressed: boolean, event: KeyboardEvent): boolean {
    if (this.server_readonly) return true;
    if (!this.capture_keyboard) return true;

    let keyname = event.code || '';
    const keycode = event.which || event.keyCode;
    if (keycode === 229) return true;
    let keystring = event.key || String.fromCharCode(keycode);
    let unpress_now = false;
    const dead = keystring.toLowerCase() === 'dead';
    if (dead && ((this.last_keycode_pressed !== keycode && !pressed) || pressed)) {
      pressed = true;
      unpress_now = true;
    }
    this.last_keycode_pressed = pressed ? keycode : 0;

    if (keycode === 144 && pressed) this.num_lock = !this.num_lock;

    let key_language: string | null = null;
    const map_string = this.keyboard_map[keyname];
    if (dead && map_string && map_string in DEAD_KEYS) {
      keyname = DEAD_KEYS[map_string];
      keystring = map_string;
    } else if (keyname in KEY_TO_NAME) {
      keyname = KEY_TO_NAME[keyname];
    } else if (keyname === '' && keystring in KEY_TO_NAME) {
      keyname = KEY_TO_NAME[keystring];
    } else if (keyname !== keystring && keystring in NUMPAD_TO_NAME) {
      keyname = NUMPAD_TO_NAME[keystring];
      this.num_lock = '0123456789.'.includes(keyname);
    } else if (keystring in CHAR_TO_NAME) {
      keyname = CHAR_TO_NAME[keystring];
      if (keyname.includes('_')) key_language = KEYSYM_TO_LAYOUT[keyname.split('_')[0]];
    } else {
      if (keycode in CHARCODE_TO_NAME) keyname = CHARCODE_TO_NAME[keycode];
      if (
        event.getModifierState &&
        event.getModifierState('Shift') &&
        keycode in CHARCODE_TO_NAME_SHIFTED
      ) {
        keyname = CHARCODE_TO_NAME_SHIFTED[keycode];
      }
    }

    this._check_browser_language(key_language);

    const DOM_KEY_LOCATION_RIGHT = 2;
    if (keyname.match('_L$') && event.location === DOM_KEY_LOCATION_RIGHT)
      keyname = keyname.replace('_L', '_R');

    if (
      keystring === 'AltGraph' ||
      (keyname === 'Alt_R' && (isWindows() || isMacOS())) ||
      (keyname === 'Alt_L' && isMacOS())
    ) {
      this.altgr_state = pressed;
      keyname = 'ISO_Level3_Shift';
      keystring = 'AltGraph';
    }

    const raw_modifiers = get_event_modifiers(event);
    const modifiers = this.translate_modifiers(raw_modifiers);
    const keyval = keycode;
    const group = 0;
    const shift = modifiers.includes('shift');
    const capslock = modifiers.includes('capslock');
    if ((capslock && shift) || (!capslock && !shift)) keystring = keystring.toLowerCase();
    const ostr = keystring;
    if (this.swap_keys) {
      if (keyname === 'Control_L') {
        keyname = 'Meta_L';
        keystring = 'meta';
      } else if (keyname === 'Meta_L') {
        keyname = 'Control_L';
        keystring = 'control';
      } else if (keyname === 'Control_R') {
        keyname = 'Meta_R';
        keystring = 'meta';
      } else if (keyname === 'Meta_R') {
        keyname = 'Control_R';
        keystring = 'control';
      }
    }
    if (pressed && isMacOS() && raw_modifiers.includes('Meta') && ostr !== 'meta')
      unpress_now = true;

    let allow_default = false;
    if (this.clipboard_enabled && this.clipboard_direction !== 'to-server') {
      let clipboard_modifier_keys = ['Control_L', 'Control_R', 'Shift_L', 'Shift_R'];
      let clipboard_modifier = 'Control';
      if (isMacOS()) {
        clipboard_modifier_keys = ['Meta_L', 'Meta_R', 'Shift_L', 'Shift_R'];
        clipboard_modifier = 'Meta';
      }
      if (clipboard_modifier_keys.includes(keyname)) allow_default = true;
      if (shift && keyname === 'Insert') allow_default = true;
      const is_clipboard_modifier_set = raw_modifiers.includes(clipboard_modifier);
      if (is_clipboard_modifier_set) {
        const l = keyname.toLowerCase();
        if (l === 'c' || l === 'x' || l === 'v') {
          allow_default = true;
          if (l === 'v')
            this.clipboard_delayed_event_time = performance.now() + CLIPBOARD_EVENT_DELAY;
        }
      }
    }

    const wid = this.focused_wid;
    let packet: Packet = [
      PACKET_TYPES.key_action,
      wid,
      keyname,
      pressed,
      modifiers,
      keyval,
      keystring,
      keycode,
      group,
    ];
    this.key_packets.push(packet);
    if (unpress_now) {
      packet = [
        PACKET_TYPES.key_action,
        wid,
        keyname,
        false,
        modifiers,
        keyval,
        keystring,
        keycode,
        group,
      ];
      this.key_packets.push(packet);
    }

    let delay = 0;
    const now = performance.now();
    if (this.clipboard_delayed_event_time > now) delay = this.clipboard_delayed_event_time - now;
    setTimeout(() => {
      while (this.key_packets.length > 0) {
        const kp = this.key_packets.shift()!;
        this.last_key_packet = kp;
        this.send(kp);
      }
    }, delay);
    if (keyname === 'F11') allow_default = true;
    return allow_default;
  }

  _keyb_onkeydown(event: KeyboardEvent): boolean {
    return this._keyb_process(true, event);
  }
  _keyb_onkeyup(event: KeyboardEvent): boolean {
    return this._keyb_process(false, event);
  }
  _get_keyboard_layout(): string {
    return this.keyboard_layout || getKeyboardLayout();
  }

  _get_keycodes(): number[][] {
    const keycodes: number[][] = [];
    for (const keycode in CHARCODE_TO_NAME) {
      const kc = Number.parseInt(keycode);
      keycodes.push([kc, CHARCODE_TO_NAME[keycode], kc, 0, 0]);
    }
    return keycodes;
  }

  _get_desktop_size(): number[] {
    return [this.desktop_width, this.desktop_height];
  }

  _get_DPI(): number {
    const dpi_div = document.querySelector('#dpi') as HTMLElement;
    if (dpi_div && dpi_div.offsetWidth > 0 && dpi_div.offsetHeight > 0) {
      return Math.round((dpi_div.offsetWidth + dpi_div.offsetHeight) / 2);
    }
    if ('deviceXDPI' in screen)
      return ((screen as any).systemXDPI + (screen as any).systemYDPI) / 2;
    return 96;
  }

  _get_screen_sizes(): any[] {
    const dpi = this._get_DPI();
    const screen_size = [this.container.clientWidth, this.container.clientHeight];
    const wmm = Math.round((screen_size[0] * 25.4) / dpi);
    const hmm = Math.round((screen_size[1] * 25.4) / dpi);
    const monitor = ['Canvas', 0, 0, screen_size[0], screen_size[1], wmm, hmm];
    let name = 'HTML';
    if ((navigator as any).userAgentData) {
      const brands = (navigator as any).userAgentData.brands;
      for (let i = 0; i < brands.length; i++) {
        const b = brands[i];
        const brand = b.brand;
        if (brand && !brand.startsWith('Not') && !brand.endsWith('Brand'))
          name = brand + ' ' + b.version;
      }
    }
    return [
      [
        name,
        screen_size[0],
        screen_size[1],
        wmm,
        hmm,
        [monitor],
        0,
        0,
        screen_size[0],
        screen_size[1],
      ],
    ];
  }

  _update_capabilities(appendobj: Record<string, any>): void {
    for (const attribute in appendobj) this.capabilities[attribute] = appendobj[attribute];
  }

  _check_server_echo(ping_sent_time: number): void {
    const last = this.server_ok;
    this.server_ok = this.last_ping_echoed_time >= ping_sent_time;
    if (last !== this.server_ok) {
      if (!this.server_ok) this.clog('server connection is not responding, drawing spinners...');
      else this.clog('server connection is OK');
      for (const index in this.id_to_window) this.id_to_window[index].set_spinner(this.server_ok);
    }
  }

  _check_echo_timeout(ping_time: number): void {
    if (this.reconnect_in_progress) return;
    if (this.last_ping_echoed_time > 0 && this.last_ping_echoed_time < ping_time) {
      if (this.reconnect && this.reconnect_attempt < this.reconnect_count) {
        this.warn('ping timeout - reconnecting');
        this.reconnect_attempt++;
        this.do_reconnect();
      } else {
        this.disconnect(`server ping timeout, waited ${this.PING_TIMEOUT}ms without a response`);
      }
    }
  }

  _emit_event(event_type: string): void {
    document.dispatchEvent(new Event(event_type, { bubbles: true, cancelable: true }));
  }
  emit_connection_lost(): void {
    this._emit_event('connection-lost');
  }
  emit_connection_established(): void {
    this._emit_event('connection-established');
  }

  _send_hello(counter = 0): void {
    this.decode_worker_timeout = counter >= 100;
    if (!DECODE_WORKER || this.decode_worker || this.decode_worker_timeout) {
      this.do_send_hello(null, null);
      return;
    }
    if (counter === 0) this.on_connection_progress('Waiting for decode worker', '', 70);
    setTimeout(() => this._send_hello(counter + 1), 100);
  }

  do_send_hello(challenge_response: string | null, client_salt: string | null): void {
    this.on_connection_progress('Sending handshake', '', 90);
    this._make_hello_base();
    if (this.passwords.length > 0 && !challenge_response) {
      this.capabilities.challenge = true;
      this.clog('sending partial hello');
    } else {
      this.clog('sending hello');
      this._make_hello();
    }
    if (challenge_response) {
      this._update_capabilities({ challenge_response });
      if (client_salt) this._update_capabilities({ challenge_client_salt: client_salt });
    }
    for (const key in this.capabilities) {
      if (key === undefined || key === null)
        throw new Error('invalid null or undefined key in hello packet data');
      const value = this.capabilities[key];
      if (value === undefined || value === null)
        throw new Error(`invalid null or undefined value for key ${key} in hello packet data`);
    }
    this.send([PACKET_TYPES.hello, this.capabilities]);
    this.schedule_hello_timer();
  }

  _make_hello_base(): void {
    this.desktop_width = this.container.clientWidth;
    this.desktop_height = this.container.clientHeight;
    this.capabilities = {};
    this._update_capabilities({
      version: VERSION,
      client_type: 'HTML5',
      display: this._get_display_caps(),
      build: this._get_build_caps(),
      platform: this._get_platform_caps(),
      'session-type': getSimpleUserAgentString(),
      'session-type.full': navigator.userAgent,
      username: this.username,
      uuid: this.uuid,
      argv: [window.location.href],
      share: this.sharing,
      steal: this.steal,
      'mouse.show': true,
      vrefresh: this.vrefresh,
      'file-chunks': FILE_CHUNKS_SIZE,
      'setting-change': true,
      'xdg-menu-update': true,
      'xdg-menu': true,
      control_commands: [
        'log',
        'redraw',
        'stop-audio',
        'toggle-keyboard',
        'toggle-float-menu',
        'toggle-window-preview',
      ],
    });
    this._update_capabilities(this._get_network_caps());
    if (this.encryption) {
      this.cipher_in_caps = this._get_cipher_caps();
      this._update_capabilities({ encryption: this.cipher_in_caps });
      this.protocol.set_cipher_in(this.cipher_in_caps, this.encryption_key);
    }
    if (this.start_new_session)
      this._update_capabilities({ 'start-new-session': this.start_new_session });
  }

  _make_hello(): void {
    this.desktop_width = this.container.clientWidth;
    this.desktop_height = this.container.clientHeight;
    this.key_layout = this._get_keyboard_layout();
    this._update_capabilities({
      auto_refresh_delay: 500,
      'metadata.supported': METADATA_SUPPORTED,
      encodings: {
        '': this.supported_encodings,
        core: this.supported_encodings,
        rgb_formats: this.RGB_FORMATS,
        'window-icon': ['png'],
        cursor: ['png'],
        packet: true,
      },
      encoding: this._get_encoding_caps(),
      audio: this._get_audio_caps(),
      clipboard: this._get_clipboard_caps(),
      pointer: this._get_pointer_caps(),
      file: this._get_file_caps(),
      wants: ['audio', 'packet-types'],
      windows: true,
      'window.pre-map': true,
      keyboard: true,
      screen_sizes: this._get_screen_sizes(),
      dpi: { x: this._get_DPI(), y: this._get_DPI() },
      notifications: { enabled: true },
      cursors: true,
      bell: true,
      system_tray: true,
      named_cursors: false,
    });
  }

  _get_display_caps(): Record<string, any> {
    return {
      'refresh-rate': this.vrefresh,
      desktop_size: [this.desktop_width, this.desktop_height],
      desktop_mode_size: [this.desktop_width, this.desktop_height],
      screen_sizes: this._get_screen_sizes(),
      monitors: this._get_monitors(),
    };
  }

  _get_monitors(): Map<number, any> {
    const m = new Map<number, any>();
    m.set(0, this._get_monitor());
    return m;
  }

  _get_monitor(): Record<string, any> {
    const dpi = this._get_DPI();
    const wmm = Math.round((this.desktop_width * 25.4) / dpi);
    const hmm = Math.round((this.desktop_height * 25.4) / dpi);
    return {
      geometry: [0, 0, this.desktop_width, this.desktop_height],
      primary: true,
      'refresh-rate': this.vrefresh,
      'width-mm': wmm,
      'height-mm': hmm,
      manufacturer: getOS(),
      model: getBrowserName(),
      workarea: [0, 0, this.desktop_width, this.desktop_height],
      name: 'Canvas',
    };
  }

  _get_file_caps(): Record<string, any> {
    return {
      enabled: true,
      printing: this.printing,
      'open-url': this.open_url,
      'size-limit': 32 * 1024 * 1024,
    };
  }

  _get_network_caps(): Record<string, any> {
    const digests = this._get_digests();
    return {
      digest: digests,
      'salt-digest': digests,
      compression_level: 1,
      rencodeplus: true,
      brotli: typeof (window as any).BrotliDecode === 'function',
      lz4: Boolean((window as any).lz4 && (window as any).lz4.decode),
      'bandwidth-limit': this.bandwidth_limit,
      'connection-data': getConnectionInfo(),
      network: { pings: 5 },
    };
  }

  _get_digests(): string[] {
    const digests = ['xor', 'keycloak', 'hmac+sha256'];
    if (typeof crypto.subtle !== 'undefined') {
      try {
        for (const hash of ['sha1', 'sha256', 'sha384', 'sha512']) digests.push('hmac+' + hash);
      } catch {
        this.cerror('Error probing crypto.subtle digests');
      }
    } else this.clog("cryptography library 'crypto.subtle' not found");
    return digests;
  }

  _get_cipher_caps(): Record<string, any> {
    const enc = this.encryption.split('-')[0];
    if (enc !== 'AES') throw `invalid encryption specified: '${enc}'`;
    const mode = this.encryption.split('-')[1] || 'CBC';
    return {
      cipher: enc,
      mode,
      iv: getSecureRandomString(16),
      key_salt: getSecureRandomBytes(64),
      key_size: 32,
      key_hash: 'SHA1',
      key_stretch_iterations: 1000,
      'padding.options': ['PKCS#7'],
      'always-pad': true,
      stream: false,
    };
  }

  _get_build_caps(): Record<string, any> {
    return { revision: REVISION, local_modifications: LOCAL_MODIFICATIONS, branch: BRANCH };
  }
  _get_platform_caps(): Record<string, any> {
    return {
      '': getPlatformName(),
      name: getPlatformName(),
      processor: getPlatformProcessor(),
      platform: navigator.appVersion,
    };
  }
  _get_audio_caps(): Record<string, any> {
    return { receive: true, send: true, decoders: Object.keys(this.audio_codecs) };
  }
  _get_keyboard_caps(): Record<string, any> {
    return { layout: this.key_layout, keycodes: this._get_keycodes() };
  }
  _get_pointer_caps(): Record<string, any> {
    return { double_click: {} };
  }

  _get_clipboard_caps(): Record<string, any> {
    let selections: string[];
    if (
      navigator.clipboard &&
      (navigator.clipboard as any).readText &&
      (navigator.clipboard as any).writeText
    ) {
      selections = ['CLIPBOARD'];
      this.log('using new navigator.clipboard');
    } else {
      selections = ['CLIPBOARD', 'PRIMARY'];
      this.log('legacy clipboard');
    }
    this.clipboard_targets = [this.clipboard_preferred_format];
    for (const target of ['text/html', 'UTF8_STRING', 'TEXT', 'STRING', 'text/plain']) {
      if (target !== this.clipboard_preferred_format) this.clipboard_targets.push(target);
    }
    if (CLIPBOARD_IMAGES && navigator.clipboard && Object.hasOwn(navigator.clipboard, 'write'))
      this.clipboard_targets.push('image/png');
    return {
      enabled: this.clipboard_enabled,
      want_targets: true,
      greedy: true,
      selections,
      'preferred-targets': this.clipboard_targets,
    };
  }

  _get_encoding_caps(): Record<string, any> {
    return this.encoding_options;
  }
  on_first_ui_event(): void {}

  _new_ui_event(): void {
    if (this.ui_events === 0) this.on_first_ui_event();
    this.ui_events++;
  }

  getMouse(e: PointerEvent): { x: number; y: number; button: number } {
    const windowIsLocked = Boolean(document.pointerLockElement);
    const rect = this.container.getBoundingClientRect();
    let mx = e.clientX - rect.left;
    let my = e.clientY - rect.top;
    if (windowIsLocked) {
      mx = e.movementX;
      my = e.movementY;
    }
    if (this.displayScale !== 1) {
      mx = Math.round(mx * this.displayScale);
      my = Math.round(my * this.displayScale);
    }
    if (isNaN(mx) || isNaN(my)) {
      if (!isNaN(this.last_mouse_x!) && !isNaN(this.last_mouse_y!)) {
        mx = this.last_mouse_x!;
        my = this.last_mouse_y!;
      } else {
        mx = 0;
        my = 0;
      }
    } else {
      if (windowIsLocked) {
        this.last_mouse_x! += mx;
        this.last_mouse_y! += my;
      }
      this.last_mouse_x = mx;
      this.last_mouse_y = my;
    }
    let mbutton = 0;
    if ('which' in e) mbutton = Math.max(0, e.which);
    else if ('button' in e) mbutton = Math.max(0, e.button) + 1;
    return { x: this.last_mouse_x!, y: this.last_mouse_y!, button: mbutton };
  }

  on_mousedown(e: PointerEvent, win?: XpraWindow): boolean {
    (window as any).__xpraTraceId = ((window as any).__xpraTraceId || 0) + 1;
    const traceId = (window as any).__xpraTraceId;
    (e as any).__xpraTraceId = traceId;
    console.log(`[XPRA-TRACE #${traceId}] T0 on_mousedown @ ${performance.now().toFixed(2)}ms`);
    this.mousedown_event = e;
    this.mouseup_event = null;
    this.do_window_mouse_click(e, win, true);
    return !win;
  }

  on_mouseup(e: PointerEvent, win?: XpraWindow): boolean {
    (window as any).__xpraTraceId = ((window as any).__xpraTraceId || 0) + 1;
    const traceId = (window as any).__xpraTraceId;
    (e as any).__xpraTraceId = traceId;
    console.log(`[XPRA-TRACE #${traceId}] T0 on_mouseup @ ${performance.now().toFixed(2)}ms`);
    this.mouseup_event = e;
    this.do_window_mouse_click(e, win, false);
    return !win;
  }

  on_mousemove(e: PointerEvent, win?: XpraWindow): boolean {
    if (this.mouse_grabbed) return true;
    if (this.server_readonly || !this.connected || (!win && this.server_is_shadow)) return !win;
    const mouse = this.getMouse(e);
    const x = Math.round(mouse.x);
    const y = Math.round(mouse.y);
    const modifiers = this._keyb_get_modifiers(e);
    const buttons: number[] = [];
    const coords = [x, y];
    let wid = 0;
    if (this.server_is_desktop) wid = 1;
    if (win) {
      wid = win.wid;
      const pos = win.get_internal_geometry();
      coords.push(Math.round(mouse.x - pos.x));
      coords.push(Math.round(mouse.y - pos.y));
      e.preventDefault();
    }
    this.send([PACKET_TYPES.pointer_position, wid, coords, modifiers, buttons]);
    return !win;
  }

  release_buttons(e?: PointerEvent, win?: XpraWindow): void {
    const mouse = e ? this.getMouse(e) : { x: 0, y: 0 };
    const x = Math.round(mouse.x);
    const y = Math.round(mouse.y);
    const modifiers = e ? this._keyb_get_modifiers(e) : 0;
    const pressed = false;
    const coords = [x, y];
    let wid = 0;
    if (win) {
      wid = win.wid;
      const pos = win.get_internal_geometry();
      coords.push(Math.round(mouse.x - pos.x));
      coords.push(Math.round(mouse.y - pos.y));
    }
    for (const button of this.buttons_pressed)
      this.send_button_action(wid, button, pressed, coords, modifiers);
  }

  do_window_mouse_click(e: PointerEvent, win: XpraWindow | undefined, pressed: boolean): void {
    const traceId = (e as any).__xpraTraceId;
    if (traceId)
      console.log(
        `[XPRA-TRACE #${traceId}] T1 do_window_mouse_click entry @ ${performance
          .now()
          .toFixed(2)}ms (pressed=${pressed})`,
      );
    if (win) e.preventDefault();
    if (
      this.server_readonly ||
      this.mouse_grabbed ||
      !this.connected ||
      (!win && this.server_is_shadow)
    )
      return;
    const target = e.target as HTMLElement;
    if (target.id === FLOAT_MENU_SELECTOR.slice(1) || target.closest(FLOAT_MENU_SELECTOR)) return;
    let send_delay = 0;
    if (this.clipboard_direction !== 'to-server' && this._poll_clipboard(e))
      send_delay = CLIPBOARD_EVENT_DELAY;
    const mouse = this.getMouse(e);
    const x = Math.round(mouse.x);
    const y = Math.round(mouse.y);
    const modifiers = this._keyb_get_modifiers(e);
    const coords = [x, y];
    let wid = 0;
    if (win) {
      wid = win.wid;
      const pos = win.get_internal_geometry();
      coords.push(Math.round(mouse.x - pos.x));
      coords.push(Math.round(mouse.y - pos.y));
    }
    if (wid > 0 && this.focused_wid !== wid) this.set_focus(win!);
    if ((window as any).cursor_lock && win && win.canvas) {
      const btn = document.getElementById('cursor-lock-button');
      if (btn) btn.classList.remove('icon-paused');
      win.canvas.requestPointerLock();
    }
    let button = mouse.button;
    const emulate_mod = (this.middle_emulation_modifier || '').toLowerCase();
    const modifier_active = emulate_mod && (e as any)[emulate_mod + 'Key'];
    if (modifier_active && button === 1) {
      button = this.middle_emulation_button || 2;
      const translated_mod = this.translate_modifiers([emulate_mod])[0];
      const mod_index = modifiers.indexOf(translated_mod);
      if (mod_index >= 0) modifiers.splice(mod_index, 1);
    }
    const lbe = this.last_button_event;
    if (lbe[0] === button && lbe[1] === pressed && lbe[2] === x && lbe[3] === y) return;
    this.last_button_event = [button, pressed, x, y];
    if (button === 4) button = 8;
    else if (button === 5) button = 9;
    const sendFn = (): void => {
      this.clipboard_delayed_event_time = performance.now() + CLIPBOARD_EVENT_DELAY;
      if (traceId)
        console.log(
          `[XPRA-TRACE #${traceId}] T2 sendFn invoked @ ${performance
            .now()
            .toFixed(2)}ms (send_delay=${send_delay}ms)`,
        );
      (this as any).__pendingTraceId = traceId;
      this.send_button_action(wid, button, pressed, coords, modifiers);
      (this as any).__pendingTraceId = undefined;
    };
    if (send_delay) setTimeout(sendFn, send_delay);
    else sendFn();
  }

  send_button_action(
    wid: number,
    button: number,
    pressed: boolean,
    coords: number[],
    modifiers: string[],
  ): void {
    const buttons: number[] = [];
    if (pressed) this.buttons_pressed.add(button);
    else this.buttons_pressed.delete(button);
    this.send([PACKET_TYPES.button_action, wid, button, pressed, coords, modifiers, buttons]);
  }

  detect_vertical_scroll_direction(e: WheelEvent): number {
    if (!e) return 0;
    let delta = 0;
    if ((e as any).wheelDelta) delta = (e as any).wheelDelta;
    else if (e.detail) delta = -(e.detail as number);
    if (!delta) return 0;
    return delta > 0 ? -1 : delta < 0 ? 1 : 0;
  }

  on_mousescroll(e: WheelEvent, win?: XpraWindow): boolean {
    if (
      this.server_readonly ||
      this.mouse_grabbed ||
      !this.connected ||
      (!win && this.server_is_shadow)
    )
      return false;
    const mouse = this.getMouse(e as unknown as PointerEvent);
    const x = Math.round(mouse.x);
    const y = Math.round(mouse.y);
    const modifiers = this._keyb_get_modifiers(e);
    const buttons: number[] = [];
    const coords = [x, y];
    let wid = 0;
    if (win) {
      wid = win.wid;
      const pos = win.get_internal_geometry();
      coords.push(Math.round(mouse.x - pos.x));
      coords.push(Math.round(mouse.y - pos.y));
    }
    const wheel = normalizeWheel(e);
    let px = Math.min(1200, wheel.pixelX);
    let py = Math.min(1200, wheel.pixelY);
    if (this.scroll_reverse_x) px = -px;
    if (
      this.scroll_reverse_y === true ||
      (this.scroll_reverse_y === 'auto' && this.detect_vertical_scroll_direction(e) < 0 && py > 0)
    )
      py = -py;
    const apx = Math.abs(px);
    const apy = Math.abs(py);
    if (this.server_precise_wheel) {
      if (apx > 0) {
        const bx = px >= 0 ? 7 : 6;
        this.send([
          PACKET_TYPES.wheel_motion,
          wid,
          bx,
          -Math.round((px * 1000) / 120),
          coords,
          modifiers,
          buttons,
        ]);
      }
      if (apy > 0) {
        const by = py >= 0 ? 5 : 4;
        this.send([
          PACKET_TYPES.wheel_motion,
          wid,
          by,
          -Math.round((py * 1000) / 120),
          coords,
          modifiers,
          buttons,
        ]);
      }
      return false;
    }
    if (apx >= 40 && apx <= 160) this.wheel_delta_x = px > 0 ? 120 : -120;
    else this.wheel_delta_x += px;
    if (apy >= 40 && apy <= 160) this.wheel_delta_y = py > 0 ? 120 : -120;
    else this.wheel_delta_y += py;
    let wx = Math.abs(this.wheel_delta_x);
    let wy = Math.abs(this.wheel_delta_y);
    const button_x = this.wheel_delta_x >= 0 ? 7 : 6;
    const button_y = this.wheel_delta_y >= 0 ? 5 : 4;
    while (wx >= 120) {
      wx -= 120;
      this.send([PACKET_TYPES.button_action, wid, button_x, true, coords, modifiers, buttons]);
      this.send([PACKET_TYPES.button_action, wid, button_x, false, coords, modifiers, buttons]);
    }
    while (wy >= 120) {
      wy -= 120;
      this.send([PACKET_TYPES.button_action, wid, button_y, true, coords, modifiers, buttons]);
      this.send([PACKET_TYPES.button_action, wid, button_y, false, coords, modifiers, buttons]);
    }
    this.wheel_delta_x = this.wheel_delta_x >= 0 ? wx : -wx;
    this.wheel_delta_y = this.wheel_delta_y >= 0 ? wy : -wy;
    e.preventDefault();
    return false;
  }

  init_clipboard(): void {
    if (!this.clipboard_enabled) return;
    window.addEventListener('paste', (e: ClipboardEvent) => {
      const clipboardData = ((e as any).originalEvent || e).clipboardData as DataTransfer;
      if (clipboardData && clipboardData.files && clipboardData.files.length > 0) {
        for (let i = 0; i < clipboardData.files.length; i++) {
          const f = clipboardData.files.item(i);
          if (f) this.send_file(f);
        }
        e.preventDefault();
        return;
      }
      const fmt = this.clipboard_preferred_format;
      if (
        (fmt === 'text/plain' || fmt === 'UTF8_STRING') &&
        navigator.clipboard &&
        (navigator.clipboard as any).readText
      ) {
        (navigator.clipboard as any).readText().then(
          (text: string) => {
            this.clipboard_buffer = text;
            this.send_clipboard_token(StringToUint8(text));
          },
          (err: Error) => this.cdebug('clipboard', 'paste event failed:', err),
        );
        return;
      }
      if (clipboardData) {
        const cb = clipboardData.getData(fmt);
        if (cb) {
          this.clipboard_buffer = cb;
          this.send_clipboard_token(StringToUint8(cb), [fmt]);
        }
      }
    });
    window.addEventListener('copy', () => {
      const cb = this.get_clipboard_buffer();
      const pb = document.querySelector(PASTEBOARD_SELECTOR) as HTMLInputElement;
      if (pb) {
        pb.value = cb;
        pb.select();
      }
      this.clipboard_pending = false;
    });
    window.addEventListener('cut', () => {
      const cb = this.get_clipboard_buffer();
      const pb = document.querySelector(PASTEBOARD_SELECTOR) as HTMLInputElement;
      if (pb) {
        pb.value = cb;
        pb.select();
      }
      this.clipboard_pending = false;
    });
    const screen = document.querySelector('#screen')!;
    screen.addEventListener('click', () => this.may_set_clipboard());
    screen.addEventListener('keypress', () => this.may_set_clipboard());
  }

  may_set_clipboard(_e?: Event): void {
    if (!this.clipboard_pending) return;
    let cb = this.get_clipboard_buffer();
    const dt = (this.get_clipboard_datatype() || '').toLowerCase();
    const is_text = dt.includes('text') || dt.includes('string');
    if (!is_text) cb = '';
    const pb = document.querySelector(PASTEBOARD_SELECTOR) as HTMLInputElement;
    if (pb) {
      pb.value = cb;
      pb.select();
    }
    let success = false;
    if (
      Object.hasOwn(window, 'clipboardData') &&
      Object.hasOwn((window as any).clipboardData, 'setData') &&
      typeof (window as any).clipboardData.setData === 'function'
    ) {
      try {
        (window as any).clipboardData.setData(dt, cb);
        success = true;
      } catch {
        success = false;
      }
    }
    if (!success && is_text) success = document.execCommand('copy');
    if (success) {
      this.clipboard_buffer = cb;
      this.clipboard_pending = false;
    }
  }

  _poll_clipboard(e: Event): boolean {
    if (!this.clipboard_poll || this.clipboard_pending) return false;
    this.read_clipboard(e);
    return false;
  }

  read_clipboard(e: Event): boolean {
    if (this.clipboard_enabled === false) return false;
    if (navigator.clipboard && (navigator.clipboard as any).clipboardData) {
      this.read_clipboard_data();
      return false;
    }
    if (navigator.clipboard && (navigator.clipboard as any).readText) {
      this.read_clipboard_text();
      return false;
    }
    const cd = ((e as any).originalEvent || e).clipboardData as DataTransfer;
    if (!cd) return false;
    const raw = cd.getData('text/plain');
    if (raw === null || raw === this.clipboard_buffer) return false;
    this.clipboard_buffer = raw;
    this.send_clipboard_token(raw, ['text/plain']);
    this.clipboard_delayed_event_time = performance.now() + CLIPBOARD_EVENT_DELAY;
    return true;
  }

  read_clipboard_data(): void {
    if (this.clipboard_enabled === false) return;
    (navigator.clipboard as any).clipboardData.read('text/html').then(
      (text: string) => {
        if (!text) {
          this.read_clipboard_text();
          return;
        }
        if (text !== this.clipboard_buffer) {
          this.clipboard_buffer = text;
          this.send_clipboard_token(text, ['text/html']);
          this.clipboard_delayed_event_time = performance.now() + CLIPBOARD_EVENT_DELAY;
        }
        this.clipboard_pending = false;
      },
      () => {
        this.clipboard_pending = false;
      },
    );
  }

  read_clipboard_text(): void {
    if (this.clipboard_enabled === false) return;
    (navigator.clipboard as any).readText().then(
      (text: string) => {
        if (text !== this.clipboard_buffer) {
          this.clipboard_buffer = text;
          this.send_clipboard_token(text);
          this.clipboard_delayed_event_time = performance.now() + CLIPBOARD_EVENT_DELAY;
        }
        this.clipboard_pending = false;
      },
      () => {
        this.clipboard_pending = false;
      },
    );
  }

  set_focus(win: XpraWindow): void {
    if (!win || this.server_readonly || !this.connected) return;
    if (win.override_redirect || win.tray) return;
    if (win.minimized) win.toggle_minimized();
    let modal = false;
    for (const idx in this.id_to_window) modal = modal || !!this.id_to_window[idx].metadata.modal;
    if (modal && !win.metadata.modal) return;
    const wid = win.wid;
    if (this.focused_wid === wid) return;
    const top_layer = Object.keys(this.id_to_window).length;
    const old_layer = win.stacking_layer;
    const had = this.focused_wid;
    this.focused_wid = wid;
    this.capture_keyboard = true;
    this.send([PACKET_TYPES.focus, wid, []]);
    for (const idx in this.id_to_window) {
      const iwin = this.id_to_window[idx];
      iwin.focused = iwin.wid === wid;
      if (iwin.focused) {
        iwin.stacking_layer = top_layer;
        this.send_configure_window(iwin, { focused: true }, true);
      } else {
        if (iwin.stacking_layer > old_layer) iwin.stacking_layer--;
        if (had === Number(idx)) this.send_configure_window(iwin, { focused: false }, true);
      }
      iwin.updateFocus();
      iwin.update_zindex();
    }
  }

  toggle_window_preview(init_callback?: (carousel: SimpleCarousel) => void): void {
    const preview_element = document.querySelector(WINDOW_PREVIEW_SELECTOR) as HTMLElement;
    if (!preview_element) return;
    const handleBlur = (e: Event): void => {
      if (!preview_element || preview_element.style.display === 'none') return;
      const t = e.target as HTMLElement;
      if (t.id === WINDOW_PREVIEW_SELECTOR.slice(1)) return;
      if (t.closest(WINDOW_PREVIEW_SELECTOR)) return;
      if (t.classList.contains('window-list-button')) return;
      this.toggle_window_preview();
    };
    let carousel = (preview_element as any).__carousel as SimpleCarousel | undefined;
    if (preview_element.style.display !== 'none' && preview_element.style.visibility !== 'hidden') {
      if (carousel) {
        const cur = carousel.slickCurrentSlide();
        const item = carousel.slides[cur];
        if (item) {
          const wid = item.dataset.wid;
          const win = this.id_to_window[wid!];
          if (win && win.minimized) win.focus();
        }
      }
      preview_element.innerHTML = '';
      if (carousel) {
        carousel.unslick();
        delete (preview_element as any).__carousel;
      }
      preview_element.style.display = 'none';
      window.removeEventListener('click', handleBlur);
      window.removeEventListener('contextmenu', handleBlur);
      return;
    }
    preview_element.innerHTML = '';
    const windows_sorted = Object.values(this.id_to_window).filter((w) => !w.is_desktop());
    if (windows_sorted.length === 0) return;
    preview_element.style.width = `${200 * Math.min(4, windows_sorted.length)}px`;
    windows_sorted.sort((a, b) => b.stacking_layer - a.stacking_layer);
    for (const win of windows_sorted) {
      const c = document.createElement('div');
      c.dataset.wid = String(win.wid);
      c.className = 'window-preview-item-container';
      const t = document.createElement('div');
      t.className = 'window-preview-item-text';
      t.textContent = win.title;
      const img = document.createElement('img');
      img.className = 'window-preview-item-img';
      if (win.canvas) img.src = win.canvas.toDataURL('image/png');
      c.append(t);
      c.append(img);
      preview_element.append(c);
    }
    preview_element.style.display = '';
    carousel = new SimpleCarousel(preview_element);
    (preview_element as any).__carousel = carousel;
    carousel.on('init', (_e, c) => {
      if (init_callback) init_callback(c);
    });
    carousel.on('afterChange', (_e, c, cs) => {
      const s = c.slides[cs];
      if (s) {
        const wid = s.dataset.wid;
        const win = this.id_to_window[wid!];
        if (win && !win.minimized) win.focus();
      }
    });
    carousel.initSlides();
    window.addEventListener('click', handleBlur);
    window.addEventListener('contextmenu', handleBlur);
  }

  on_open(): void {}

  _process_open(): void {
    this.cancel_open_timer();
    this.on_connection_progress('WebSocket connection established', '', 60);
    this._send_hello();
    this.on_open();
  }

  schedule_open_timer(): void {
    this.cancel_open_timer();
    this.open_timer = setTimeout(() => {
      if (this.reconnect || this.reconnect_attempt < this.reconnect_count) {
        this.close_protocol();
        this.reconnect_attempt++;
        this.do_reconnect();
      } else {
        this.disconnect_reason = 'failed to open connection';
        this.close();
      }
    }, this.OPEN_TIMEOUT);
  }

  cancel_open_timer(): void {
    if (this.open_timer) {
      clearTimeout(this.open_timer);
      this.open_timer = null;
    }
  }
  schedule_hello_timer(): void {
    this.cancel_hello_timer();
    this.hello_timer = setTimeout(() => {
      this.disconnect_reason = 'Did not receive hello before timeout reached, not an Xpra server?';
      this.close();
    }, this.HELLO_TIMEOUT);
  }
  cancel_hello_timer(): void {
    if (this.hello_timer) {
      clearTimeout(this.hello_timer);
      this.hello_timer = null;
    }
  }

  _process_error(packet: Packet): void {
    const code = Number.parseInt(packet[2]);
    let reconnect = this.reconnect || this.reconnect_attempt < this.reconnect_count;
    if (reconnect && [0, 1006, 1008, 1010, 1014, 1015].includes(code)) reconnect = this.connected;
    if (this.reconnect_in_progress) return;
    this.packet_disconnect_reason(packet);
    this.close_audio();
    if (!reconnect) this.close();
  }

  packet_disconnect_reason(packet: Packet): void {
    if (!this.disconnect_reason && packet[1]) {
      const code = packet[2];
      if (!this.connected && [0, 1006, 1008, 1010, 1014, 1015].includes(code)) {
        this.disconnect_reason = 'connection failed, invalid address?';
      } else {
        this.disconnect_reason = packet[1];
        for (let i = 2; i < packet.length && packet[i]; i++)
          this.disconnect_reason += '\n' + packet[i];
      }
    }
  }

  do_reconnect(): void {
    this.reconnect_in_progress = true;
    setTimeout(() => {
      try {
        this.remove_windows();
        this.close_audio();
        this.cancel_all_files();
        this.clear_timers();
        this.init_state();
        this.close_protocol();
        this.emit_connection_lost();
        this.connect();
      } finally {
        this.reconnect_in_progress = false;
      }
    }, this.reconnect_delay);
  }

  _process_close(packet: Packet): void {
    if (this.reconnect_in_progress) return;
    this.packet_disconnect_reason(packet);
    if (this.reconnect && this.reconnect_attempt < this.reconnect_count) {
      this.emit_connection_lost();
      this.close_protocol();
      this.reconnect_attempt++;
      this.do_reconnect();
    } else {
      this.close();
    }
  }

  disconnect(reason?: string): void {
    this.disconnect_reason = reason || 'unknown';
    this.close();
  }

  close(): void {
    if (this.reconnect_in_progress) return;
    this.cancel_open_timer();
    this.cancel_hello_timer();
    this.cancel_all_files();
    this.emit_connection_lost();
    this.remove_windows();
    this.close_audio();
    this.clear_timers();
    this.close_protocol();
    this.callback_close(this.disconnect_reason!);
  }

  _process_disconnect(packet: Packet): void {
    if (this.reconnect_in_progress) return;
    this.packet_disconnect_reason(packet);
    this.close();
    this.callback_close(this.disconnect_reason!);
  }

  _process_startup_complete(_packet: Packet): void {
    this.log('startup complete');
    this.emit_connection_established();
  }

  _connection_change(_e?: Event): void {
    const ci = getConnectionInfo();
    if (ci && this.server_connection_data) this.send([PACKET_TYPES.connection_data, ci]);
  }

  _process_hello(packet: Packet): void {
    this.cancel_open_timer();
    this.cancel_hello_timer();
    const hello = packet[1] as Record<string, any>;
    if (!hello.rencodeplus)
      throw "no common packet encoders, 'rencodeplus' is required by this client";
    this.session_name = hello.session_name;
    const tel = document.querySelector('title');
    if (tel) tel.textContent = this.session_name!;
    this.server_display = hello.display || '';
    this.server_platform = hello.platform || '';
    this.server_remote_logging = hello['remote-logging.multi-line'];
    if (this.encryption) {
      this.cipher_out_caps = hello.encryption;
      this.protocol.set_cipher_out(this.cipher_out_caps, this.encryption_key);
    }
    const version = s(hello.version);
    try {
      const vno = version.split('.').map((x) => Number.parseInt(x));
      if (vno[0] <= 0 && vno[1] < 10) {
        this.disconnect(`unsupported version: ${version}`);
        this.close();
        return;
      }
    } catch {
      this.disconnect(`error parsing version number '${version}'`);
      this.close();
      return;
    }
    this._process_modifier_keycodes(hello.modifier_keycodes || {});
    this._process_modifier_keynames(hello['modifiers-keynames'] || {});
    this._process_audio_caps(hello.audio || {});
    if (SHOW_START_MENU) {
      this.xdg_menu = hello['xdg-menu'];
      if (this.xdg_menu) this.process_xdg_menu();
    }
    if (!hello['client-shutdown']) {
      const e = document.querySelector('#shutdown_menu_entry') as HTMLElement;
      if (e) e.style.display = 'none';
    }
    if (!this.file_transfer || (!hello['file-transfer'] && (!hello.file || !hello.file.enabled))) {
      const u = document.querySelector('#upload_menu_entry') as HTMLElement;
      const d = document.querySelector('#download_menu_entry') as HTMLElement;
      if (u) u.style.display = 'none';
      if (d) d.style.display = 'none';
    }
    this.server_packet_types = hello['packet-types'];
    this.server_is_desktop = Boolean(hello.desktop);
    this.server_is_shadow = Boolean(hello.shadow);
    this.server_readonly = Boolean(hello.readonly);
    if (this.server_is_desktop || this.server_is_shadow) document.body.classList.add('desktop');
    this.server_resize_exact = hello.resize_exact || false;
    this.server_screen_sizes = hello['screen-sizes'] || [];
    this.server_precise_wheel = hello['wheel.precise'] || false;
    this.remote_open_files = Boolean(hello['open-files']);
    this.remote_file_transfer = Boolean(hello['file-transfer']) || Boolean(hello.file);
    this.remote_printing = Boolean(hello.printing) || Boolean(hello.printer);
    if (this.remote_printing && this.printing)
      this.send([
        PACKET_TYPES.printers,
        {
          'HTML5 client': {
            'printer-info': 'Print to PDF in client browser',
            'printer-make-and-model': 'HTML5 client version',
            mimetypes: ['application/pdf'],
          },
        },
      ]);
    this.server_connection_data = hello['connection-data'];
    if (Object.hasOwn(navigator, 'connection')) {
      (navigator as any).connection.addEventListener('change', (e: Event) =>
        this._connection_change(e),
      );
      this._connection_change();
    }
    this.clipboard_enabled = Boolean(hello.clipboard || false);
    this.remote_file_size_limit = hello['max-file-size'];
    this.remote_file_chunks = Math.max(
      0,
      Math.min(this.remote_file_size_limit, hello['file-chunks'] || 0),
    );
    this._send_ping();
    this.ping_timer = setInterval(() => this._send_ping(), this.PING_FREQUENCY);
    this.reconnect_attempt = 0;
    this.start_new_session = null;
    this.on_connection_progress('Session started', '', 100);
    this.on_connect();
    this.connected = true;
    this.send_keymap(true);
  }

  _process_control(packet: Packet): void {
    const action = packet[1] as string;
    if (action === 'log') this.clog('log action:', packet);
    else if (action === 'redraw') this.redraw_windows();
    else if (action === 'stop-audio') this.close_audio();
    else if (action === 'toggle-keyboard' && typeof (window as any).toggle_keyboard === 'function')
      (window as any).toggle_keyboard();
    else if (
      action === 'toggle-float-menu' &&
      typeof (window as any).toggle_float_menu === 'function'
    )
      (window as any).toggle_float_menu();
    else if (
      action === 'toggle-window-preview' &&
      typeof (window as any).toggle_window_preview === 'function'
    )
      (window as any).toggle_window_preview();
    else this.cerror('unhandled control action:', action);
  }

  _process_modifier_keycodes(mk: Record<string, any[]>): void {
    parse_modifiers(mk);
  }
  _process_modifier_keynames(mk: Record<string, string[]>): void {
    parse_server_modifiers(mk);
  }

  _process_audio_caps(audio_caps: Record<string, any>): void {
    if (!this.audio_enabled) {
      this.on_audio_state_change('disabled', '');
      return;
    }
    if (!audio_caps.send) {
      this.audio_enabled = false;
      this.on_audio_state_change('disabled', 'server does not support speaker forwarding');
      return;
    }
    this.server_audio_codecs = audio_caps.encoders;
    if (!this.server_audio_codecs) {
      this.audio_enabled = false;
      this.on_audio_state_change('disabled', 'audio codecs missing on the server');
      return;
    }
    if (!this.server_audio_codecs.includes(this.audio_codec)) {
      this.audio_codec = null;
      for (const codec of MediaSourceConstants.PREFERRED_CODEC_ORDER) {
        if (codec in this.audio_codecs && this.server_audio_codecs.includes(codec)) {
          this.audio_framework = this.mediasource_codecs[codec] ? 'mediasource' : 'aurora';
          this.audio_codec = codec;
          break;
        }
      }
      if (!this.audio_codec) {
        this.audio_enabled = false;
        this.on_audio_state_change('disabled', 'no matching audio codec');
        return;
      }
    }
    if (this.audio_enabled && !isFirefox()) this._sound_start_receiving();
  }

  _process_encodings(packet: Packet): void {
    this.log('update encodings:', Object.keys(packet[1]));
  }

  process_xdg_menu(): void {
    const startmenu = document.querySelector('#startmenu');
    if (!startmenu) return;
    startmenu.innerHTML = '';
    for (const key in this.xdg_menu) {
      const cat = this.xdg_menu[key];
      const li = document.createElement('li');
      li.className = '-hasSubmenu';
      const dl = document.createElement('div');
      dl.className = 'menu-divleft';
      dl.append(this.xdg_image(cat.IconData, cat.IconType));
      const a = document.createElement('a');
      a.append(dl);
      a.append(document.createTextNode(cat.Name));
      a.href = '#';
      li.append(a);
      const ul = document.createElement('ul');
      a.addEventListener('mouseenter', function (this: HTMLElement) {
        (this.parentElement!.childNodes[1] as HTMLElement).className = '-visible';
      });
      a.addEventListener('mouseleave', function (this: HTMLElement) {
        (this.parentElement!.childNodes[1] as HTMLElement).className = '';
      });
      const entries = cat.Entries;
      for (const ek in entries) {
        const entry = entries[ek];
        const li2 = document.createElement('li');
        const a2 = document.createElement('a');
        let ename = trimString(entry.Name, 15);
        let cmd = '';
        if (entry.Exec) cmd = entry.Exec.replace(/%[FUfu]/g, '');
        const dl2 = document.createElement('div');
        dl2.className = 'menu-divleft';
        dl2.append(this.xdg_image(entry.IconData, entry.IconType));
        const td = document.createElement('div');
        td.append(document.createTextNode(ename));
        td.className = 'menu-content-left';
        dl2.append(td);
        a2.append(dl2);
        a2.title = cmd;
        a2.addEventListener('click', () => {
          this.start_command(a2.innerText, a2.title, 'False');
          const m = document.querySelector('#menu_list');
          if (m) m.className = '-hide';
        });
        li2.append(a2);
        ul.append(li2);
      }
      li.append(ul);
      startmenu.append(li);
    }
    if (Object.keys(this.xdg_menu).length === 0)
      (startmenu as HTMLElement).style.boxShadow = 'none';
  }

  _process_setting_change(packet: Packet): void {
    const setting = packet[1] as string;
    const value = packet[2];
    if ((setting === 'xdg-menu' || setting === 'menu') && SHOW_START_MENU) {
      this.xdg_menu = value;
      if (this.xdg_menu) {
        this.process_xdg_menu();
        const e = document.querySelector('#startmenuentry') as HTMLElement;
        if (e) e.style.display = '';
      }
    } else if (setting === 'session_name') {
      this.session_name = value;
      const tel = document.querySelector('title');
      if (tel) tel.textContent = value;
    } else if (setting === 'capture_keyboard') {
      this.capture_keyboard = Boolean(value);
    }
  }

  xdg_image(icon_data: any, icon_type: string): HTMLImageElement {
    const img = new Image();
    if (typeof icon_data !== 'undefined') {
      const it = icon_type === 'svg' ? 'image/svg+xml' : 'image/' + icon_type;
      img.src = 'data:' + it + ';base64,' + ArrayBufferToBase64(icon_data);
    }
    img.className = 'menu-content-left';
    img.height = 24;
    img.width = 24;
    return img;
  }

  on_connect(): void {}

  _process_challenge(packet: Packet): void {
    this.cancel_open_timer();
    this.cancel_hello_timer();
    if (this.encryption) {
      if (packet.length >= 3) {
        this.cipher_out_caps = packet[2];
        this.protocol.set_cipher_out(this.cipher_out_caps, this.encryption_key);
      } else {
        this.disconnect('challenge does not contain encryption details to use for the response');
        return;
      }
    }
    const digest = packet[3] as string;
    const server_salt = Uint8ToString(packet[1]);
    const salt_digest = (packet[4] as string) || 'xor';
    const prompt = ((packet[5] as string) || 'password').replace(/[^\d+,. /:a-z]/gi, '');
    const call = (password: string | null): void => {
      if (!password) {
        this.disconnect('password prompt cancelled');
        return;
      }
      this.do_process_challenge(digest, server_salt, salt_digest, password);
    };
    if (this.passwords.length > 0) {
      if (!this.is_digest_safe(digest)) {
        this.disconnect('refusing to send a password over an insecure connection');
        return;
      }
      call(this.passwords.shift()!);
      return;
    }
    if (digest.startsWith('keycloak') && this.keycloak_prompt_fn) {
      this.keycloak_prompt_fn(server_salt, call);
      return;
    }
    if (this.password_prompt_fn && this.is_digest_safe(digest)) {
      this.password_prompt_fn(`The server at ${this.host}:${this.port} requires a ${prompt}`, call);
      return;
    }
    this.disconnect('No password specified for authentication challenge');
  }

  is_digest_safe(digest: string): boolean {
    return (
      digest !== 'xor' || !!this.ssl || !!this.encryption || this.insecure || isSafeHost(this.host!)
    );
  }

  do_process_challenge(
    digest: string,
    server_salt: string,
    salt_digest: string,
    password: string,
  ): void {
    let l = server_salt.length;
    if (!this.is_digest_safe(digest)) {
      this.disconnect('refusing to use xor without encryption');
      return;
    }
    if (salt_digest === 'xor') {
      if (l < 16 || l > 256) {
        this.disconnect(`invalid server salt length:${l}`);
        return;
      }
    } else l = 32;
    const challenge_digest = digest.startsWith('keycloak') ? 'xor' : digest;
    const client_salt = getSecureRandomString(l);
    gendigest(salt_digest, client_salt, server_salt)
      .then((salt: any) => {
        const hex_salt = convertToHex(u8(salt));
        if (challenge_digest === 'xor') {
          this.do_send_hello(xor(password, hex_salt), client_salt);
          return;
        }
        gendigest(challenge_digest, password, hex_salt)
          .then((cr: any) => this.do_send_hello(convertToHex(cr), client_salt))
          .catch((err: Error) => {
            this.cerror('challenge digest error', err);
            this.disconnect('failed to generate challenge response ' + err);
          });
      })
      .catch((err: Error) => {
        this.cerror('salt digest error', err);
        this.disconnect('failed to generate challenge response ' + err);
      });
  }

  _send_ping(): void {
    if (this.reconnect_in_progress || !this.connected) return;
    const now_ms = Math.ceil(performance.now());
    this.send([PACKET_TYPES.ping, now_ms]);
    this.ping_timeout_timer = setTimeout(() => this._check_echo_timeout(now_ms), this.PING_TIMEOUT);
    this.ping_grace_timer = setTimeout(() => this._check_server_echo(now_ms), 2000);
  }

  _process_ping(packet: Packet): void {
    let echotime = packet[1] as number;
    if (packet.length > 2) echotime = packet[2] as number;
    let sid = '';
    if (packet.length >= 4) sid = packet[3] as string;
    this.last_ping_local_time = Date.now();
    this.send([PACKET_TYPES.ping_echo, echotime, 0, 0, 0, 0, sid]);
  }

  _process_ping_echo(packet: Packet): void {
    this.last_ping_echoed_time = packet[1] as number;
    const l1 = packet[2] as number;
    const l2 = packet[3] as number;
    const l3 = packet[4] as number;
    this.client_ping_latency = packet[5] as number;
    this.server_ping_latency = Math.ceil(performance.now()) - this.last_ping_echoed_time;
    this.server_load = [l1 / 1000, l2 / 1000, l3 / 1000];
    this._check_server_echo(0);
  }

  start_info_timer(): void {
    if (this.info_timer) return;
    this.info_timer = setInterval(() => {
      if (this.info_timer) this.send_info_request();
    }, this.INFO_FREQUENCY);
  }

  send_info_request(): void {
    if (!this.info_request_pending) {
      this.send([PACKET_TYPES.info_request, [this.uuid], [], []]);
      this.info_request_pending = true;
    }
  }

  _process_info_response(packet: Packet): void {
    this.info_request_pending = false;
    this.server_last_info = packet[1] as Record<string, any>;
    document.dispatchEvent(new CustomEvent('info-response', { detail: this.server_last_info }));
  }

  stop_info_timer(): void {
    if (this.info_timer) {
      clearInterval(this.info_timer);
      this.info_timer = null;
      this.info_request_pending = false;
    }
  }

  position_float_menu(): void {
    const fe = document.querySelector(FLOAT_MENU_SELECTOR) as HTMLElement;
    const sc = document.querySelector('#screen') as HTMLElement;
    if (!fe || !sc) return;
    const th = fe.offsetHeight;
    const tw = fe.offsetWidth;
    const sw = sc.offsetWidth;
    const sh = sc.offsetHeight;
    let left = 0;
    let top = 0;
    if (this.toolbar_position === 'custom') {
      const r = fe.getBoundingClientRect();
      left = r.left;
      top = r.top;
    } else if (this.toolbar_position === 'top-left') {
      left = 0;
      top = 0;
    } else if (this.toolbar_position === 'top') {
      left = sw / 2 - tw / 2;
      top = 0;
    } else if (this.toolbar_position === 'top-right') {
      left = sw - tw - 100;
      top = 0;
    } else if (this.toolbar_position === 'novnc') {
      left = 0;
      top = sh / 2 - th / 2 - 100;
    }
    fe.style.left = left + 'px';
    fe.style.top = top + 'px';
  }

  _process_new_tray(packet: Packet): void {
    const wid = packet[1] as number;
    const metadata = packet[4] as Record<string, any>;
    const mydiv = document.createElement('div');
    mydiv.id = String(wid);
    const mycanvas = document.createElement('canvas');
    mydiv.append(mycanvas);
    const ft = document.querySelector('#float_tray');
    const fm = document.querySelector(FLOAT_MENU_SELECTOR) as HTMLElement;
    if (!ft || !fm) return;
    const fsize = (window as any).float_menu_item_size || 24;
    const fpad = (window as any).float_menu_padding || 5;
    fm.style.width = (parseFloat(fm.style.width) || 0) + fsize - fpad + 5 + 'px';
    mydiv.style.backgroundColor = 'white';
    ft.append(mydiv);
    mycanvas.width = fsize;
    mycanvas.height = fsize;
    this.id_to_window[wid] = new XpraWindow(
      this,
      wid,
      0,
      0,
      fsize,
      fsize,
      metadata,
      false,
      true,
      {},
      () => this.cdebug('tray', 'tray geometry changed'),
      (ev: PointerEvent, w: XpraWindow) => this.on_mousemove(ev, w),
      (ev: PointerEvent, w: XpraWindow) => this.on_mousedown(ev, w),
      (ev: PointerEvent, w: XpraWindow) => this.on_mouseup(ev, w),
      (ev: WheelEvent, w: XpraWindow) => this.on_mousescroll(ev, w),
      () => this.cdebug('tray', 'set focus ignored'),
      () => this.cdebug('tray', 'close ignored'),
      this.scale,
    );
    this.send_tray_configure(wid);
  }

  send_tray_configure(wid: number): void {
    const div = document.getElementById(String(wid));
    if (!div) return;
    const r = div.getBoundingClientRect();
    const s = (window as any).float_menu_item_size || 24;
    this.send([
      PACKET_TYPES.configure_window,
      Number(wid),
      Math.round(r.left),
      Math.round(r.top),
      s,
      s,
      {},
    ]);
  }

  reconfigure_all_trays(): void {
    const fm = document.querySelector(FLOAT_MENU_SELECTOR) as HTMLElement;
    const fsize = (window as any).float_menu_item_size || 24;
    const fpad = (window as any).float_menu_padding || 5;
    let fcount = (window as any).float_menu_item_count || 1;
    let fw = fsize * fcount + fpad;
    for (const twid in this.id_to_window) {
      const w = this.id_to_window[twid];
      if (w && w.tray) {
        fw += fsize;
        this.send_tray_configure(Number(twid));
      }
    }
    if (fm && fm.offsetWidth > 0) {
      fm.style.width = fw + 'px';
      this.position_float_menu();
    }
  }

  suspend(): void {
    const opts = { batch: { reset: true, delay: 1000, locked: true, always: true } };
    this.send_control_refresh(1, opts);
    for (const idx in this.id_to_window) this.id_to_window[idx].suspend();
  }

  resume(): void {
    for (const idx in this.id_to_window) this.id_to_window[idx].resume();
    this.send_control_refresh(100, { batch: { reset: true }, 'refresh-now': true });
    this.redraw_windows();
  }

  send_control_refresh(quality: number, options: Record<string, any>): void {
    this.send([PACKET_TYPES.buffer_refresh, 0, 0, quality, options, {}]);
  }

  _new_window(
    wid: number,
    x: number,
    y: number,
    w: number,
    h: number,
    metadata: Record<string, any>,
    override_redirect: boolean,
    client_properties: Record<string, any>,
  ): void {
    const mydiv = document.createElement('div');
    mydiv.id = String(wid);
    document.querySelector('#screen')!.append(mydiv);
    const win = new XpraWindow(
      this,
      wid,
      x,
      y,
      w,
      h,
      metadata,
      override_redirect,
      false,
      client_properties,
      (ww: XpraWindow) => this.send_configure_window(ww, {}, false),
      (ev: PointerEvent, ww: XpraWindow) => this.on_mousemove(ev, ww),
      (ev: PointerEvent, ww: XpraWindow) => this.on_mousedown(ev, ww),
      (ev: PointerEvent, ww: XpraWindow) => this.on_mouseup(ev, ww),
      (ev: WheelEvent, ww: XpraWindow) => this.on_mousescroll(ev, ww),
      (ww: XpraWindow) => this.set_focus(ww),
      (ww: XpraWindow) => this.send_close_window(ww),
      this.scale,
    );
    if (this.server_is_desktop || this.server_is_shadow) {
      noWindowList();
    } else if (win && win.decorations) {
      addWindowListItem(win, wid, trimString(win.title, 30));
    }
    this.id_to_window[wid] = win;
    this.auto_fullscreen_desktop_window();
    if (!override_redirect) {
      const g = win.get_internal_geometry();
      this.send([PACKET_TYPES.map_window, wid, g.x, g.y, g.w, g.h, win.client_properties]);
      this.set_focus(win);
    }
  }

  _new_window_common(packet: Packet, override_redirect: boolean): void {
    const wid = packet[1] as number;
    let x = packet[2] as number;
    let y = packet[3] as number;
    let w = packet[4] as number;
    let h = packet[5] as number;
    const metadata = packet[6] as Record<string, any>;
    if (wid in this.id_to_window) throw new Error('we already have a window ' + wid);
    if (w <= 0 || h <= 0) {
      w = 1;
      h = 1;
    }
    let cp: Record<string, any> = {};
    if (packet.length >= 8) cp = packet[7] as Record<string, any>;
    if (x === 0 && y === 0 && !metadata['set-initial-position'] && !metadata.fullscreen) {
      const l = Object.keys(this.id_to_window).length;
      if (l === 0) {
        if (w <= this.desktop_width) x = Math.round((this.desktop_width - w) / 2);
        if (h <= this.desktop_height) y = Math.round((this.desktop_height - h) / 2);
      } else {
        x = Math.min(l * 10, Math.max(0, this.desktop_width - 100));
        y = 96;
      }
    }
    this._new_window(wid, x, y, w, h, metadata, override_redirect, cp);
    this._new_ui_event();
  }

  send_configure_window(win: XpraWindow, state: Record<string, any>, skip_geometry: boolean): void {
    const g = win.get_internal_geometry();
    this.send([
      PACKET_TYPES.configure_window,
      win.wid,
      g.x,
      g.y,
      g.w,
      g.h,
      win.client_properties,
      0,
      state,
      skip_geometry,
    ]);
  }

  _process_new_window(packet: Packet): void {
    this._new_window_common(packet, false);
  }
  _process_new_override_redirect(packet: Packet): void {
    this._new_window_common(packet, true);
  }
  _process_window_metadata(packet: Packet): void {
    const w = this.id_to_window[packet[1] as number];
    if (w) w.update_metadata(packet[2] as Record<string, any>);
  }

  _process_initiate_moveresize(packet: Packet): void {
    const wid = packet[1] as number;
    const win = this.id_to_window[wid];
    if (!win) {
      this.log('cannot initiate moveresize, window', wid, 'not found');
      return;
    }
    const direction = packet[4] as number;
    const button = packet[5] as number;
    let ev = this.mousedown_event;
    if (this.mouseup_event && direction === MOVERESIZE_CANCEL) ev = this.mouseup_event;
    win.initiate_moveresize(
      ev,
      packet[2] as number,
      packet[3] as number,
      direction,
      button,
      packet[6],
    );
  }

  _process_pointer_position(packet: Packet): void {
    const wid = packet[1] as number;
    let x = packet[2] as number;
    let y = packet[3] as number;
    const win = this.id_to_window[wid];
    if (packet.length >= 6 && win) {
      const p = win.get_internal_geometry();
      x = p.x + (packet[4] as number);
      y = p.y + (packet[5] as number);
    }
    const sp = document.querySelector('#shadow_pointer') as HTMLImageElement;
    if (!sp) return;
    let url: string;
    let w: number, h: number, xh: number, yh: number;
    if (win && win.cursor_data) {
      url = win.cursor_data[0];
      xh = win.cursor_data[1];
      yh = win.cursor_data[2];
      w = win.cursor_data[3];
      h = win.cursor_data[4];
    } else {
      w = 32;
      h = 32;
      xh = 8;
      yh = 3;
      url = 'icons/default_cursor.png';
    }
    sp.style.width = w + 'px';
    sp.style.height = h + 'px';
    sp.src = url;
    sp.style.left = x - xh + 'px';
    sp.style.top = y - yh + 'px';
    sp.style.display = 'inline';
  }

  on_last_window(): void {}

  _process_lost_window(packet: Packet): void {
    const wid = packet[1] as number;
    const win = this.id_to_window[wid];
    if (win && win.decorations) removeWindowListItem(wid);
    try {
      delete this.id_to_window[wid];
    } catch {}
    if (win) {
      win.destroy();
      if (win.tray) this.reconfigure_all_trays();
    }
    if (Object.keys(this.id_to_window).length === 0) {
      this.on_last_window();
      this.auto_focus();
    } else if (win && win.focused) this.auto_focus();
    if (this.decode_worker) this.decode_worker.postMessage({ cmd: 'remove', wid });
  }

  auto_focus(): void {
    let best: XpraWindow | null = null;
    let bestLayer = -1;
    let modal = false;
    for (const idx in this.id_to_window) modal = modal || !!this.id_to_window[idx].metadata.modal;
    for (const idx in this.id_to_window) {
      const w = this.id_to_window[idx];
      if (w.minimized || w.tray || (modal && !w.metadata.modal)) continue;
      if (w.stacking_layer > bestLayer) {
        best = w;
        bestLayer = w.stacking_layer;
      }
    }
    if (best) this.set_focus(best);
    else {
      this.focused_wid = 0;
      this.send([PACKET_TYPES.focus, 0, []]);
    }
  }

  _process_raise_window(packet: Packet): void {
    this.set_focus(this.id_to_window[packet[1] as number]);
  }

  _process_window_resized(packet: Packet): void {
    const w = this.id_to_window[packet[1] as number];
    if (w) w.resize(packet[2] as number, packet[3] as number);
  }

  _process_window_move_resize(packet: Packet): void {
    const [, wid, x, y, w, h] = packet as [any, number, number, number, number, number];
    this.id_to_window[wid]?.move_resize(x, y, w, h);
  }

  _process_configure_override_redirect(packet: Packet): void {
    const [, wid, x, y, w, h] = packet as [any, number, number, number, number, number];
    this.id_to_window[wid]?.move_resize(x, y, w, h);
  }

  _process_desktop_size(_packet: Packet): void {}

  _process_bell(packet: Packet): void {
    const percent = packet[3] as number;
    const pitch = packet[4] as number;
    const duration = packet[5] as number;
    if (this.audio_context) {
      const osc = this.audio_context.createOscillator();
      const gn = this.audio_context.createGain();
      osc.connect(gn);
      gn.connect(this.audio_context.destination);
      gn.gain.setValueAtTime(percent, this.audio_context.currentTime);
      osc.frequency.setValueAtTime(pitch, this.audio_context.currentTime);
      osc.start();
      setTimeout(() => osc.stop(), duration);
    } else {
      new Audio(BELL_SOUND).play();
    }
  }

  _process_notify_show(packet: Packet): void {
    const nid = packet[2] as number;
    const replaces_nid = packet[4] as number;
    const summary = s(packet[6]);
    const body = s(packet[7]);
    const expire_timeout = packet[8] as number;
    const icon = packet[9];
    const actions = packet[10] as any[];
    const hints = packet[11];
    if (typeof (window as any).closeNotification === 'function') {
      if (replaces_nid > 0) (window as any).closeNotification(replaces_nid);
      (window as any).closeNotification(nid);
    }
    const notify = (): void => {
      let icon_url = '';
      if (icon && icon[0] === 'png') icon_url = 'data:image/png;base64,' + ToBase64(icon[3]);
      const n = new Notification(summary, { body, icon: icon_url });
      n.addEventListener('close', () => this.send([PACKET_TYPES.notification_close, nid, 2, '']));
      n.addEventListener('click', () => this.log('user clicked on notification', nid));
    };
    if ('Notification' in window && actions.length === 0) {
      if (Notification.permission === 'granted') {
        notify();
        return;
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission((p) => {
          if (p === 'granted') notify();
        });
        return;
      }
    }
    if (typeof (window as any).doNotification === 'function') {
      (window as any).doNotification(
        'info',
        nid,
        summary,
        body,
        expire_timeout,
        icon,
        actions,
        hints,
        (id: number, action_id: string) =>
          this.send([PACKET_TYPES.notification_action, id, action_id]),
        (id: number, reason: number, text: string) =>
          this.send([PACKET_TYPES.notification_close, id, reason, text || '']),
      );
    }
    this._new_ui_event();
  }

  _process_notify_close(packet: Packet): void {
    const nid = packet[1] as number;
    if (typeof (window as any).closeNotification === 'function')
      (window as any).closeNotification(nid);
  }

  reset_cursor(): void {
    for (const wid in this.id_to_window) this.id_to_window[wid].reset_cursor();
  }

  _process_cursor(packet: Packet): void {
    if (packet.length < 9) {
      this.reset_cursor();
      return;
    }
    const encoding = packet[1] as string;
    if (encoding !== 'png') {
      this.warn('invalid cursor encoding: ' + encoding);
      return;
    }
    const w = packet[4] as number;
    const h = packet[5] as number;
    const xhot = packet[6] as number;
    const yhot = packet[7] as number;
    const img_data = packet[9];
    for (const wid in this.id_to_window)
      this.id_to_window[wid].set_cursor(encoding, w, h, xhot, yhot, img_data);
  }

  _process_window_icon(packet: Packet): void {
    const wid = packet[1] as number;
    const w = packet[2] as number;
    const h = packet[3] as number;
    const encoding = packet[4] as string;
    const img_data = packet[5];
    const win = this.id_to_window[wid];
    if (win) {
      const src = win.update_icon(w, h, encoding, img_data);
      if (wid === this.focused_wid || this.server_is_desktop || this.server_is_shadow) {
        const fav = document.querySelector('#favicon') as HTMLLinkElement;
        if (fav) fav.href = src;
      }
    }
  }

  _process_draw(packet: Packet): void {
    const coding = s(packet[6]);
    const img_data = packet[7];
    const now = performance.now();
    const raw_buffers: ArrayBuffer[] = [];
    if (coding !== 'scroll') raw_buffers.push(img_data.buffer);
    if (this.decode_worker)
      this.decode_worker.postMessage({ cmd: 'decode', packet, start: now }, raw_buffers);
    else this.do_process_draw(packet, now);
  }

  _process_eos(packet: Packet): void {
    this.do_process_draw(packet, 0);
    const wid = packet[1] as number;
    if (this.decode_worker) this.decode_worker.postMessage({ cmd: 'eos', wid });
  }

  request_redraw(win: XpraWindow): void {
    if (document.hidden) return;
    if (this.offscreen_api && this.decode_worker) {
      this.decode_worker.postMessage({ cmd: 'redraw', wid: win.wid });
      return;
    }
    win.swap_buffers();
    if (!window.requestAnimationFrame) {
      win.draw();
      return;
    }
    if (!this.pending_redraw.includes(win)) this.pending_redraw.push(win);
    if (this.draw_pending) return;
    this.draw_pending = performance.now();
    window.requestAnimationFrame(() => this.draw_pending_list());
  }

  draw_pending_list(): void {
    this.draw_pending = 0;
    while (this.pending_redraw.length > 0) this.pending_redraw.shift()!.draw();
  }

  do_send_damage_sequence(
    packet_sequence: number,
    wid: number,
    width: number,
    height: number,
    decode_time: number,
    message: string,
  ): void {
    if (!this.protocol) return;
    const packet = [
      PACKET_TYPES.damage_sequence,
      packet_sequence,
      wid,
      width,
      height,
      decode_time,
      message,
    ];
    if (decode_time < 0) this.cwarn('decode error packet:', packet);
    this.protocol.send(packet);
  }

  do_process_draw(packet: Packet | null, start: number): void {
    if (!packet) return;
    const ptype = packet[0];
    const wid = packet[1] as number;
    const win = this.id_to_window[wid];
    if (ptype === 'eos') {
      if (win) win.eos();
      return;
    }
    const width = packet[4] as number;
    const height = packet[5] as number;
    const coding = s(packet[6]);
    const packet_sequence = packet[8] as number;
    const options = (packet[10] as Record<string, any>) || {};
    if (!this.protocol) return;
    const sendDmg = (dt: number, msg: string) =>
      this.do_send_damage_sequence(packet_sequence, wid, width, height, dt, msg);
    const decodeResult = (error?: string): void => {
      const flush = options.flush || 0;
      let dt = Math.round(1000 * performance.now() - 1000 * start);
      if (flush === 0) this.request_redraw(win!);
      if (error || start === 0) {
        this.request_redraw(win!);
        dt = -1;
      }
      sendDmg(dt, error || '');
    };
    if (!win) {
      sendDmg(-1, 'window ' + wid + ' not found');
      return;
    }
    if (coding === 'offscreen-painted') {
      sendDmg(options.decode_time || 0, '');
      return;
    }
    try {
      win.paint(packet, decodeResult);
    } catch (error) {
      this.exc(error, 'error painting', coding, 'sequence no', packet_sequence);
      sendDmg(-1, String(error));
      win.paint_pending = 0;
      win.may_paint_now();
      this.request_redraw(win);
    }
  }

  init_audio(ignore_audio_blacklist?: boolean): void {
    if (this.audio_mediasource_enabled) {
      this.mediasource_codecs = MediaSourceUtil.getMediaSourceAudioCodecs(ignore_audio_blacklist);
      for (const c in this.mediasource_codecs) this.audio_codecs[c] = this.mediasource_codecs[c];
    }
    if (this.audio_aurora_enabled) {
      this.aurora_codecs = MediaSourceUtil.getAuroraAudioCodecs();
      for (const c in this.aurora_codecs) {
        if (!(c in this.audio_codecs)) this.audio_codecs[c] = this.aurora_codecs[c];
      }
    }
    if (!Object.keys(this.audio_codecs).length) {
      this.audio_codec = null;
      this.audio_enabled = false;
      this.warn('no valid audio codecs found');
      return;
    }
    if (!(this.audio_codec! in this.audio_codecs)) {
      if (this.audio_codec) this.warn('invalid audio codec: ' + this.audio_codec);
      this.audio_codec = MediaSourceUtil.getDefaultAudioCodec(this.audio_codecs);
      if (this.audio_codec) {
        if (this.audio_mediasource_enabled && this.audio_codec in this.mediasource_codecs)
          this.audio_framework = 'mediasource';
        else if (this.audio_aurora_enabled && !isIE()) this.audio_framework = 'aurora';
        if (!this.audio_framework) {
          this.warn('no valid audio framework - cannot enable audio');
          this.audio_enabled = false;
        }
      } else {
        this.warn('no valid audio codec found');
        this.audio_enabled = false;
      }
    }
  }

  _sound_start_receiving(): void {
    if (!this.audio_framework || !this.audio_codec) {
      const supported = MediaSourceUtil.get_supported_codecs(
        this.audio_mediasource_enabled,
        this.audio_aurora_enabled,
        false,
      );
      const ac = MediaSourceUtil.get_best_codec(supported);
      if (!ac) {
        this.log('no codec found');
        return;
      }
      const parts = ac.split(':');
      this.audio_framework = parts[0];
      this.audio_codec = parts[1];
    }
    try {
      this.audio_buffers = [];
      this.audio_buffers_count = 0;
      if (this.audio_framework === 'mediasource') this._sound_start_mediasource();
      else this._sound_start_aurora();
    } catch (error) {
      this.exc(error, 'error starting audio player');
    }
  }

  _send_sound_start(): void {
    this.send([PACKET_TYPES.sound_control, 'start', this.audio_codec]);
  }

  _sound_start_aurora(): void {
    this.audio_aurora_ctx = (window as any).AV.Player.fromXpraSource();
    this._send_sound_start();
  }

  _sound_start_mediasource(): void {
    const me = this;
    this.media_source = MediaSourceUtil.getMediaSource();
    this.media_source!.addEventListener('error', (e) => this._audio_error('audio source'));
    this.audio = document.createElement('audio');
    this.audio.setAttribute('autoplay', 'true');
    this.audio.addEventListener('error', () => this._audio_error('audio'));
    document.body.append(this.audio);
    this.audio.src = URL.createObjectURL(this.media_source!);
    this.audio_buffers = [];
    this.audio_buffers_count = 0;
    this.audio_source_ready = false;
    this.media_source!.addEventListener('sourceopen', () => {
      if (this.audio_source_ready) {
        this.warn('ignoring: source already open');
        return;
      }
      const cs = MediaSourceConstants.CODEC_STRING[this.audio_codec!];
      if (!cs) {
        this.error('invalid codec ' + this.audio_codec);
        this.close_audio();
        return;
      }
      let asb: SourceBuffer;
      try {
        asb = this.media_source!.addSourceBuffer(cs);
      } catch (error) {
        this.exc(error, 'audio setup error for', cs);
        this.close_audio();
        return;
      }
      this.audio_source_buffer = asb;
      asb.mode = 'sequence';
      asb.addEventListener('error', () => me._audio_error('audio buffer'));
      this.audio_source_ready = true;
      this._send_sound_start();
    });
  }

  _audio_error(event: string): void {
    if (!this.media_source) return;
    if (this.audio) this.error(event + ' error: ' + this.audio.error);
    else this.error(event + ' error');
    this.close_audio();
  }

  _send_sound_stop(): void {
    this.send([PACKET_TYPES.sound_control, 'stop']);
  }

  close_audio(): void {
    if (this.connected && this.audio_enabled) this._send_sound_stop();
    if (this.audio_framework === 'mediasource') this._close_audio_mediasource();
    else this._close_audio_aurora();
    this.on_audio_state_change('stopped', 'closed');
  }

  _close_audio_aurora(): void {
    if (this.audio_aurora_ctx) {
      if (this.audio_aurora_ctx.context) {
        try {
          this.audio_aurora_ctx.context.close();
        } catch {}
      }
      this.audio_aurora_ctx = null;
    }
  }

  _close_audio_mediasource(): void {
    this.audio_source_ready = false;
    if (this.audio) {
      if (this.media_source) {
        try {
          if (this.audio_source_buffer) {
            this.media_source.removeSourceBuffer(this.audio_source_buffer);
            this.audio_source_buffer = null;
          }
          if (this.media_source.readyState === 'open') this.media_source.endOfStream();
        } catch (error) {
          this.exc(error, 'audio media source EOS error');
        }
        this.media_source = null;
      }
      this._remove_audio_element();
    }
  }

  _remove_audio_element(): void {
    if (this.audio) {
      this.audio.src = '';
      this.audio.load();
      try {
        this.audio.remove();
      } catch {}
      this.audio = null;
    }
  }

  _process_sound_data(packet: Packet): void {
    try {
      const codec = s(packet[1]);
      const buf = packet[2] as Uint8Array;
      const options = packet[3] as Record<string, any>;
      const metadata = packet[4];
      if (codec !== this.audio_codec) {
        this.error('invalid audio codec ' + codec);
        this.close_audio();
        return;
      }
      if (options['start-of-stream']) this._audio_start_stream();
      if (buf && buf.length > 0) this.add_sound_data(codec, buf, metadata);
      if (options['end-of-stream']) {
        this.log('received end-of-stream from server');
        this.close_audio();
      }
    } catch (error) {
      this.on_audio_state_change('error', String(error));
      this.exc(error, 'sound data error');
      this.close_audio();
    }
  }

  on_audio_state_change(newstate: string, details: string): void {
    this.audio_state = newstate;
  }

  add_sound_data(codec: string, buf: Uint8Array, metadata: any): void {
    const MAX_BUFFERS = 250;
    const CONCAT = true;
    let MIN_START_BUFFERS = 4;
    if (this.audio_buffers.length >= MAX_BUFFERS) {
      this.warn('audio queue overflowing, stopping');
      this.on_audio_state_change('error', 'queue overflow');
      this.close_audio();
      return;
    }
    if (metadata) {
      for (const idx in metadata) {
        const m = metadata[idx];
        this.audio_buffers.push(u(m));
      }
      MIN_START_BUFFERS = 1;
    }
    if (buf) this.audio_buffers.push(buf);
    const ab = this.audio_buffers;
    if (this._audio_ready() && (this.audio_buffers_count > 0 || ab.length >= MIN_START_BUFFERS)) {
      if (CONCAT) {
        if (ab.length === 1) buf = ab[0];
        else {
          let size = ab.reduce((a, v) => a + v.length, 0);
          buf = new Uint8Array(size);
          size = 0;
          for (let i = 0; i < ab.length; i++) {
            const v = ab[i];
            if (v.length > 0) {
              buf.set(v, size);
              size += v.length;
            }
          }
        }
        this.audio_buffers_count += 1;
        this.push_audio_buffer(buf);
      } else {
        this.audio_buffers_count += ab.length;
        for (let i = 0; i < ab.length; i++) this.push_audio_buffer(ab[i]);
      }
      this.audio_buffers = [];
    }
  }

  _audio_start_stream(): void {
    if (this.audio_state === 'playing' || this.audio_state === 'waiting') return;
    this.on_audio_state_change(
      'waiting',
      this.audio_framework + ' playing ' + this.audio_codec + ' stream',
    );
    if (this.audio_framework === 'mediasource') {
      const play = this.audio!.play();
      if (!play) {
        this.on_audio_state_change('error', 'no promise');
        this.close_audio();
        return;
      }
      play.then(
        () => this.cdebug('audio', 'stream playing'),
        (err: Error) => {
          this.on_audio_state_change('error', 'stream failed:' + err);
          this.close_audio();
        },
      );
    } else if (this.audio_framework === 'aurora') {
      this.audio_aurora_ctx.play();
    } else {
      this.on_audio_state_change('error', 'unknown framework ' + this.audio_framework);
      this.close_audio();
    }
  }

  _audio_ready(): boolean {
    if (this.audio_framework === 'mediasource')
      return Boolean(this.audio_source_buffer && !this.audio_source_buffer.updating);
    return Boolean(this.audio_aurora_ctx);
  }

  push_audio_buffer(buf: Uint8Array): void {
    if (this.audio_framework === 'mediasource') {
      this.audio_source_buffer!.appendBuffer(buf);
    } else {
      this.audio_aurora_ctx.asset.source._on_data(buf);
    }
    this.on_audio_state_change('playing', '');
  }

  get_clipboard_buffer(): string {
    return this.clipboard_buffer;
  }
  get_clipboard_datatype(): string | null {
    return this.clipboard_datatype;
  }

  send_clipboard_token(data: any, data_format?: string[]): void {
    if (!this.clipboard_enabled || !this.connected) return;
    let fmt = data_format;
    if (!fmt) {
      fmt = ['text/plain', 'UTF8_STRING'];
      if (this.clipboard_preferred_format === 'UTF8_STRING') fmt = ['UTF8_STRING', 'text/plain'];
    }
    this.send(
      data
        ? [
            PACKET_TYPES.clipboard_token,
            'CLIPBOARD',
            fmt,
            'UTF8_STRING',
            'UTF8_STRING',
            8,
            'bytes',
            data,
            true,
            true,
            true,
          ]
        : [PACKET_TYPES.clipboard_token, 'CLIPBOARD', [], '', '', 8, 'bytes', '', true, true, true],
    );
  }

  _process_clipboard_token(packet: Packet): void {
    if (!this.clipboard_enabled) return;
    const selection = packet[1] as string;
    let targets: string[] = [];
    let target: string | null = null;
    let dtype: string | null = null;
    let dformat: number | null = null;
    let wire_encoding: string | null = null;
    let wire_data: any = null;
    if (packet.length >= 3) targets = packet[2] as string[];
    if (packet.length >= 8) {
      target = packet[3] as string;
      dtype = packet[4] as string;
      dformat = packet[5] as number;
      wire_encoding = packet[6] as string;
      wire_data = packet[7];
      this.clipboard_server_buffers[selection] = [target, dtype, dformat, wire_encoding, wire_data];
    }
    const valid = target && this.clipboard_targets.includes(target);
    if (valid) {
      const is_text =
        dtype!.toLowerCase().includes('text') || dtype!.toLowerCase().includes('string');
      if (is_text) {
        try {
          wire_data = Uint8ToString(wire_data);
        } catch {}
        if (this.clipboard_buffer !== wire_data) {
          this.clipboard_datatype = dtype;
          this.clipboard_buffer = wire_data;
          this.clipboard_pending = true;
          if (navigator.clipboard && (navigator.clipboard as any).writeText) {
            (navigator.clipboard as any).writeText(wire_data).then(
              () => {
                this.clipboard_pending = false;
              },
              () => {},
            );
          }
        }
      } else if (
        CLIPBOARD_IMAGES &&
        dtype === 'image/png' &&
        dformat === 8 &&
        wire_encoding === 'bytes' &&
        navigator.clipboard &&
        Object.hasOwn(navigator.clipboard, 'write')
      ) {
        const item = new ClipboardItem({
          'image/png': new Blob([wire_data], { type: 'image/png' }),
        });
        navigator.clipboard.write([item]).then(
          () => this.cdebug('clipboard', 'copied png image'),
          (err: Error) => this.cdebug('clipboard', 'failed to set png image', err),
        );
      }
    }
  }

  _process_set_clipboard_enabled(packet: Packet): void {
    if (!this.clipboard_enabled) return;
    this.clipboard_enabled = packet[1] as boolean;
  }

  _process_clipboard_request(packet: Packet): void {
    const request_id = packet[1] as number;
    const selection = packet[2] as string;
    if (selection !== 'CLIPBOARD') {
      this.send_clipboard_string(request_id, selection, '');
      return;
    }
    if (navigator.clipboard) {
      if (Object.hasOwn(navigator.clipboard, 'read')) {
        (navigator.clipboard as any).read().then(
          (data: ClipboardItem[]) => {
            for (const item of data) {
              for (const t of item.types) {
                if (t === 'text/plain') {
                  item.getType(t).then(
                    (blob: Blob) => {
                      const fr = new FileReader();
                      fr.addEventListener('load', (ev) =>
                        this.send_clipboard_string(
                          request_id,
                          selection,
                          (ev.target as any).result,
                        ),
                      );
                      fr.readAsText(blob);
                    },
                    () => this.resend_clipboard_server_buffer(request_id, selection),
                  );
                  return;
                }
                if (t === 'image/png') {
                  item.getType(t).then(
                    (blob: Blob) => {
                      const fr = new FileReader();
                      fr.addEventListener('load', (ev) =>
                        this.send_clipboard_contents(
                          request_id,
                          selection,
                          'image/png',
                          8,
                          'bytes',
                          (ev.target as any).result,
                        ),
                      );
                      fr.readAsText(blob);
                    },
                    () => this.resend_clipboard_server_buffer(request_id, selection),
                  );
                  return;
                }
              }
            }
          },
          () => this.resend_clipboard_server_buffer(request_id, selection),
        );
        return;
      } else if (Object.hasOwn(navigator.clipboard, 'readText')) {
        (navigator.clipboard as any).readText().then(
          (text: string) => {
            const primary = this.clipboard_server_buffers['PRIMARY'];
            if (primary && primary[2] === 8 && primary[3] === 'bytes' && text === primary[4]) {
              this.resend_clipboard_server_buffer(request_id, selection);
              return;
            }
            this.send_clipboard_string(request_id, selection, text);
          },
          () => this.resend_clipboard_server_buffer(request_id, selection),
        );
        return;
      }
    }
    this.send_clipboard_string(
      request_id,
      selection,
      this.get_clipboard_buffer() || '',
      'UTF8_STRING',
    );
  }

  resend_clipboard_server_buffer(request_id: number, selection: string): void {
    const sb = this.clipboard_server_buffers['CLIPBOARD'];
    if (!sb) {
      this.send_clipboard_string(request_id, selection, '', 'UTF8_STRING');
      return;
    }
    this.send_clipboard_contents(request_id, selection, sb[1], sb[2], sb[3], sb[4]);
  }

  send_clipboard_none(request_id: number, selection: string): void {
    this.send([PACKET_TYPES.clipboard_contents_none, request_id, selection]);
  }

  send_clipboard_string(
    request_id: number,
    selection: string,
    buffer: string,
    datatype?: string,
  ): void {
    if (!buffer) {
      this.send_clipboard_none(request_id, selection);
      return;
    }
    this.send([
      PACKET_TYPES.clipboard_contents,
      request_id,
      selection,
      datatype || 'UTF8_STRING',
      8,
      'bytes',
      buffer,
    ]);
  }

  send_clipboard_contents(
    request_id: number,
    selection: string,
    datatype: string,
    dformat: number,
    encoding: string,
    buffer: any,
  ): void {
    if (!buffer) {
      this.send_clipboard_none(request_id, selection);
      return;
    }
    this.send([
      PACKET_TYPES.clipboard_contents,
      request_id,
      selection,
      datatype,
      dformat || 8,
      encoding || 'bytes',
      buffer,
    ]);
  }

  _process_send_file(packet: Packet): void {
    const basefilename = s(packet[1]);
    const mimetype = s(packet[2]);
    const printit = packet[3];
    const filesize = packet[5] as number;
    const data = packet[6];
    const options = (packet[7] as Record<string, any>) || {};
    const send_id = s(packet[8]);
    if (filesize <= 0 || filesize > FILE_SIZE_LIMIT) {
      this.error('send-file: invalid data size');
      return;
    }
    if (data.length === filesize) {
      this._got_file(basefilename, data, printit, mimetype, options);
      return;
    }
    if (!send_id) {
      this.cerror('send-file: partial file is missing send-id');
      return;
    }
    const chunk_id = s(options['file-chunk-id'] || '');
    if (!chunk_id) {
      this.cerror('send-file: partial file is missing file-chunk-id');
      return;
    }
    if (this.receive_chunks_in_progress.size > MAX_CONCURRENT_FILES) {
      this.cancel_file(chunk_id, 'too many concurrent files being downloaded', 0);
      return;
    }
    let writer: any = null;
    try {
      const ss = (window as any).streamSaver;
      ss.mitm = './mitm.html';
      const fs = ss.createWriteStream(basefilename, { size: filesize });
      writer = fs.getWriter();
    } catch {
      writer = [];
    }
    const timer = setTimeout(() => this._check_chunk_receiving(chunk_id, 0), CHUNK_TIMEOUT);
    const digest = '';
    const chunk_state = [
      Date.now(),
      writer,
      basefilename,
      mimetype,
      printit,
      true,
      filesize,
      options,
      digest,
      0,
      false,
      send_id,
      timer,
      0,
    ];
    this.receive_chunks_in_progress.set(chunk_id, chunk_state);
    this.send([PACKET_TYPES.ack_file_chunk, chunk_id, true, '', 0]);
  }

  _check_chunk_receiving(chunk_id: string, chunk_no: number): void {
    const cs = this.receive_chunks_in_progress.get(chunk_id);
    if (!cs || cs[10]) return;
    cs[12] = 0;
    if (cs[13] === 0) {
      this.cerror('Error: chunked file transfer', chunk_id, 'timed out');
      this.receive_chunks_in_progress.delete(chunk_id);
    }
  }

  cancel_all_files(reason = 'closing'): void {
    for (const id of this.receive_chunks_in_progress.keys()) this.cancel_file(id, reason);
  }

  active_file_transfers(): number {
    return this.receive_chunks_in_progress.size;
  }

  cancel_file(chunk_id: string, message: string, chunk?: number): void {
    const cs = this.receive_chunks_in_progress.get(chunk_id);
    if (cs) {
      cs[10] = true;
      const w = cs[1];
      if (w && w.abort) w.abort();
      cs[1] = null;
      const t = cs[12];
      if (t) {
        clearTimeout(t);
        cs[12] = 0;
      }
      setTimeout(() => this.receive_chunks_in_progress.delete(chunk_id), 20_000);
    }
    this.send([PACKET_TYPES.ack_file_chunk, chunk_id, false, message, chunk]);
  }

  _process_send_file_chunk(packet: Packet): void {
    const chunk_id = s(packet[1]);
    const chunk = packet[2] as number;
    const file_data = packet[3] as Uint8Array;
    const has_more = packet[4] as boolean;
    const cs = this.receive_chunks_in_progress.get(chunk_id);
    if (!cs) {
      this.error('Error: cannot find the file transfer id', chunk_id);
      this.cancel_file(chunk_id, 'file transfer id not found', chunk);
      return;
    }
    if (cs[10]) return;
    const filesize = cs[6];
    if (cs[13] + 1 !== chunk) {
      this.cancel_file(chunk_id, 'chunk number mismatch');
      return;
    }
    cs[13] = chunk;
    const written = cs[9] + file_data.length;
    if (written > filesize) {
      this.cancel_file(chunk_id, 'too much data received');
      return;
    }
    const writer = cs[1];
    if (writer && writer.write) {
      try {
        const p = writer.write(file_data);
        if (p) {
          p.then(
            () => {
              cs[9] = written;
              this.file_chunk_written(packet);
            },
            () => this.cancel_file(chunk_id, 'cannot write file data'),
          );
          return;
        }
      } catch {
        this.cancel_file(chunk_id, 'cannot write file data');
        return;
      }
    } else if (writer) {
      writer.push(file_data);
    }
    cs[9] = written;
    this.file_chunk_written(packet);
  }

  file_chunk_written(packet: Packet): void {
    const chunk_id = s(packet[1]);
    const chunk = packet[2] as number;
    const file_data = packet[3] as Uint8Array;
    const has_more = packet[4] as boolean;
    const cs = this.receive_chunks_in_progress.get(chunk_id);
    const writer = cs[1];
    const filesize = cs[6];
    const digest = cs[8];
    const written = cs[9];
    if (digest) digest.update(Uint8ToString(file_data));
    this.send([PACKET_TYPES.ack_file_chunk, chunk_id, true, '', chunk]);
    if (has_more) {
      const t = cs[12];
      if (t) clearTimeout(t);
      cs[12] = setTimeout(() => this._check_chunk_receiving(chunk_id, chunk), CHUNK_TIMEOUT);
      return;
    }
    this.receive_chunks_in_progress.delete(chunk_id);
    if (written !== filesize) {
      this.cancel_file(chunk_id, 'file size mismatch');
      return;
    }
    if (digest && !this.verify_digest(digest, cs[7][digest.algorithm])) {
      this.cancel_file(chunk_id, 'checksum mismatch');
      return;
    }
    const data = new Uint8Array(filesize);
    let start = 0;
    if (writer && writer.close) writer.close();
    else {
      const chunks = cs[1];
      for (const c of chunks) {
        data.set(c, start);
        start += c.length;
      }
      this._got_file(cs[2], data, cs[4], cs[3], cs[7]);
    }
  }

  verify_digest(digest: any, expected_value: string): boolean {
    const value = digest.digest().data;
    const hex = convertToHex(value);
    if (hex !== expected_value.toLowerCase()) {
      this.error('Error verifying', digest.algorithm, 'file checksum');
      return false;
    }
    return true;
  }

  _got_file(
    basefilename: string,
    data: any,
    printit: boolean,
    mimetype: string,
    options: any,
  ): void {
    if (printit) this.print_document(basefilename, data, mimetype);
    else this.save_file(basefilename, data, mimetype);
  }

  save_file(filename: string, data: any, mimetype: string): void {
    if (!this.file_transfer || !this.remote_file_transfer) {
      this.warn('Received file-transfer data but this is not enabled!');
      return;
    }
    if (!mimetype) mimetype = 'application/octet-binary';
    this.log('saving ' + data.length + ' bytes to ' + filename);
    const blob = new Blob([data], { type: mimetype });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  print_document(filename: string, data: any, mimetype: string): void {
    if (!this.printing || !this.remote_printing) {
      this.warn('Received data to print but printing is not enabled!');
      return;
    }
    if (mimetype !== 'application/pdf') {
      this.warn('Unsupported print data mimetype: ' + mimetype);
      return;
    }
    const blob = new Blob([data], { type: mimetype });
    const url = URL.createObjectURL(blob);
    const w = window.open(url);
    if (!w || w.closed || typeof w.closed === 'undefined') this.save_file(filename, data, mimetype);
    else w.print();
  }

  send_all_files(files: FileList | File[]): void {
    for (let i = 0; i < files.length; i++) this.send_file(files[i]);
  }

  send_file(f: File): void {
    const fr = new FileReader();
    fr.onloadend = (ev) => {
      const u8a = new Uint8Array((ev.target as any).result as ArrayBuffer);
      this.do_send_file(f.name, f.type, f.size, u8a);
    };
    fr.readAsArrayBuffer(f);
  }

  do_send_file(filename: string, mimetype: string, size: number, buffer: Uint8Array): void {
    if (!this.file_transfer || !this.remote_file_transfer) {
      this.warn('cannot send file: file transfers are disabled!');
      return;
    }
    let cdata = buffer;
    const options: Record<string, any> = {};
    const chunk_size = Math.min(FILE_CHUNKS_SIZE, this.remote_file_chunks || 0);
    if (chunk_size > 0 && size > chunk_size) {
      if (this.send_chunks_in_progress.size >= MAX_CONCURRENT_FILES)
        throw new Error('too many file transfers in progress');
      const chunk_id = getHexUUID();
      options['file-chunk-id'] = chunk_id;
      const timer = setTimeout(() => this._check_chunk_sending(chunk_id, 0), CHUNK_TIMEOUT);
      this.send_chunks_in_progress.set(chunk_id, [Date.now(), buffer, chunk_size, timer, 0]);
      cdata = new Uint8Array(0);
    }
    this.send([
      PACKET_TYPES.send_file,
      filename,
      mimetype,
      false,
      this.remote_open_files,
      size,
      cdata,
      options,
    ]);
  }

  _check_chunk_sending(chunk_id: string, chunk_no: number): void {
    const cs = this.send_chunks_in_progress.get(chunk_id);
    if (!cs) return;
    cs[3] = 0;
    if (cs[4] === chunk_no) {
      this.error('Error: chunked file transfer', chunk_id, 'timed out');
      this.cancel_sending(chunk_id);
    }
  }

  cancel_sending(chunk_id: string): void {
    const cs = this.send_chunks_in_progress.get(chunk_id);
    if (!cs) return;
    const t = cs[3];
    if (t) {
      cs[3] = 0;
      clearTimeout(t);
    }
    this.send_chunks_in_progress.delete(chunk_id);
  }

  _process_ack_file_chunk(packet: Packet): void {
    const chunk_id = s(packet[1]);
    const state = packet[2];
    const error_message = packet[3];
    let chunk = packet[4] as number;
    if (!state) {
      this.cancel_sending(chunk_id);
      return;
    }
    const cs = this.send_chunks_in_progress.get(chunk_id);
    if (!cs) {
      this.error('Error: cannot find the file transfer id', chunk_id);
      return;
    }
    if (cs[4] !== chunk) {
      this.error('Error: chunk number mismatch');
      this.cancel_sending(chunk_id);
      return;
    }
    const chunk_size = cs[2];
    let data = cs[1];
    if (!data) {
      this.cancel_sending(chunk_id);
      return;
    }
    if (chunk_size <= 0) throw new Error('invalid chunk size ' + chunk_size);
    const cdata = data.subarray(0, chunk_size);
    data = data.subarray(chunk_size);
    chunk += 1;
    const t = cs[3];
    if (t) clearTimeout(t);
    const timer = setTimeout(() => this._check_chunk_sending(chunk_id, chunk), CHUNK_TIMEOUT);
    this.send_chunks_in_progress.set(chunk_id, [cs[0], data, chunk_size, timer, chunk]);
    this.send([PACKET_TYPES.send_file_chunk, chunk_id, chunk, cdata, data.length > 0]);
  }

  start_command(name: string, command: string, ignore: string): void {
    this.send([PACKET_TYPES.start_command, name, command, ignore]);
  }

  _process_open_url(packet: Packet): void {
    const url = packet[1] as string;
    if (!this.open_url) {
      this.cwarn('Warning: received a request to open URL', url);
      return;
    }
    const w = window.open(url, '_blank');
    if (!w || w.closed || typeof w.closed === 'undefined') {
      (window as any).doNotification(
        '',
        0,
        'Open URL',
        '<a href="' + url + '" target="_blank">' + url + '</a>',
        10,
        null,
        null,
        null,
        null,
        null,
      );
    }
  }
}
