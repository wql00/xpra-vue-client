export const VERSION = '22';
export const REVISION = 0;
export const LOCAL_MODIFICATIONS = 0;
export const BRANCH = 'v16.x';

export function stristrue(v: any, default_value?: boolean): boolean {
  if (!v) return default_value ?? false;
  return ['true', 'on', '1', 'yes', 'enabled'].includes(String(v).toLowerCase());
}

export function removeChars(validChars: string, inputString: string): string {
  const regex = new RegExp('[^' + validChars + ']', 'g');
  return inputString.replace(regex, '');
}

export function getHexUUID(): string {
  const s: string[] = [];
  const hexDigits = '0123456789abcdef';
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) s[i] = '-';
    else
      s[i] = hexDigits.slice(
        Math.floor(Math.random() * 0x10),
        Math.floor(Math.random() * 0x10) + 1,
      );
  }
  return s.join('');
}

export function getSecureRandomBytes(len: number): Uint8Array {
  const u = new Uint8Array(len);
  crypto.getRandomValues(u);
  return u;
}

export function getSecureRandomString(len: number): string {
  const u = getSecureRandomBytes(len);
  return String.fromCharCode.apply(null, [...u]);
}

export function xorString(string1: string, string2: string): string {
  if (string1.length !== string2.length) throw 'strings must be equal length';
  let result = '';
  for (let i = 0; i < string1.length; i++) {
    result += String.fromCharCode(string1.charCodeAt(i) ^ string2.charCodeAt(i));
  }
  return result;
}

export function xor(str1: string, str2: string): string {
  return xorString(str1, str2.slice(0, str1.length));
}

export function u8(value: any): Uint8Array {
  if (!value) return new Uint8Array(0);
  const type = typeof value;
  if (type === 'object' && value.constructor === Uint8Array) return value;
  if (type === 'string') return Uint8Array.from(value.split('').map((x) => x.charCodeAt(0)));
  return new Uint8Array(value);
}

import { hmac as hmacJS } from './lib/hmac';

export function gendigest(
  digest: string,
  password: string | Uint8Array,
  salt: string | Uint8Array,
): Promise<any> {
  if (digest === 'xor') {
    const trimmed_salt = (typeof salt === 'string' ? salt : ArrayBufferToString(salt)).slice(
      0,
      typeof password === 'string' ? password.length : (password as Uint8Array).length,
    );
    const pwd = typeof password === 'string' ? password : ArrayBufferToString(password);
    return Promise.resolve(xorString(trimmed_salt, pwd));
  }
  if (!digest.startsWith('hmac')) {
    return Promise.reject(new Error("unsupported digest '" + digest + "'"));
  }
  let hash = 'SHA-1';
  if (digest.indexOf('+') > 0) hash = digest.split('+')[1];
  hash = hash.toUpperCase();
  if (hash.startsWith('SHA') && !hash.startsWith('SHA-')) hash = 'SHA-' + hash.substring(3);

  if (typeof crypto.subtle === 'undefined') {
    if (hash !== 'SHA-256') return Promise.reject(new Error('crypto.subtle API is not available'));
    return Promise.resolve(hmacJS(u8(password), u8(salt)));
  }

  return crypto.subtle
    .importKey('raw', u8(password), { name: 'HMAC', hash }, false, ['sign', 'verify'])
    .then((key) => crypto.subtle.sign('HMAC', key, u8(salt)))
    .then((result) => ArrayBufferToString(new Uint8Array(result)));
}

export function trimString(s: string, trimLength: number): string {
  if (!s) return '';
  return s.length > trimLength ? s.slice(0, Math.max(0, trimLength - 3)) + '...' : s;
}

export function convertToHex(value: Uint8Array | string): string {
  if (value instanceof Uint8Array) return arrayhex(value);
  let hex = '';
  for (let i = 0; i < (value as string).length; i++) {
    hex += (value as string).charCodeAt(i).toString(16).padStart(2, '0');
  }
  return hex;
}

export function hexToString(hexval: string): string {
  const hex = hexval.toString();
  let str = '';
  for (let i = 0; i < hex.length; i += 2) {
    str += String.fromCharCode(parseInt(hex.substr(i, 2), 16));
  }
  return str;
}

export function arrayhex(arr: Uint8Array | number[]): string {
  return Array.from(arr)
    .map((b) => (b as number).toString(16).padStart(2, '0'))
    .join('');
}

