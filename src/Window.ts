import type { Packet } from './types';
import { s, trimString, isEventSupported, ArrayBufferToBase64 } from './utils';
import interact from 'interactjs';
import {
  PACKET_TYPES,
  MOVERESIZE_DIRECTION_STRING,
  MOVERESIZE_DIRECTION_JS_NAME,
  MOVERESIZE_MOVE,
  MOVERESIZE_CANCEL,
  DEFAULT_BOX_COLORS,
} from './constants';
import { decode_rgb } from './rgb-helpers';

const TASKBAR_HEIGHT = 0;

function dummy() {}

export class XpraWindow {
  client: any;
  wid: number;
  div: HTMLElement;

  x: number;
  y: number;
  w: number;
  h: number;
  scale: number;

  metadata: Record<string, any> = {};
  override_redirect: boolean;
  tray: boolean;
  has_alpha = false;
  client_properties: Record<string, any>;

  set_focus_cb: (...args: any[]) => void;
  mouse_move_cb: (...args: any[]) => void;
  mouse_down_cb: (...args: any[]) => void;
  mouse_up_cb: (...args: any[]) => void;
  mouse_scroll_cb: (...args: any[]) => void;
  geometry_cb: (...args: any[]) => void;
  window_closed_cb: (...args: any[]) => void;

  debug_categories: string[];

  canvas: HTMLCanvasElement | null = null;
  canvas_ctx: CanvasRenderingContext2D | null = null;
  offscreen_canvas: HTMLCanvasElement | null = null;
  offscreen_canvas_ctx: CanvasRenderingContext2D | null = null;
  draw_canvas!: HTMLCanvasElement;
  paint_queue: any[] = [];
  paint_pending = 0;

  title = '';
  windowtype: string[] = [];
  fullscreen = false;
  saved_geometry: { x: number; y: number; w: number; h: number } | null = null;
  minimized = false;
  maximized = false;
  focused = false;
  decorations = true;
  decorated = false;
  resizable = false;
  stacking_layer = 0;

  icon: { width: number; height: number; encoding: string; img_data: any } | null = null;

  leftoffset = 0;
  rightoffset = 0;
  topoffset = 0;
  bottomoffset = 0;
  outerW = 0;
  outerH = 0;
  outerX = 0;
  outerY = 0;

  cursor_data: any = null;
  pointer_down = -1;
  pointer_last_x = 0;
  pointer_last_y = 0;

  d_header!: string;
  d_closebtn!: string;
  d_maximizebtn!: string;
  d_minimizebtn!: string;
  spinnerdiv!: HTMLElement | null;

  constructor(
    client: any,
    wid: number,
    x: number,
    y: number,
    w: number,
    h: number,
    metadata: Record<string, any>,
    override_redirect: boolean,
    tray: boolean,
    client_properties: Record<string, any>,
    geometry_callback: (...args: any[]) => void,
    mouse_move_callback: (...args: any[]) => void,
    mouse_down_callback: (...args: any[]) => void,
    mouse_up_callback: (...args: any[]) => void,
    mouse_scroll_callback: (...args: any[]) => void,
    set_focus_callback: (...args: any[]) => void,
    window_closed_callback: (...args: any[]) => void,
    scale: number,
  ) {
    this.client = client;
    this.wid = wid;
    this.div = document.getElementById(wid)!;
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.scale = scale;
    this.metadata = {};
    this.override_redirect = override_redirect;
    this.tray = tray;
    this.client_properties = client_properties;

    this.set_focus_cb = set_focus_callback || dummy;
    this.mouse_move_cb = mouse_move_callback || dummy;
    this.mouse_down_cb = mouse_down_callback || dummy;
    this.mouse_up_cb = mouse_up_callback || dummy;
    this.mouse_scroll_cb = mouse_scroll_callback || dummy;
    this.geometry_cb = geometry_callback || dummy;
    this.window_closed_cb = window_closed_callback || dummy;

    this.debug_categories = client.debug_categories;

    this.canvas = null;
    this.init_canvas();

    this.title = '';
    this.windowtype = [];
    this.fullscreen = false;
    this.saved_geometry = null;
    this.minimized = false;
    this.maximized = false;
    this.focused = false;
    this.decorations = true;
    this.decorated = false;
    this.resizable = false;
    this.stacking_layer = 0;
    this.icon = null;
    this.leftoffset = 0;
    this.rightoffset = 0;
    this.topoffset = 0;
    this.bottomoffset = 0;

    this.update_metadata(metadata, true);

    this.div.classList.add('window');
    for (const windowtype of this.windowtype) {
      this.div.classList.add(`window-${windowtype}`);
    }

    const fullscreen = metadata['fullscreen'] ?? false;

    if (this.client.server_is_desktop || this.client.server_is_shadow) {
      this.div.classList.add('desktop');
      this.resizable = false;
    } else if (this.tray) {
      this.div.classList.add('tray');
      this.resizable = false;
    } else if (this.override_redirect) {
      this.div.classList.add('override-redirect');
      this.resizable = false;
    } else if (
      !fullscreen &&
      (this.windowtype.length === 0 || this.has_windowtype(['NORMAL', 'DIALOG', 'UTILITY']))
    ) {
      this.resizable = true;
    }

    this.configure_border_class();
    this.add_headerbar();
    this.make_draggable();
    this.update_offsets();

    this.div.addEventListener('mousedown', (e) => e.stopPropagation());

    const spinnerHtml = `<div id="spinner${wid}" class="spinneroverlay"><div class="spinnermiddle"><div class="spinner"></div></div></div>`;
    this.div.insertAdjacentHTML('afterbegin', spinnerHtml);
    this.spinnerdiv = document.getElementById(`spinner${wid}`);

    this.cursor_data = null;
    this.pointer_down = -1;
    this.pointer_last_x = 0;
    this.pointer_last_y = 0;

    this.screen_resized();
    this.updateCSSGeometry();
    this.update_metadata(metadata);
  }

