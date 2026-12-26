import { Obrero } from './obrero';
import type { Encargo } from './protocolo';

const obrero = new Obrero();
self.onmessage = (m: MessageEvent<Encargo>) => {
  const r = obrero.atender(m.data);
  if (r) (self as unknown as Worker).postMessage(r.entrega, r.transferir as Transferable[]);
};