export function hexarray(hex: string): Uint8Array {
  const bytes = new Uint8Array(Math.ceil(hex.length / 2));
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return bytes;
}

export function getPlatformProcessor(): string {
  if ((navigator as any).oscpu) return (navigator as any).oscpu;
  if (Object.hasOwn(navigator, 'cpuClass')) return (navigator as any).cpuClass;
  return 'unknown';
}

export function getPlatformName(): string {
  if (navigator.appVersion.includes('Win')) return 'Microsoft Windows';
  if (navigator.appVersion.includes('Mac')) return 'Mac OSX';
  if (navigator.appVersion.includes('Linux')) return 'Linux';
  if (navigator.appVersion.includes('X11')) return 'Posix';
  return 'unknown';
}

export function getFirstBrowserLanguage(): string | null {
  const nav = window.navigator as any;
  const keys = ['language', 'browserLanguage', 'systemLanguage', 'userLanguage'];
  if (Array.isArray(nav.languages)) {
    for (const lang of nav.languages) {
      if (lang && lang.length > 0) return lang;
    }
  }
  for (const key of keys) {
    const lang = nav[key];
    if (lang && lang.length > 0) return lang;
  }
  return null;
}

export const LANGUAGE_TO_LAYOUT: Record<string, string> = {
  en_GB: 'gb',
  en: 'us',
  zh: 'cn',
  af: 'za',
  sq: 'al',
  ca: 'ca',
  'zh-TW': 'tw',
  'zh-CN': 'cn',
  cs: 'cz',
  da: 'dk',
  'nl-BE': 'be',
  'en-US': 'us',
  'en-AU': 'us',
  'en-GB': 'gb',
  'en-CA': 'ca',
  'en-NZ': 'us',
  'en-IE': 'ie',
  'en-ZA': 'za',
  'en-JM': 'us',
  'en-TT': 'tr',
  et: 'ee',
  fa: 'ir',
  'fr-BE': 'be',
  'fr-CA': 'ca',
  'fr-CH': 'ch',
  'fr-LU': 'fr',
  'gd-IE': 'ie',
  'de-CH': 'ch',
  'de-AT': 'at',
  'de-LU': 'de',
  'de-LI': 'de',
  he: 'il',
  hi: 'in',
  'it-CH': 'ch',
  ja: 'jp',
  ko: 'kr',
  'pt-BR': 'br',
  pt: 'pt',
  sr: 'rs',
  sl: 'si',
  es: 'es',
  sv: 'se',
  'sv-FI': 'fi',
  tr: 'tr',
  uk: 'ua',
  ur: 'pk',
  vi: 'vn',
};

export function getKeyboardLayout(): string {
  let v = getFirstBrowserLanguage();
  if (v === null) return 'us';
  let layout = LANGUAGE_TO_LAYOUT[v];
  if (!layout) {
    v = v.split(',')[0];
    let l = v.split('-', 2);
    if (l.length === 1) l = v.split('_', 2);
    layout = l[0].toLowerCase();
    const tmp = LANGUAGE_TO_LAYOUT[layout];
    if (tmp) layout = tmp;
  }
  return layout;
}

export function isEventSupported(event: string): boolean {
  const testElement = document.createElement('div');
  const eventName = `on${event}`;
  let isSupported = eventName in testElement;
  if (!isSupported) {
    testElement.setAttribute(eventName, 'return;');
    isSupported = typeof (testElement as any)[eventName] === 'function';
  }
  return isSupported;
}

export const isMacOS = (): boolean => navigator.platform.includes('Mac');
export const isWindows = (): boolean => navigator.platform.includes('Win');
export const isFirefox = (): boolean => navigator.userAgent.toLowerCase().includes('firefox');
export const isOpera = (): boolean => navigator.userAgent.toLowerCase().includes('opera');
export const isSafari = (): boolean =>
  navigator.userAgent.toLowerCase().includes('safari') &&
  !navigator.userAgent.toLowerCase().includes('chrome');
