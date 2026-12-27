import { beforeAll, describe, expect, test } from 'vitest';
import { cuantos, total, vivos } from '../src/sim/motor/gente';
import { cadena } from '../src/sim/motor/sucesos';
import type { EstadoMotor } from '../src/sim/motor/tipos';
import { datos, motor, zonas } from './ayuda-motor';

/** Partidas enteras, del 10.000 al 7000 a. C. */
const SEMILLAS = 12;
interface Mundo { e: EstadoMotor; gente: number[] }
const mundos: Mundo[] = [];
beforeAll(() => {
  for (let s = 1; s <= SEMILLAS; s++) {
    const e = motor.nuevo(s), gente = [total(e)];
    for (let i = 1; i <= 3000; i++) { motor.avanzar(e); if (i % 10 === 0) gente.push(total(e)); }
    mundos.push({ e, gente });
  }
}, 120000);

/** Mayor caída desde un máximo, y si luego se superó ese máximo. */
function caida(g: number[]) {
  let pico = 0, peor = 0, remonta = false, hundida = 0;
  for (const n of g) {
    if (n > pico) { if (hundida >= 0.3) remonta = true; pico = n; hundida = 0; }
    hundida = Math.max(hundida, 1 - n / pico); peor = Math.max(peor, hundida);
  }
  return { peor, remonta };
}

describe('tres mil años, varias semillas', () => {
  test('al final cuadran las cuentas de todas', () => { for (const { e } of mundos) expect(total(e)).toBe(e.iniciales + e.nacidos - e.muertos); });
  test('ni mueren todas siempre ni crecen sin límite', () => {
    const fin = mundos.map((m) => m.gente.at(-1)!);
    expect(fin.filter((n) => n > 0).length).toBeGreaterThan(SEMILLAS * 0.8);
    expect(Math.max(...mundos.flatMap((m) => m.gente))).toBeLessThan(4000);
    expect(Math.max(...fin)).toBeGreaterThan(Math.min(...fin) * 2);
  });
  test('no gana siempre la misma', () => {
    const gana = mundos.map(({ e }) => { const r = datos.tribus.map((_, i) => vivos(e).reduce((n, g) => n + cuantos(g) * g.raices[i], 0)); return r.indexOf(Math.max(...r)); });
    expect(new Set(gana).size).toBeGreaterThanOrEqual(3);
    for (const q of new Set(gana)) expect(gana.filter((g) => g === q).length).toBeLessThanOrEqual(SEMILLAS / 2);
  });
  test('hay crisis y también quien se levanta', () => {
    const c = mundos.map((m) => caida(m.gente));
    expect(c.filter((q) => q.peor >= 0.3).length).toBeGreaterThanOrEqual(4);
    expect(c.filter((q) => q.remonta).length).toBeGreaterThanOrEqual(3);
    expect(mundos.some(({ e }) => e.sucesos.some((s) => s.que === 'fin-senal' && s.tema === 'hambre'))).toBe(true);
  });
  test('cada técnica tiene una cadena de causas que llega hasta el principio y se puede leer', () => {
    for (const { e } of mundos) for (const s of e.sucesos) if (s.que === 'tecnica') {
      expect(s.porque.length, s.texto).toBeGreaterThan(1);
      const c = cadena(e, s.id, 500);
      expect(c.some((q) => q.que === 'empieza'), s.texto).toBe(true);
      for (const q of c) expect(q.texto.length).toBeGreaterThan(5);
    }
  }, 60000);
  test('las causas siempre van antes', () => {
    for (const { e } of mundos) { const anio = new Map(e.sucesos.map((s) => [s.id, s.anio])); for (const s of e.sucesos) for (const c of s.causas) if (!(c < s.id && anio.get(c)! <= s.anio)) throw new Error(s.texto); }
  });
  test('se siembra y se tienen cabras, pero cada vez en otro momento; y hay cosas que se olvidan', () => {
    const cuando = (t: string) => mundos.map(({ e }) => e.sucesos.find((s) => s.que === 'tecnica' && s.tema === t)?.anio).filter((a) => a !== undefined);
    // Domesticar cabras es difícil: basta con que pase en una de cada tres.
    for (const [t, parte] of [['siembra', 0.8], ['cabras', 1 / 3]] as const) { const a = cuando(t); expect(a.length, t).toBeGreaterThanOrEqual(SEMILLAS * parte); expect(Math.max(...a) - Math.min(...a), t).toBeGreaterThan(400); }
    expect(mundos.some(({ e }) => e.sucesos.some((s) => s.que === 'olvido'))).toBe(true);
  });
  test('la tierra nunca da números imposibles', () => {
    for (const { e } of mundos) e.zonas.forEach((v, i) => {
      for (const n of Object.values(v)) if (!Number.isFinite(n) || n < 0) throw new Error(`Zona ${i}`);
      expect(v.bosque).toBeLessThanOrEqual(1);
      expect(v.caza).toBeLessThanOrEqual(zonas[i].caza * 1.35 + 1.5);
    });
  });
});