  log(...args: any[]) {
    if (this.client) this.client.log.apply(this.client, args);
  }
  warn(...args: any[]) {
    if (this.client) this.client.warn.apply(this.client, args);
  }
  error(...args: any[]) {
    if (this.client) this.client.error.apply(this.client, args);
  }
  exc(...args: any[]) {
    if (this.client) this.client.exc.apply(this.client, args);
  }
  debug(...args: any[]) {
    if (this.client) this.client.debug.apply(this.client, args);
  }

  configure_border_class() {
    if (this.resizable || this.decorated) {
      this.div.classList.add('border');
    } else {
      this.div.classList.remove('border');
    }
  }

  update_offsets() {
    const style = getComputedStyle(this.div);
    this.leftoffset = Number.parseInt(style.borderLeftWidth, 10);
    this.rightoffset = Number.parseInt(style.borderRightWidth, 10);
    this.topoffset = Number.parseInt(style.borderTopWidth, 10);
    this.bottomoffset = Number.parseInt(style.borderBottomWidth, 10);
    if (this.decorated) {
      const headEl = document.getElementById(`head${this.wid}`);
      if (headEl) {
        this.topoffset += headEl.offsetHeight;
      }
    }
    this.debug('geometry', 'decorated=', this.decorated, 'offsets=', [
      this.leftoffset,
      this.topoffset,
      this.rightoffset,
      this.bottomoffset,
    ]);
  }

  add_headerbar() {
    const wid = this.wid;
    let head =
      `<div id="head${wid}" class="windowhead"> ` +
      `<span class="windowicon"><img alt="window icon" class="windowicon" id="windowicon${wid}" /></span> ` +
      `<span class="windowtitle" id="title${wid}">${this.title}</span> ` +
      `<span class="windowbuttons"> `;
    if (!this.div.classList.contains('modal')) {
      head += `<span id="minimize${wid}"><img alt="minimize" src="icons/minimize.png" /></span>`;
    }
    head +=
      `<span id="maximize${wid}"><img alt="maximize" src="icons/maximize.png" /></span> ` +
      `<span id="close${wid}"><img alt="close" src="icons/close.png" /></span> ` +
      `</span></div>`;
    this.div.insertAdjacentHTML('afterbegin', head);

    document.getElementById(`head${wid}`)!.addEventListener('click', () => {
      if (!this.minimized) this.focus();
    });

    this.d_header = `#head${wid}`;
    this.d_closebtn = `#close${wid}`;
    this.d_maximizebtn = `#maximize${wid}`;
    this.d_minimizebtn = `#minimize${wid}`;

    if (this.resizable) {
      this.make_resizable();
      document
        .getElementById(`head${wid}`)!
        .addEventListener('dblclick', () => this.toggle_maximized());
      document
        .getElementById(`close${wid}`)!
        .addEventListener('click', () => this.window_closed_cb(this));
      document
        .getElementById(`maximize${wid}`)!
        .addEventListener('click', () => this.toggle_maximized());
      document
        .getElementById(`minimize${wid}`)!
        .addEventListener('click', () => this.toggle_minimized());
    } else {
      document.getElementById(`maximize${wid}`)!.style.display = 'none';
      const wliMax = document.getElementById(`windowlistitemmax${wid}`);
      if (wliMax) wliMax.style.display = 'none';
    }

    if (!('decorations' in this.metadata)) {
      let decorated = true;
      if (this.override_redirect) {
        decorated = false;
      } else {
        decorated =
          !this.is_desktop() &&
          !this.has_windowtype(['DROPDOWN', 'TOOLTIP', 'POPUP_MENU', 'MENU', 'COMBO']);
      }
      this._set_decorated(decorated);
      this.debug('geometry', 'decorated=', decorated, 'for windowtype=', this.windowtype);
    }
  }

  has_windowtype(windowtypes: string[]): boolean {
    const set = new Set(windowtypes);
    return this.windowtype.some((e) => set.has(e));
  }

  is_desktop(): boolean {
    if (this.metadata['shadow']) return true;
    if (this.metadata['desktop']) return true;
    const wm_class = this.metadata['class-instance'] || [];
    for (const element of wm_class) {
      if (element === 'xpra-desktop' || element === 'Xpra-Desktop') return true;
    }
    return this.has_windowtype(['DESKTOP']);
  }

  make_draggable() {
    interact(this.div)
      .draggable({
        inertia: false,
        modifiers: [],
        autoScroll: false,
        ignoreFrom: 'canvas',
      })
      .on('dragstart', () => {
        this.client.release_buttons(null, this);
        this.focus();
        this.client.mouse_grabbed = true;
      })
      .on('dragmove', (event: any) => {
        this.x += event.dx;
        this.y += event.dy;
        this.div.style.left = `${this.x - this.leftoffset}px`;
        this.div.style.top = `${this.y - this.topoffset}px`;
      })
      .on('dragend', () => {
        this.client.mouse_grabbed = false;
        this.handle_moved();
      });
  }