export const isWebkit = (): boolean => navigator.userAgent.toLowerCase().includes('webkit');
export const isEdge = (): boolean => navigator.userAgent.includes('Edge');
export const isChrome = (): boolean => {
  const isChromium = Object.hasOwn(window, 'chrome');
  const winNav = window.navigator as any;
  const vendorName = winNav.vendor;
  const isOperaBrowser = winNav.userAgent.includes('OPR');
  const isIEedge = winNav.userAgent.includes('Edge');
  const isIOSChrome = winNav.userAgent.match('CriOS');
  if (isIOSChrome) return true;
  return (
    isChromium !== null &&
    isChromium !== undefined &&
    vendorName === 'Google Inc.' &&
    !isOperaBrowser &&
    !isIEedge
  );
};
export const isIE = (): boolean =>
  navigator.userAgent.includes('MSIE') || navigator.userAgent.includes('Trident/');

export function getBrowserName(): string {
  if (isFirefox()) return 'Firefox';
  if (isOpera()) return 'Opera';
  if (isChrome()) return 'Chrome';
  if (isEdge()) return 'Edge';
  if (isSafari()) return 'Safari';
  return 'Unknown';
}

export function getOS(): string {
  const ua = navigator.userAgent;
  if (ua.includes('Windows NT')) return 'MS Windows';
  if (ua.includes('Macintosh') || ua.includes('Mac OS X')) return 'macOS';
  if (ua.includes('Android')) return 'Android';
  if (ua.includes('iPhone') || ua.includes('iPad')) return 'iOS/iPadOS';
  if (ua.includes('Linux')) return 'Linux';
  return 'Unknown';
}

export function is64bit(): boolean {
  const toCheck: string[] = [];
  const nav = window.navigator as any;
  if (Object.hasOwn(nav, 'cpuClass')) toCheck.push(`${nav.cpuClass}`.toLowerCase());
  if (nav.platform) toCheck.push(`${nav.platform}`.toLowerCase());
  if (navigator.userAgent) toCheck.push(`${navigator.userAgent}`.toLowerCase());
  const sigs = [
    'x86_64',
    'x86-64',
    'Win64',
    'x64;',
    'amd64',
    'AMD64',
    'WOW64',
    'x64_64',
    'ia64',
    'sparc64',
    'ppc64',
    'IRIX64',
  ];
  for (const a of toCheck) {
    for (const b of sigs) {
      if (a.includes(b.toLowerCase())) return true;
    }
  }
  return false;
}

export const isMobile = (): boolean => /iphone|ipad|ipod|android/i.test(navigator.userAgent);

export function getSimpleUserAgentString(): string {
  if (isFirefox()) return 'Firefox';
  if (isOpera()) return 'Opera';
  if (isSafari()) return 'Safari';
  if (isChrome()) return 'Chrome';
  if (isIE()) return 'MSIE';
  return '';
}

export function getColorGamut(): string {
  if (!window.matchMedia) return '';
  if (window.matchMedia('(color-gamut: rec2020)').matches) return 'rec2020';
  if (window.matchMedia('(color-gamut: p3)').matches) return 'P3';
  if (window.matchMedia('(color-gamut: srgb)').matches) return 'srgb';
  return '';
}

export function normalizeWheel(event: any): {
  spinX: number;
  spinY: number;
  pixelX: number;
  pixelY: number;
  deltaMode: number;
} {
  const PIXEL_STEP = 10;
  const LINE_HEIGHT = 40;
  const PAGE_HEIGHT = 800;
  let sX = 0,
    sY = 0;
  if ('detail' in event) sY = event.detail;
  if ('wheelDelta' in event) sY = -event.wheelDelta / 120;
  if ('wheelDeltaY' in event) sY = -event.wheelDeltaY / 120;
  if ('wheelDeltaX' in event) sX = -event.wheelDeltaX / 120;
  if ('axis' in event && event.axis === event.HORIZONTAL_AXIS) {
    sX = sY;
    sY = 0;
  }
  let pX = sX * PIXEL_STEP;
  let pY = sY * PIXEL_STEP;
  if ('deltaY' in event) pY = event.deltaY;
  if ('deltaX' in event) pX = event.deltaX;
  if ((pX || pY) && event.deltaMode) {
    if (event.deltaMode === 1) {
      pX *= LINE_HEIGHT;
      pY *= LINE_HEIGHT;
    } else {
      pX *= PAGE_HEIGHT;
      pY *= PAGE_HEIGHT;
    }
  }
  if (pX && !sX) sX = pX < 1 ? -1 : 1;
  if (pY && !sY) sY = pY < 1 ? -1 : 1;
  return { spinX: sX, spinY: sY, pixelX: pX, pixelY: pY, deltaMode: event.deltaMode || 0 };
}

