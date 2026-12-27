import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { validarEpoca } from '../src/sim/datos/validar';
import { inventarioVacio } from '../src/sim/datos/inventario';
import { Reloj, direccionSol } from '../src/sim/tiempo';
import { epoca } from './ayuda';

describe('rigor de los datos', () => {
  test('toda ficha tiene fuente, época, región y certeza, o está marcada como pendiente', () => {
    expect(validarEpoca(epoca)).toEqual([]);
  });
  test('el validador detecta una ficha sin fuente y sin marcar', () => {
    const mala = structuredClone(epoca);
    mala.flora[0].respaldo.fuentes = [];
    expect(validarEpoca(mala).join()).toContain('sin fuente y sin marcar pendiente');
  });
  test('REALISMO.md recoge todas las fuentes', () => {
    const doc = readFileSync('REALISMO.md', 'utf8');
    expect(epoca.fuentes.filter((f) => !doc.includes(`| \`${f.id}\` |`)).map((f) => f.id)).toEqual([]);
  });
  test('el inventario empieza con las manos vacías y 5 huecos rápidos', () => {
    const i = inventarioVacio();
    expect(i.mano).toBeNull();
    expect(i.carga).toEqual([]);
    expect(i.barra).toHaveLength(5);
  });
});

describe('tiempo', () => {
  const def = epoca.info.tiempo;
  test('un día dura 10 minutos y un año 12 días', () => {
    const r = new Reloj(def, 0);
    r.avanzar(10 * 60);
    expect(r.dias).toBeCloseTo(1);
    r.avanzar(10 * 60 * 11);
    expect(r.anio).toBe(1);
  });
  test('el sol sale por el este, culmina al sur y de noche está bajo el horizonte', () => {
    const r = new Reloj(def, 0);
    r.fraccion = 0.25;
    expect(direccionSol(r)[0]).toBeGreaterThan(0.95);
    r.fraccion = 0.5;
    const m = direccionSol(r);
    expect(m[1]).toBeGreaterThan(0.7);
    expect(m[2]).toBeGreaterThan(0.4);
    r.fraccion = 0;
    expect(direccionSol(r)[1]).toBeLessThan(-0.5);
  });
});