  make_resizable() {
    interact(this.div)
      .resizable({
        edges: { top: true, bottom: true, left: true, right: true },
        modifiers: [],
        inertia: false,
      })
      .on('resizestart', (event: any) => {
        this.client.do_window_mouse_click(event, this, false);
        this.client.mouse_grabbed = true;
      })
      .on('resizemove', (event: any) => {
        const rect = event.rect;
        const deltaRect = event.deltaRect;
        this.x += deltaRect.left;
        this.y += deltaRect.top;
        this.w = Math.round(rect.width) - this.leftoffset - this.rightoffset;
        this.h = Math.round(rect.height) - this.topoffset - this.bottomoffset;
        this.div.style.left = `${rect.left}px`;
        this.div.style.top = `${rect.top}px`;
        this.div.style.width = `${rect.width}px`;
        this.div.style.height = `${rect.height}px`;
      })
      .on('resizeend', () => {
        this.handle_resized();
        this.focus();
        this.client.mouse_grabbed = false;
        setTimeout(() => this.client.request_refresh(this.wid), 200);
        setTimeout(() => this.client.request_refresh(this.wid), 500);
      });
  }

  init_canvas() {
    this.canvas = null;
    const existing = this.div.querySelector('canvas');
    if (existing) existing.remove();
    const canvas = document.createElement('canvas');
    if (this.client.try_gpu) {
      canvas.classList.add('gpu-trigger');
    }
    canvas.width = this.w;
    canvas.height = this.h;
    this.canvas = canvas;
    this.div.append(canvas);
    if (this.client.offscreen_api && this.client.decode_worker) {
      this.transfer_canvas(canvas);
    } else {
      this.canvas_ctx = this.canvas.getContext('2d')!;
      this.canvas_ctx.imageSmoothingEnabled = false;
      this.init_offscreen_canvas();
      this.draw_canvas = this.offscreen_canvas!;
      this.paint_queue = [];
      this.paint_pending = 0;
    }
    this.register_canvas_mouse_events(canvas);
    this.register_canvas_pointer_events(canvas);
  }

  transfer_canvas(canvas: HTMLCanvasElement) {
    const offscreen = canvas.transferControlToOffscreen();
    this.client.decode_worker.postMessage(
      {
        cmd: 'canvas',
        wid: this.wid,
        canvas: offscreen,
        debug: this.debug_categories.includes('draw'),
      },
      [offscreen],
    );
  }

  init_offscreen_canvas() {
    this.offscreen_canvas = document.createElement('canvas');
    this.offscreen_canvas.width = this.w;
    this.offscreen_canvas.height = this.h;
    this.offscreen_canvas_ctx = this.offscreen_canvas.getContext('2d')!;
    this.offscreen_canvas_ctx.imageSmoothingEnabled = false;
  }

  swap_buffers() {
    this.debug('draw', 'swap_buffers');
    this.draw_canvas = this.offscreen_canvas!;
    this.init_offscreen_canvas();
    this.offscreen_canvas_ctx!.drawImage(this.draw_canvas, 0, 0);
  }

  register_canvas_mouse_events(canvas: HTMLCanvasElement) {
    canvas.addEventListener('mousedown', (e) => {
      this.mouse_down_cb(e, this);
    });
    canvas.addEventListener('mouseup', (e) => {
      this.mouse_up_cb(e, this);
    });
    canvas.addEventListener('mousemove', (e) => {
      this.mouse_move_cb(e, this);
    });
  }

  register_canvas_pointer_events(canvas: HTMLCanvasElement) {
    if (!window.PointerEvent) return;
    canvas.addEventListener('pointerdown', (event_) => {
      this.debug('mouse', 'pointerdown:', event_);
      if (event_.pointerType === 'touch') {
        this.pointer_down = event_.pointerId;
        this.pointer_last_x = event_.offsetX;
        this.pointer_last_y = event_.offsetY;
      }
    });
    canvas.addEventListener('mousemove', (event_) => {
      this.debug('mouse', 'mousemove:', event_);
      if (this.pointer_down === (event_ as any).pointerId) {
        const dx = (event_ as any).offsetX - this.pointer_last_x;
        const dy = (event_ as any).offsetY - this.pointer_last_y;
        this.pointer_last_x = (event_ as any).offsetX;
        this.pointer_last_y = (event_ as any).offsetY;
        const mult = 20 * (window.devicePixelRatio || 1);
        (event_ as any).wheelDeltaX = Math.round(dx * mult);
        (event_ as any).wheelDeltaY = Math.round(dy * mult);
        return this.mouse_scroll_cb(event_, this);
      }
    });
    canvas.addEventListener('pointerup', () => {
      this.pointer_down = -1;
    });
    canvas.addEventListener('pointercancel', () => {
      this.pointer_down = -1;
    });
    canvas.addEventListener('pointerout', () => {});
    canvas.addEventListener(
      'wheel',
      (e) => {
        this.mouse_scroll_cb(e, this);
        e.stopPropagation();
        e.preventDefault();
      },
      false,
    );
  }

  set_spinner(state: boolean) {
    if (!this.spinnerdiv) return;
    if (state) {
      this.spinnerdiv.style.display = 'none';
    } else {
      this.spinnerdiv.style.display = 'table';
    }
  }

