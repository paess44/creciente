export const limitar = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const mezclar = (a: number, b: number, t: number) => a + (b - a) * t;
export function suave(a: number, b: number, v: number): number {
  const t = limitar((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
/** Acercamiento exponencial independiente de los fps. */
export const acercar = (a: number, b: number, ritmo: number, dt: number) =>
  b + (a - b) * Math.exp(-ritmo * dt);
export function normalizarAngulo(a: number): number {
  a = (a + Math.PI) % (2 * Math.PI);
  return (a < 0 ? a + 2 * Math.PI : a) - Math.PI;
}
export const acercarAngulo = (a: number, b: number, ritmo: number, dt: number) =>
  a + normalizarAngulo(b - a) * (1 - Math.exp(-ritmo * dt));
