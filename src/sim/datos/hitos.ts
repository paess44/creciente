import type { Reloj } from '../tiempo';
import type { Epoca, HitoDef } from './tipos';

/** Hay sitios que tardarán siglos en ser alguien: hasta entonces solo son terreno. */
export const enUso = (h: HitoDef, e: Epoca, r: Pick<Reloj, 'anio'>): boolean => h.desde === undefined || e.info.anioInicial + r.anio >= h.desde;