  ensure_visible(): boolean {
    if (this.client.server_is_desktop || this.client.server_is_shadow) return true;
    if (this.override_redirect) return true;
    const oldx = this.x;
    const oldy = this.y;
    const min_w_visible = Math.min(80, this.w);
    const min_h_visible = Math.min(80, this.h);
    const desktop_size = this.client._get_desktop_size();
    const ww = desktop_size[0];
    const wh = desktop_size[1];
    this.debug(
      'geometry',
      'ensure_visible() min_w_visible=',
      min_w_visible,
      'min_h_visible=',
      min_h_visible,
      'desktop_size=',
      desktop_size,
    );
    if (oldx < this.leftoffset && oldx + this.w <= min_w_visible) {
      this.x = min_w_visible - this.w + this.leftoffset;
    } else if (oldx >= ww - min_w_visible) {
      this.x = Math.min(oldx, ww - min_w_visible);
    }
    if (oldy <= this.topoffset && oldy <= min_h_visible) {
      this.y = this.topoffset;
    } else if (oldy >= wh - min_h_visible) {
      this.y = Math.min(oldy, wh - min_h_visible);
    }
    this.debug(
      'geometry',
      'ensure_visible() oldx=',
      oldx,
      'oldy=',
      oldy,
      'x=',
      this.x,
      'y=',
      this.y,
    );
    if (oldx !== this.x || oldy !== this.y) {
      this.updateCSSGeometry();
      return false;
    }
    return true;
  }

  updateCanvasGeometry() {
    if (this.client.offscreen_api && this.client.decode_worker) {
      this.client.decode_worker.postMessage({
        cmd: 'canvas-geo',
        wid: this.wid,
        w: this.w,
        h: this.h,
      });
      return;
    }
    if (this.canvas && this.canvas.width !== this.w) this.canvas.width = this.w;
    if (this.canvas && this.canvas.height !== this.h) this.canvas.height = this.h;
    if (this.offscreen_canvas && this.offscreen_canvas.width !== this.w)
      this.offscreen_canvas.width = this.w;
    if (this.offscreen_canvas && this.offscreen_canvas.height !== this.h)
      this.offscreen_canvas.height = this.h;
  }

  updateCSSGeometry() {
    this.updateCanvasGeometry();
    if (this.client.server_is_desktop || this.client.server_is_shadow) {
      if (this.client.server_resize_exact) {
        this.div.style.top = '0px';
        return;
      }
    }
    this.outerH = this.h + this.topoffset + this.bottomoffset;
    this.outerW = this.w + this.leftoffset + this.rightoffset;
    this.div.style.width = `${this.outerW}px`;
    this.div.style.height = `${this.outerH}px`;
    this.outerX = this.x - this.leftoffset;
    this.outerY = this.y - this.topoffset;
    this.div.style.left = `${this.outerX}px`;
    this.div.style.top = `${this.outerY}px`;
    this.debug(
      'geometry',
      'updateCSSGeometry() left=',
      this.outerX,
      ', top=',
      this.outerY,
      ', width=',
      this.outerW,
      ', height=',
      this.outerH,
    );
  }

  focus() {
    this.set_focus_cb(this);
  }

  updateFocus() {
    if (this.focused) {
      this.div.classList.add('windowinfocus');
      const titleEl = document.querySelector('title');
      if (this.client.session_name) {
        if (titleEl) titleEl.textContent = this.client.session_name;
      } else {
        if (titleEl)
          titleEl.textContent = `${location.pathname.replaceAll('/', '')}: ${this.title}`;
      }
      if (this.icon !== null) {
        const source = this.update_icon(
          this.icon.width,
          this.icon.height,
          this.icon.encoding,
          this.icon.img_data,
        );
        document.getElementById('favicon')?.setAttribute('href', source);
      } else {
        document.getElementById('favicon')?.setAttribute('href', 'favicon.png');
      }
    } else {
      this.div.classList.remove('windowinfocus');
    }
  }

  suspend() {}
  resume() {
    this.init_canvas();
  }

  toString(): string {
    return `Window(${this.wid})`;
  }

  update_zindex() {
    let z = 5000 + this.stacking_layer;
    if (this.tray) {
      z = 0;
    } else if (
      this.override_redirect ||
      this.client.server_is_desktop ||
      this.client.server_is_shadow
    ) {
      z = 30_000;
    } else if (this.has_windowtype(['DROPDOWN', 'TOOLTIP', 'POPUP_MENU', 'MENU', 'COMBO'])) {
      z = 20_000;
    } else if (this.has_windowtype(['UTILITY', 'DIALOG'])) {
      z = 15_000;
    }
    const above = this.metadata['above'];
    if (above) {
      z += 5000;
    } else {
      const below = this.metadata['below'];
      if (below) z -= 5000;
    }
    if (this.focused) z += 2500;
    this.div.style.zIndex = String(z);
  }

  update_metadata(metadata: Record<string, any>, safe?: boolean) {
    this.debug('main', 'update_metadata(', metadata, ')');
    for (const attrname in metadata) {
      this.metadata[attrname] = metadata[attrname];
    }
    if (safe) {
      this.set_metadata_safe(metadata);
    } else {
      this.set_metadata(metadata);
    }
    this.update_zindex();
  }

