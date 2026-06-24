import type { Packet } from './types';

export interface ProtocolHostCallbacks {
  onPacket: (packet: Packet) => void;
}

export class XpraProtocolWorkerHost {
  worker: Worker | null = null;
  packet_handler: ProtocolHostCallbacks['onPacket'] | null = null;

  open(uri: string): void {
    if (this.worker) {
      this.worker.postMessage({ c: 'o', u: uri });
      return;
    }
    this.worker = new Worker(new URL('./workers/protocol.worker.ts', import.meta.url), {
      type: 'module',
    });
    this.worker.addEventListener(
      'message',
      (e) => {
        const data = e.data;
        switch (data.c) {
          case 'r':
            this.worker!.postMessage({ c: 'o', u: uri });
            break;
          case 'p':
            if (this.packet_handler) this.packet_handler(data.p);
            break;
          case 'l':
            console.log(data.t);
            break;
          default:
            console.error('got unknown command from worker', e.data);
        }
      },
      false,
    );
  }

  close(): void {
    this.worker?.postMessage({ c: 'c' });
  }

  terminate(): void {
    this.worker?.postMessage({ c: 't' });
  }

  send(packet: Packet): void {
    const traceId = (packet as any).__xpraTraceId;
    if (traceId && packet[0] === 'button-action') {
      console.log(
        `[XPRA-TRACE #${traceId}] T4 host.send → worker.postMessage @ ${performance
          .now()
          .toFixed(2)}ms`,
      );
      (packet as any).__xpraSendTs = performance.now();
    }
    this.worker?.postMessage({ c: 's', p: packet });
  }

  set_packet_handler(callback: ProtocolHostCallbacks['onPacket']): void {
    this.packet_handler = callback;
  }

  set_cipher_in(caps: Record<string, any>, key: CryptoKey): void {
    this.worker?.postMessage({ c: 'z', p: caps, k: key });
  }

  set_cipher_out(caps: Record<string, any>, key: CryptoKey): void {
    this.worker?.postMessage({ c: 'x', p: caps, k: key });
  }
}
