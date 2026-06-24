export const DEFAULT_BOX_COLORS: Record<string, string> = {
  rgb24: 'white',
  rgb32: 'white',
  jpeg: 'orange',
  png: 'green',
  'png/P': 'green',
  'png/L': 'lawngreen',
  webp: 'cyan',
  avif: 'pink',
  h264: 'red',
  vp8: 'yellow',
  mpeg1: 'gold',
  scroll: 'gray',
};

export const SAFE_ENCODINGS = [
  'jpeg',
  'png',
  'png/P',
  'png/L',
  'rgb',
  'rgb32',
  'rgb24',
  'scroll',
  'void',
];

export const METADATA_SUPPORTED = [
  'fullscreen',
  'maximized',
  'iconic',
  'above',
  'below',
  'title',
  'size-hints',
  'class-instance',
  'transient-for',
  'window-type',
  'has-alpha',
  'decorations',
  'override-redirect',
  'tray',
  'modal',
  'opacity',
  'desktop',
  'shadow',
];

export const CLIPBOARD_IMAGES = true;
export const CLIPBOARD_EVENT_DELAY = 100;
export const SHOW_START_MENU = true;
export const FILE_SIZE_LIMIT = 4 * 1024 * 1024 * 1024;
export const FILE_CHUNKS_SIZE = 128 * 1024;
export const MAX_CONCURRENT_FILES = 5;
export const CHUNK_TIMEOUT = 10 * 1000;

export const MOVERESIZE_WINDOW = 0;
export const MOVERESIZE_WINDOW_HEADER = 1;
export const MOVERESIZE_WINDOW_HEADER_MANAGED = 2;
export const MOVERESIZE_WINDOW_HEADER_SUGGESTED = 3;
export const MOVERESIZE_WINDOW_SUGGESTED = 4;
export const MOVERESIZE_CLIENT = 5;
export const MOVERESIZE_MOVE = 8;
export const MOVERESIZE_SIZE_KEYBOARD = 9;
export const MOVERESIZE_MOVE_KEYBOARD = 10;
export const MOVERESIZE_CANCEL = 11;

export const MOVERESIZE_DIRECTION_STRING: Record<number, string> = {
  0: 'northwest',
  1: 'north',
  2: 'northeast',
  3: 'west',
  4: 'east',
  5: 'southwest',
  6: 'south',
  7: 'southeast',
  8: 'default',
  16: 'pointer',
  17: 'keyboard',
};

export const MOVERESIZE_DIRECTION_JS_NAME: Record<string, string> = {
  '-1': 'static',
  '0': 'northwest',
  '1': 'north',
  '2': 'northeast',
  '3': 'west',
  '4': 'east',
  '5': 'southwest',
  '6': 'south',
  '7': 'southeast',
  '8': 'default',
  '9': 'north',
  '10': 'south',
  '11': 'east',
  '12': 'west',
  '13': 'north',
  '14': 'south',
  '15': 'east',
  '16': 'pointer',
  '17': 'keyboard',
};

export const PACKET_TYPES = {
  ack_file_chunk: 'ack-file-chunk',
  bell: 'bell',
  buffer_refresh: 'buffer-refresh',
  button_action: 'button-action',
  challenge: 'challenge',
  clipboard_contents: 'clipboard-contents',
  clipboard_contents_none: 'clipboard-contents-none',
  clipboard_request: 'clipboard-request',
  clipboard_token: 'clipboard-token',
  close: 'close',
  close_window: 'close-window',
  configure_display: 'configure-display',
  configure_override_redirect: 'configure-override-redirect',
  configure_window: 'configure-window',
  connection_data: 'connection-data',
  control: 'control',
  cursor: 'cursor',
  damage_sequence: 'damage-sequence',
  desktop_size: 'desktop_size',
  disconnect: 'disconnect',
  draw: 'draw',
  encodings: 'encodings',
  eos: 'eos',
  error: 'error',
  focus: 'focus',
  hello: 'hello',
  info_request: 'info-request',
  info_response: 'info-response',
  initiate_moveresize: 'initiate-moveresize',
  key_action: 'key-action',
  keyboard_config: 'keyboard-config',
  keymap_changed: 'keymap-changed',
  layout_changed: 'layout-changed',
  logging: 'logging',
  lost_window: 'lost-window',
  map_window: 'map-window',
  new_override_redirect: 'new-override-redirect',
  new_tray: 'new-tray',
  new_window: 'new-window',
  notification_action: 'notification-action',
  notification_close: 'notification-close',
  notify_close: 'notify_close',
  notify_show: 'notify_show',
  open: 'open',
  open_url: 'open-url',
  ping: 'ping',
  ping_echo: 'ping_echo',
  pointer_position: 'pointer-position',
  printers: 'printers',
  raise_window: 'raise-window',
  resume: 'resume',
  send_file: 'send-file',
  send_file_chunk: 'send-file-chunk',
  server_event: 'server-event',
  set_clipboard_enabled: 'set-clipboard-enabled',
  setting_change: 'setting-change',
  shutdown_server: 'shutdown-server',
  sound_control: 'sound-control',
  sound_data: 'sound-data',
  start_command: 'start-command',
  startup_complete: 'startup-complete',
  suspend: 'suspend',
  unmap_window: 'unmap-window',
  wheel_motion: 'wheel-motion',
  window_icon: 'window-icon',
  window_metadata: 'window-metadata',
  window_move_resize: 'window-move-resize',
  window_resized: 'window-resized',
} as const;

export type PacketType = (typeof PACKET_TYPES)[keyof typeof PACKET_TYPES];

export const VERSION = 22;

export const FILE_SIZE_LABELS = ['bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];

export const DECODE_WORKER_TIMEOUT = 10000;