  set_metadata_safe(metadata: Record<string, any>) {
    if ('title' in metadata) {
      let title = s(metadata['title']);
      if (this.title !== title) {
        this.title = title;
        this.log('title=', this.title);
        const titleEl = document.getElementById(`title${this.wid}`);
        if (titleEl) titleEl.innerHTML = this.title;
        const trimmed = trimString(this.title, 30);
        const wliTitle = document.getElementById(`windowlistitemtitle${this.wid}`);
        if (wliTitle) wliTitle.textContent = trimmed;
      }
    }
    if ('has-alpha' in metadata) {
      this.has_alpha = Boolean(metadata['has-alpha']);
    }
    if ('window-type' in metadata) {
      this.windowtype = metadata['window-type'];
    }
    if ('opacity' in metadata) {
      let opacity = metadata['opacity'];
      opacity = opacity < 0 ? 1 : opacity / 0x1_00_00_00_00;
      this.div.style.opacity = `${opacity}`;
    }
    if ('iconic' in metadata) {
      this.set_minimized(Boolean(metadata['iconic']));
    }
    const attributes = ['modal', 'above', 'below'];
    for (const attribute of attributes) {
      if (attribute in metadata) {
        if (metadata[attribute]) {
          this.div.classList.add(attribute);
        } else {
          this.div.classList.remove(attribute);
        }
      }
    }
    if (this.resizable && 'size-constraints' in metadata) {
      this.apply_size_constraints();
    }
    if ('class-instance' in metadata) {
      const wm_class = metadata['class-instance'];
      const classes = this.div.classList;
      const toRemove: string[] = [];
      for (const cls of classes) {
        if (cls.startsWith('wmclass-') && wm_class && !wm_class.includes(cls)) {
          toRemove.push(cls);
        }
      }
      for (const cls of toRemove) this.div.classList.remove(cls);
      if (wm_class) {
        for (const element of wm_class) {
          const tclass = s(element).replace(/[^\dA-Za-z]/g, '');
          if (tclass && !this.div.classList.contains(tclass)) {
            this.div.classList.add(`wmclass-${tclass}`);
          }
        }
      }
    }
  }

  apply_size_constraints() {
    if (!this.resizable) return;
    if (this.maximized) {
      interact(this.div).draggable(false);
    } else {
      interact(this.div).draggable(true);
    }

    let hdec = 0;
    if (this.decorated) {
      const headEl = document.getElementById(`head${this.wid}`);
      if (headEl) hdec = headEl.offsetHeight;
    }
    const size_constraints = this.metadata['size-constraints'];
    let min_size = null;
    let max_size = null;
    if (size_constraints) {
      min_size = size_constraints['minimum-size'];
      max_size = size_constraints['maximum-size'];
    }
    let minw = 0;
    let minh = 0;
    if (min_size) {
      minw = min_size[0];
      minh = min_size[1] + hdec;
    }
    let maxw: number | null = null;
    let maxh: number | null = null;
    if (max_size) {
      maxw = max_size[0];
      maxh = max_size[1] + hdec;
    }

    const maxBtn = document.getElementById(`maximize${this.wid}`);
    const wliMax = document.getElementById(`windowlistitemmax${this.wid}`);

    if (minw > 0 && minw === maxw && minh > 0 && minh === maxh) {
      if (maxBtn) maxBtn.style.display = 'none';
      if (wliMax) wliMax.style.display = 'none';
      interact(this.div).resizable(false);
    } else {
      if (maxBtn) maxBtn.style.display = '';
      if (!this.maximized) {
        interact(this.div).resizable(true);
      } else {
        interact(this.div).resizable(false);
      }
    }

    if (!this.maximized) {
      const min: { width?: number; height?: number } = {};
      const max: { width?: number; height?: number } = {};
      if (minw) min.width = minw;
      if (minh) min.height = minh;
      if (maxw) max.width = maxw;
      if (maxh) max.height = maxh;
      interact(this.div).resizable({
        modifiers: [
          ...(minw || minh || maxw || maxh ? [interact.modifiers!.restrictSize({ min, max })] : []),
        ],
      });
    }
  }

  set_metadata(metadata: Record<string, any>) {
    this.set_metadata_safe(metadata);
    if ('fullscreen' in metadata) {
      this.set_fullscreen(Boolean(metadata['fullscreen']));
    }
    if ('maximized' in metadata) {
      this.set_maximized(Boolean(metadata['maximized']));
    }
    if ('decorations' in metadata) {
      this.decorations = Boolean(metadata['decorations']);
      this._set_decorated(this.decorations);
      this.updateCSSGeometry();
      this.handle_resized();
      this.apply_size_constraints();
    }
  }

  save_geometry() {
    this.saved_geometry = { x: this.x, y: this.y, w: this.w, h: this.h };
    this.debug('geometry', 'save_geometry() saved-geometry=', this.saved_geometry);
  }

  restore_geometry() {
    if (!this.saved_geometry) return;
    this.x = this.saved_geometry.x;
    this.y = this.saved_geometry.y;
    this.w = this.saved_geometry.w;
    this.h = this.saved_geometry.h;
    this.debug('geometry', 'restore_geometry() saved-geometry=', this.saved_geometry);
    this.saved_geometry = null;
    this.handle_resized();
    this.focus();
  }

  set_maximized(maximized: boolean) {
    if (this.div.style.display === 'none') {
      this.div.style.display = '';
    }
    if (this.maximized === maximized) return;
    this.max_save_restore(maximized);
    this.maximized = maximized;
    this.handle_resized();
    this.focus();
    this.apply_size_constraints();
  }

  toggle_maximized() {
    this.set_maximized(!this.maximized);
  }

  set_minimized(minimized: boolean) {
    if (this.minimized === minimized) return;
    this.minimized = minimized;
    if (minimized) {
      this.div.style.display = 'none';
    } else {
      this.div.style.display = '';
    }
  }

