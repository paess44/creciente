import type { EstadoMotor, Suceso } from './tipos';

export function apuntar(e: EstadoMotor, s: Omit<Suceso, 'id' | 'anio'>): number {
  const id = e.siguiente.suceso++;
  e.sucesos.push({ id, anio: e.anio, ...s, causas: [...new Set(s.causas)].filter((c) => c < id && c >= 0) });
  return id;
}
export const suceso = (e: EstadoMotor, id: number): Suceso | undefined => {
  const i = id - (e.sucesos[0]?.id ?? 0);
  return e.sucesos[i]?.id === id ? e.sucesos[i] : e.sucesos.find((s) => s.id === id);
};
/** De dónde viene un suceso: él y sus causas, hacia atrás, sin repetir y en orden de fecha. */
export function cadena(e: EstadoMotor, id: number, fondo = 4): Suceso[] {
  const vistos = new Map<number, Suceso>();
  const mira = (k: number, n: number) => {
    const s = suceso(e, k);
    if (!s || vistos.has(k)) return;
    vistos.set(k, s);
    if (n) for (const c of s.causas) mira(c, n - 1);
  };
  mira(id, fondo);
  return [...vistos.values()].sort((a, b) => a.id - b.id);
}
/** A qué ha llevado un suceso. */
export const efectos = (e: EstadoMotor, id: number): Suceso[] => e.sucesos.filter((s) => s.causas.includes(id));
export const fecha = (anio: number): string => (anio < 0 ? `${String(-anio).replace(/(\d)(?=(\d{3})+$)/g, -anio >= 10000 ? '$1.' : '$1')} a. C.` : `${anio}`);
