import { describe, expect, test } from 'vitest';
import { cronologia as c } from '../src/epocas/creciente-fertil/cronologia';
import { crecienteFertil } from '../src/epocas/creciente-fertil';
import { alcanzables, circulos, citadas, documento, revisar, type FichaTecnica } from '../src/sim/cronologia';

const con = (id: string, cambio: (f: FichaTecnica) => void) => {
  const copia = structuredClone(c);
  cambio(copia.fichas.find((f) => f.id === id)!);
  return revisar(copia);
};

describe('cronología', () => {
  test('el árbol entero no tiene problemas', () => expect(revisar(c)).toEqual([]));
  test('son ocho etapas seguidas, y todas tienen técnicas y un hito con varias condiciones', () => {
    expect(c.etapas.map((e) => e.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    c.etapas.forEach((e, i) => {
      if (i) expect(e.desde).toBe(c.etapas[i - 1].hasta);
      expect(e.hito.condiciones.length).toBeGreaterThan(1);
      expect(c.fichas.some((f) => f.etapa === e.id)).toBe(true);
    });
  });
  test('sin sílex se cae casi todo; sin estaño, solo el final', () => {
    const sin = (r: string) => alcanzables({ fichas: c.fichas, recursos: c.recursos.filter((x) => x.id !== r) });
    expect(sin('silex').size).toBeLessThan(c.fichas.length / 4);
    expect(c.fichas.filter((f) => !sin('estano').has(f.id)).every((f) => f.etapa === 8)).toBe(true);
  });
  test('todo lo que ya se puede fabricar en el juego tiene su ficha, y solo una', () => {
    const enlaces = c.fichas.flatMap((f) => f.juego ?? []);
    expect([...enlaces].sort()).toEqual(crecienteFertil.tecnicas.map((t) => t.id).sort());
  });
  test('las edades de la interfaz existen', () => {
    const edades = crecienteFertil.info.edades.map((e) => e.id);
    for (const e of c.etapas) expect(edades).toContain(e.edad);
  });
  test('no sobra ninguna fuente de la cronología', () => {
    const usadas = citadas(c);
    const propias = c.fuentes.slice(crecienteFertil.fuentes.length);
    expect(propias.filter((f) => !usadas.has(f.id)).map((f) => f.id)).toEqual([]);
  });
  test('CRONOLOGIA.md está al día (si falla: npm run cronologia)', async () => {
    await expect(documento(c)).toMatchFileSnapshot('../CRONOLOGIA.md');
  });
});

describe('el revisor detecta', () => {
  test('círculos', () => {
    expect(con('cordel', (f) => { f.requiere.tecnicas = ['cesteria']; }).some((x) => x.startsWith('círculo'))).toBe(true);
    expect(circulos(c.fichas)).toEqual([]);
  });
  test('técnicas imposibles de alcanzar', () => {
    const m = con('moler', (f) => { f.requiere.materiales.push('harina'); });
    expect(m).toContain('moler: imposible de alcanzar');
    expect(m).toContain('pan: imposible de alcanzar');
  });
  test('fichas sin fuente ni pendiente', () => {
    expect(con('trampas', (f) => { delete f.respaldo.pendiente; })).toEqual(['trampas: sin fuente y sin marcar como pendiente']);
  });
  test('fechas fuera de su etapa, requisitos del futuro y fichas incompletas', () => {
    expect(con('vela', (f) => { f.etapa = 8; }).some((x) => x.includes('no cae en la etapa 8'))).toBe(true);
    expect(con('siega', (f) => { f.requiere.tecnicas.push('horno'); }).some((x) => x.includes('etapa posterior'))).toBe(true);
    expect(con('pan', (f) => { delete f.pistas; })).toEqual(['pan: ficha incompleta']);
  });
});