  toggle_minimized() {
    const geom = this.get_internal_geometry();
    this.set_minimized(!this.minimized);
    if (this.minimized) {
      this.client.send([PACKET_TYPES.unmap_window, this.wid, true]);
      this.stacking_layer = 0;
      if (this.client.focused_wid === this.wid) {
        this.client.auto_focus();
      }
    } else {
      this.client.send([
        PACKET_TYPES.map_window,
        this.wid,
        geom.x,
        geom.y,
        geom.w,
        geom.h,
        this.client_properties,
      ]);
      this.client.focused_wid = 0;
      this.client.set_focus(this);
    }
  }

  set_fullscreen(fullscreen: boolean) {
    if (this.fullscreen === fullscreen) return;
    if (this.resizable) {
      if (fullscreen) {
        this._set_decorated(false);
      } else {
        this._set_decorated(this.decorations);
      }
    }
    this.max_save_restore(fullscreen);
    this.fullscreen = fullscreen;
    this.updateCSSGeometry();
    this.handle_resized();
    this.focus();
  }

  _set_decorated(decorated: boolean) {
    const was_decorated = this.decorated;
    this.decorated = decorated;
    const head = document.getElementById('head' + this.wid);
    if (head) {
      head.style.display = decorated ? 'block' : 'none';
    }
    if (decorated) {
      this.div.classList.remove('undecorated');
      this.div.classList.add('window');
    } else {
      this.div.classList.remove('window');
      this.div.classList.add('undecorated');
    }
    this.update_offsets();
    if (was_decorated !== this.decorated) {
      if (this.decorated) {
        this.y += this.topoffset;
      } else {
        this.y -= this.topoffset;
      }
      this.ensure_visible();
      this.geometry_cb(this);
    }
  }

  max_save_restore(use_all_space: boolean) {
    if (use_all_space) {
      this.save_geometry();
      this.fill_screen();
    } else {
      this.restore_geometry();
    }
  }

  fill_screen() {
    const screen_size = this.client._get_desktop_size();
    this.x = this.leftoffset;
    this.y = this.topoffset;
    this.w = screen_size[0] - this.leftoffset - this.rightoffset;
    this.h = screen_size[1] - this.topoffset - this.bottomoffset - TASKBAR_HEIGHT;
    this.debug('geometry', 'fill_screen() ', this.x, this.y, this.w, this.h);
  }

  handle_resized(e?: any) {
    this.debug('geometry', 'handle_resized(', e, ')');
    if (e) {
      this.x = this.x + Math.round(e.position?.left - e.originalPosition?.left || 0);
      this.y = this.y + Math.round(e.position?.top - e.originalPosition?.top || 0);
      this.w = Math.round(e.size?.width || this.w) - this.leftoffset - this.rightoffset;
      this.h = Math.round(e.size?.height || this.h) - this.topoffset - this.bottomoffset;
    }
    this.updateCSSGeometry();
    this.geometry_cb(this);
  }

  handle_moved(e?: any) {
    if (e) {
      const left = Math.round(e.position.left);
      const top = Math.round(e.position.top);
      this.debug('geometry', 'handle_moved(', e, ') left=', left, ', top=', top);
      this.x = left + this.leftoffset;
      this.y = top + this.topoffset;
    }
    this.ensure_visible();
    this.geometry_cb(this);
  }

  screen_resized() {
    this.debug(
      'geometry',
      'screen_resized() server_is_desktop=',
      this.client.server_is_desktop,
      ', server_is_shadow=',
      this.client.server_is_shadow,
    );
    if (this.client.server_is_desktop) {
      this.match_screen_size();
    }
    if (this.client.server_is_shadow) {
      const ids = Object.keys(this.client.id_to_window);
      if (ids.length === 0 || ids[0] === this.wid) {
        this.recenter();
      }
    }
    if (this.fullscreen || this.maximized) {
      this.fill_screen();
      this.handle_resized();
    }
    if (!this.ensure_visible()) {
      this.geometry_cb(this);
    }
  }

  recenter(force_update_geometry?: boolean) {
    let x = this.x;
    let y = this.y;
    this.debug(
      'geometry',
      'recenter() x=',
      x,
      ', y=',
      y,
      ', desktop size: ',
      this.client.desktop_width,
      this.client.desktop_height,
    );
    x = Math.round((this.client.desktop_width - this.w) / 2);
    y = Math.round((this.client.desktop_height - this.h) / 2);
    if (this.x !== x || this.y !== y || force_update_geometry) {
      this.debug('geometry', 'window re-centered to:', x, y);
      this.x = x;
      this.y = y;
      this.updateCSSGeometry();
      this.geometry_cb(this);
    } else {
      this.debug('geometry', 'recenter() unchanged at ', x, y);
    }
    if (this.x < 0 || this.y < 0) {
      this.warn('window does not fit in canvas, offsets: ', x, y);
    }
  }

  match_screen_size() {
    const maxw = this.client.desktop_width;
    const maxh = this.client.desktop_height;
    let neww = 0;
    let newh = 0;
    if (this.client.server_resize_exact) {
      neww = maxw;
      newh = maxh;
      this.log('resizing to exact size:', neww, newh);
    } else {
      if (this.client.server_screen_sizes.length === 0) {
        this.recenter();
        return;
      }
      let best = 0;
      let w = 0;
      let h = 0;
      const screen_sizes = this.client.server_screen_sizes;
      for (const screen_size of screen_sizes) {
        w = screen_size[0];
        h = screen_size[1];
        if (w <= maxw && h <= maxh && w * h > best) {
          best = w * h;
          neww = w;
          newh = h;
        }
      }
      if (neww === 0 && newh === 0) {
        best = 0;
        for (const screen_size of screen_sizes) {
          w = screen_size[0];
          h = screen_size[1];
          if (best === 0 || w * h < best) {
            best = w * h;
            neww = w;
            newh = h;
          }
        }
      }
      this.log('best screen size:', neww, newh);
    }
    this.w = neww;
    this.h = newh;
    this.recenter(true);
  }

