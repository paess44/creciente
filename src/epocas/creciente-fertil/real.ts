import type { Cerca, ElementoMundo, Epoca, HitoDef, MundoDef, PuebloDef, Respaldo } from '../../sim/datos/tipos';
import mapa from './mapa/mapa.json';
import cambios from './mundo-real.json';

interface HitoReal { id: string; lugar?: string; nombre?: string; tipo?: string; x?: number; z?: number; radio?: number; alto?: number; elemento?: string; desde?: number; rumor: string; respaldo?: Respaldo }
interface CambioElemento { cercaDe?: Cerca[] | null; densidad?: ElementoMundo['densidad'] }
interface CambioPueblo extends Partial<PuebloDef> { tribu: string }

/** La misma época, con los sitios, las tribus y los recursos donde los pone el mapa real. */
export function enMapaReal(e: Epoca): Epoca {
  const hitos = (cambios.hitos as HitoReal[]).map(({ lugar, rumor: _, ...h }): HitoDef => {
    const l = mapa.lugares.find((q) => q.id === lugar);
    if (lugar && !l) throw new Error(`El mapa no tiene el lugar ${lugar}`);
    // Lo que ya se usaba antes del 10.000 a. C. está ahí desde el principio.
    const desde = h.desde ?? l?.activo_desde;
    return {
      nombre: l?.nombre_juego, tipo: 'paraje', x: l?.x, z: l?.z, radio: 60, ...h,
      ...(desde !== undefined && desde > e.info.anioInicial ? { desde } : { desde: undefined }),
    } as unknown as HitoDef;
  });
  const tribu = (id: string) => mapa.tribus.find((t) => t.id === id)!;
  const yo = tribu('mi_tribu');
  const mundo: MundoDef = {
    ...e.mundo, lado: mapa.mundo_m, nucleo: 0, regiones: [], lagos: [], mar: 0, cotaNieve: cambios.cotaNieve,
    marisma: { x: 0, z: 0, radio: 0 }, rios: mapa.rios.filter((r) => r.puntos.length > 1).map((r) => ({ nombre: r.nombre, puntos: r.puntos.map(([x, z]): [number, number, number, number] => [x, z, 0, r.ancho_m / 2]) })),
    hitos, inicio: { x: yo.x, z: yo.z, rumbo: cambios.inicioRumbo },
  };
  const elementos = cambios.elementos as unknown as Record<string, CambioElemento>;
  const cambia = <T extends ElementoMundo>(l: T[]): T[] => l.map((x) => {
    const c = elementos[x.id];
    return c ? { ...x, densidad: { ...x.densidad, ...c.densidad }, cercaDe: c.cercaDe === null ? undefined : c.cercaDe ?? x.cercaDe } : x;
  });
  const pueblos = cambios.pueblos as unknown as Record<string, CambioPueblo>;
  return {
    ...e, mundo, flora: cambia(e.flora), rocas: cambia(e.rocas), sueltos: cambia(e.sueltos), lejanas: cambia(e.lejanas),
    vecinos: {
      ...e.vecinos,
      pueblos: e.vecinos.pueblos.map((p) => {
        const { tribu: id, ...c } = pueblos[p.id], t = tribu(id);
        return { ...p, ...c, x: t.x, z: t.z };
      }),
      rumores: Object.fromEntries((cambios.hitos as HitoReal[]).map((h) => [h.id, h.rumor])),
    },
  };
}