export function StringToUint8(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

export function Uint8ToString(value: Uint8Array): string {
  return new TextDecoder().decode(value);
}

export function s(v: any): string {
  if (v === undefined) return '';
  if (typeof v === 'object' && v.constructor === Uint8Array) return Uint8ToString(v);
  return v.toString();
}

export function u(v: any): Uint8Array {
  if (v === undefined) return new Uint8Array(0);
  if (typeof v === 'object' && v.constructor === Uint8Array) return v;
  return StringToUint8(v.toString());
}

export function ArrayBufferToString(uintArray: Uint8Array): string {
  let s = '';
  const skip = 10400;
  const useSub = typeof uintArray.subarray === 'function';
  for (let i = 0, len = uintArray.length; i < len; i += skip) {
    const end = Math.min(i + skip, len);
    s += String.fromCharCode.apply(
      null,
      useSub ? (uintArray as any).subarray(i, end) : (uintArray as any).slice(i, end),
    );
  }
  return s;
}

export function ArrayBufferToBase64(uintArray: Uint8Array): string {
  return window.btoa(ArrayBufferToString(uintArray));
}

export function ToBase64(v: any): string {
  try {
    return window.btoa(v);
  } catch {
    return ArrayBufferToBase64(u8(v));
  }
}

export function convertDataURIToBinary(dataURI: string): Uint8Array {
  const BASE64_MARKER = ';base64,';
  const base64Index = dataURI.indexOf(BASE64_MARKER) + BASE64_MARKER.length;
  const base64 = dataURI.slice(Math.max(0, base64Index));
  const raw = window.atob(base64);
  const array = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) array[i] = raw.charCodeAt(i);
  return array;
}

export function parseINIString(data: string): Record<string, any> {
  const regex = {
    section: /^\s*\[\s*([^\]]*)\s*\]\s*$/,
    param: /^\s*([^=]+?)\s*=\s*(.*?)\s*$/,
    comment: /^\s*[#;].*$/,
  };
  const value: Record<string, any> = {};
  const lines = data.split(/[\n\r]+/);
  let section: string | null = null;
  for (const line of lines) {
    if (regex.comment.test(line)) continue;
    if (regex.param.test(line)) {
      const match = line.match(regex.param)!;
      if (section) value[section][match[1]] = match[2];
      else value[match[1]] = match[2];
    } else if (regex.section.test(line)) {
      const match = line.match(regex.section)!;
      value[match[1]] = {};
      section = match[1];
    } else if (line.length === 0 && section) {
      section = null;
    }
  }
  return value;
}

export function isSafeHost(host: string): boolean {
  return host && ['localhost', '127.0.0.1', '::1'].indexOf(host) >= 0;
}

export function ParseResponseHeaders(headerString: string): Record<string, string> {
  const headers: Record<string, string> = {};
  if (!headerString) return headers;
  const headerPairs = headerString.split('\u000D\u000A');
  for (const headerPair of headerPairs) {
    const index = headerPair.indexOf('\u003A\u0020');
    if (index > 0) {
      headers[headerPair.slice(0, index)] = headerPair.slice(index + 2);
    }
  }
  return headers;
}

export function parseParams(q: string): Record<string, string> {
  const params: Record<string, string> = {};
  const a = /\+/g;
  const r = /([^&=]+)=?([^&]*)/g;
  const d = (s: string) => decodeURIComponent(s.replace(a, ' '));
  let e: RegExpExecArray | null;
  while ((e = r.exec(q))) params[d(e[1])] = d(e[2]);
  return params;
}

export function getConnectionInfo(): Record<string, any> {
  const nav = navigator as any;
  if (!Object.hasOwn(nav, 'connection')) return {};
  const c = nav.connection;
  const info: Record<string, any> = {};
  if (c.type) info['type'] = c.type;
  if (Object.hasOwn(c, 'effectiveType')) info['effective-type'] = c.effectiveType;
  if (!isNaN(c.downlink) && c.downlink > 0 && isFinite(c.downlink))
    info['downlink'] = Math.round(c.downlink * 1000 * 1000);
  if (
    Object.hasOwn(c, 'downlinkMax') &&
    !isNaN(c.downlinkMax) &&
    c.downlinkMax > 0 &&
    isFinite(c.downlinkMax)
  )
    info['downlink.max'] = Math.round(c.downlinkMax * 1000 * 1000);
  if (!isNaN(c.rtt) && c.rtt > 0) info['rtt'] = c.rtt;
  return info;
}