  move_resize(x: number, y: number, w: number, h: number) {
    this.debug('geometry', 'move_resize(', x, y, w, h, ')');
    if (this.w !== w || this.h !== h || this.x !== x || this.y !== y) {
      this.w = w;
      this.h = h;
      this.x = x;
      this.y = y;
      if (!this.ensure_visible()) {
        this.geometry_cb(this);
      } else {
        this.updateCSSGeometry();
      }
    }
  }

  move(x: number, y: number) {
    this.move_resize(x, y, this.w, this.h);
  }
  resize(w: number, h: number) {
    this.move_resize(this.x, this.y, w, h);
  }

  initiate_moveresize(
    mousedown_event: any,
    x_root: number,
    y_root: number,
    direction: number,
    button: number,
    source_indication: any,
  ) {
    const dir_str = MOVERESIZE_DIRECTION_STRING[direction] || String(direction);
    this.log('initiate_moveresize', dir_str, [
      x_root,
      y_root,
      direction,
      button,
      source_indication,
    ]);
    if (direction === MOVERESIZE_MOVE && mousedown_event) {
      const rect = this.div.getBoundingClientRect();
      const e = new PointerEvent('pointerdown', {
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
        button: 0,
        bubbles: true,
      });
      this.div.dispatchEvent(e);
    } else if (direction === MOVERESIZE_CANCEL) {
      interact(this.div).draggable(false);
      interact(this.div).draggable(true);
    } else if (direction in MOVERESIZE_DIRECTION_JS_NAME) {
      const js_dir = MOVERESIZE_DIRECTION_JS_NAME[direction];
      const handles = this.div.querySelectorAll('[data-action="resize"]');
      for (const handle of handles) {
        if (handle.classList.contains(js_dir)) {
          const rect = handle.getBoundingClientRect();
          handle.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
          handle.dispatchEvent(
            new PointerEvent('pointerdown', {
              clientX: rect.left + rect.width / 2,
              clientY: rect.top + rect.height / 2,
              button: 0,
              bubbles: true,
            }),
          );
          break;
        }
      }
    }
  }

