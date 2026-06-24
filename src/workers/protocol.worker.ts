import { BrotliDecode } from '../lib/brotli_decode.js';
(self as any).BrotliDecode = BrotliDecode;

import { XpraProtocol } from '../Protocol';
import type { Packet } from '../types';

const protocol = new XpraProtocol();
protocol.is_worker = true;

protocol.set_packet_handler((packet: Packet) => {
  let raw_buffer: Transferable[] = [];
  if (packet[0] === 'draw' && packet[7] && typeof packet[7] === 'object' && 'buffer' in packet[7]) {
    raw_buffer = [packet[7].buffer];
    packet[7] = null;
  } else if (
    packet[0] === 'send-file-chunk' &&
    packet[3] &&
    typeof packet[3] === 'object' &&
    'buffer' in packet[3]
  ) {
    raw_buffer = [packet[3].buffer];
    packet[3] = null;
  }
  self.postMessage({ c: 'p', p: packet }, raw_buffer as any);
});

self.addEventListener(
  'message',
  (e) => {
    const data = e.data;
    switch (data.c) {
      case 'o':
        protocol.open(data.u);
        break;
      case 's':
        {
          const traceId = data.p && (data.p as any).__xpraTraceId;
          if (traceId && data.p[0] === 'button-action') {
            const sendTs = (data.p as any).__xpraSendTs;
            const recvTs = performance.now();
            const transit = sendTs ? (recvTs - sendTs).toFixed(2) : '?';
            console.log(
              `[XPRA-TRACE #${traceId}] T5 worker.onmessage 'c:s' @ ${recvTs.toFixed(
                2,
              )}ms (postMessage transit=${transit}ms, sQ.length before push=${protocol.sQ.length})`,
            );
          }
          protocol.send(data.p);
        }
        break;
      case 'x':
        protocol.set_cipher_out(data.p, data.k);
        break;
      case 'z':
        protocol.set_cipher_in(data.p, data.k);
        break;
      case 'c':
        protocol.close();
        break;
      case 't':
        self.close();
        break;
      default:
        self.postMessage({ c: 'l', t: 'got unknown command from host' });
    }
  },
  false,
);

self.postMessage({ c: 'r' });

setInterval(() => {
  if (protocol.sQ.length > 0 || protocol.rQ.length > 0 || protocol.mQ.length > 0) {
    console.log(
      `[XPRA-TRACE QUEUE] sQ=${protocol.sQ.length}, rQ=${protocol.rQ.length}, mQ=${
        protocol.mQ.length
      } @ ${performance.now().toFixed(2)}ms`,
    );
  }
}, 500);