  get_internal_geometry(): { x: number; y: number; w: number; h: number } {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  update_icon(width: number, height: number, encoding: string, img_data: any): string {
    this.icon = { width, height, encoding, img_data };
    let source = 'favicon.png';
    if (encoding === 'png') {
      const titleEl = document.getElementById(`title${this.wid}`);
      if (titleEl) titleEl.style.left = '32px';
      if (typeof img_data === 'string') {
        const uint = new Uint8Array(img_data.length);
        for (let i = 0; i < img_data.length; ++i) uint[i] = img_data.charCodeAt(i);
        img_data = uint;
      }
      source = this.construct_base64_image_url(encoding, img_data);
    }
    document.getElementById(`windowicon${this.wid}`)?.setAttribute('src', source);
    document.getElementById(`windowlistitemicon${this.wid}`)?.setAttribute('src', source);
    return source;
  }

  reset_cursor() {
    this.div.style.cursor = 'default';
    this.cursor_data = null;
  }

  set_cursor(encoding: string, w: number, h: number, xhot: number, yhot: number, img_data: any) {
    if (encoding !== 'png') {
      this.warn('received an invalid cursor encoding:', encoding);
      return;
    }
    const cursor_url = this.construct_base64_image_url(encoding, img_data);
    const set_cursor_url = (url: string, x: number, y: number) => {
      this.div.style.cursor = `url('${url}') ${x} ${y}, auto`;
      this.cursor_data = [url, x, y, w, h];
    };
    let zoom = (window as any).detectZoom?.zoom() ?? 1;
    if (Math.round(zoom * 4) === 2 * Math.round(zoom * 2)) {
      zoom = Math.round(zoom * 2) / 2;
    }
    if (zoom !== 1) {
      const temporary_img = new Image();
      temporary_img.addEventListener('load', () => {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d')!;
        context.imageSmoothingEnabled = false;
        canvas.width = Math.round(w * window.devicePixelRatio);
        canvas.height = Math.round(h * window.devicePixelRatio);
        context.drawImage(temporary_img, 0, 0, canvas.width, canvas.height);
        set_cursor_url(
          canvas.toDataURL(),
          Math.round(xhot * window.devicePixelRatio),
          Math.round(yhot * window.devicePixelRatio),
        );
      });
      temporary_img.src = cursor_url;
    } else {
      set_cursor_url(cursor_url, xhot, yhot);
    }
  }

  eos() {}

  draw() {
    if (this.has_alpha || this.tray) {
      this.canvas_ctx!.clearRect(0, 0, this.draw_canvas.width, this.draw_canvas.height);
    }
    this.canvas_ctx!.drawImage(this.draw_canvas, 0, 0);
  }

  paint() {
    if (this.client.decode_worker) {
      Reflect.apply(this.do_paint, this, arguments);
      return;
    }
    const item = Array.prototype.slice.call(arguments);
    this.paint_queue.push(item);
    this.may_paint_now();
  }

  may_paint_now() {
    this.debug(
      'draw',
      'may_paint_now() paint pending=',
      this.paint_pending,
      ', paint queue length=',
      this.paint_queue.length,
    );
    let now = performance.now();
    while (
      (this.paint_pending === 0 || now - this.paint_pending >= 2000) &&
      this.paint_queue.length > 0
    ) {
      this.paint_pending = now;
      const item = this.paint_queue.shift();
      this.do_paint.apply(this, item);
      now = performance.now();
    }
  }

  paint_box(color: string, px: number, py: number, pw: number, ph: number) {
    this.offscreen_canvas_ctx!.strokeStyle = color;
    this.offscreen_canvas_ctx!.lineWidth = 2;
    this.offscreen_canvas_ctx!.strokeRect(px, py, pw, ph);
  }

  do_paint(packet: Packet, decode_callback: (...args: any[]) => void) {
    const me = this;
    const x = packet[2] as number;
    const y = packet[3] as number;
    const width = packet[4] as number;
    const height = packet[5] as number;
    const img_data = packet[7];
    const options = (packet[10] as Record<string, any>) || {};
    let coding = s(packet[6]);
    let enc_width = width;
    let enc_height = height;
    const scaled_size = options['scaled_size'];
    if (scaled_size) {
      enc_width = scaled_size[0];
      enc_height = scaled_size[1];
    }
    const bitmap = coding.startsWith('bitmap:');
    if (bitmap) {
      coding = coding.split(':')[1];
      this.debug('draw', coding, img_data, ' at ', `${x},${y}`, ') focused=', this.focused);
    } else {
      this.debug(
        'draw',
        'do_paint(',
        img_data.length,
        ' bytes of',
        coding,
        ' data ',
        width,
        'x',
        height,
        ' at ',
        x,
        ',',
        y,
        ') focused=',
        this.focused,
      );
    }

    function painted(skip_box?: boolean) {
      me.paint_pending = 0;
      if (!skip_box && me.debug_categories.includes('draw')) {
        const color = DEFAULT_BOX_COLORS[coding] || 'white';
        me.paint_box(color, x, y, width, height);
      }
      decode_callback();
    }

    function paint_error(e: any) {
      me.error('error painting', coding, e);
      me.paint_pending = 0;
      decode_callback(`${e}`);
    }

    function paint_bitmap() {
      me.offscreen_canvas_ctx!.clearRect(x, y, img_data.width, img_data.height);
      me.offscreen_canvas_ctx!.drawImage(img_data, x, y);
      painted();
      me.may_paint_now();
    }

    try {
      if (coding === 'void') {
        painted(true);
        this.may_paint_now();
      } else if (coding === 'rgb32' || coding === 'rgb24') {
        if (bitmap) {
          paint_bitmap();
          return;
        }
        const rgb_data = decode_rgb(packet);
        const img = this.offscreen_canvas_ctx!.createImageData(enc_width, enc_height);
        img.data.set(rgb_data);
        this.offscreen_canvas_ctx!.putImageData(img, x, y, 0, 0, width, height);
        painted();
        this.may_paint_now();
      } else if (coding === 'jpeg' || coding.startsWith('png') || coding === 'webp') {
        if (bitmap) {
          paint_bitmap();
          return;
        }
        const image = new Image();
        image.addEventListener('load', () => {
          if (image.width === 0 || image.height === 0) {
            paint_error(`invalid image size: ${image.width}x${image.height}`);
          } else {
            this.offscreen_canvas_ctx!.clearRect(x, y, width, height);
            this.offscreen_canvas_ctx!.drawImage(image, x, y, width, height);
            painted();
          }
          this.may_paint_now();
        });
        image.onerror = () => {
          paint_error(`failed to load ${coding} into image tag`);
          this.may_paint_now();
        };
        const paint_coding = coding.split('/')[0];
        image.src = this.construct_base64_image_url(paint_coding, img_data);
      } else if (coding === 'h264') {
        paint_error('h264 decoding is only supported via the decode workers');
        this.may_paint_now();
      } else if (coding === 'scroll') {
        const scrolls = options['scroll'] || img_data;
        for (let index = 0, stop = scrolls.length; index < stop; ++index) {
          const scroll_data = scrolls[index];
          this.debug('draw', 'scroll', index, ':', scroll_data);
          const sx = scroll_data[0];
          const sy = scroll_data[1];
          const sw = scroll_data[2];
          const sh = scroll_data[3];
          const xdelta = scroll_data[4];
          const ydelta = scroll_data[5];
          this.offscreen_canvas_ctx!.drawImage(
            this.draw_canvas,
            sx,
            sy,
            sw,
            sh,
            sx + xdelta,
            sy + ydelta,
            sw,
            sh,
          );
          if (this.debug_categories.includes('draw')) {
            this.paint_box('brown', sx + xdelta, sy + ydelta, sw, sh);
          }
        }
        painted(true);
        this.may_paint_now();
      } else {
        paint_error('unsupported encoding');
      }
    } catch (error) {
      const packet_sequence = packet[8];
      this.exc(error, 'error painting', coding, 'sequence no', packet_sequence);
      paint_error(error);
    }
  }

  construct_base64_image_url(encoding: string, imageDataArrayBuffer: any): string {
    const imageDataBase64 = ArrayBufferToBase64(imageDataArrayBuffer);
    return `data:image/${encoding};base64,${imageDataBase64}`;
  }

  destroy() {
    this.div.remove();
  }
}
