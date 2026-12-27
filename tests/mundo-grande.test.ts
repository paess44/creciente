import { describe, expect, test } from 'vitest';
import { BIOMAS } from '../src/sim/datos/tipos';
import { montar, epoca } from './ayuda';
import { huella } from './huella';
import antes from './huella.json';

describe('el mundo grande', () => {
  test('los 4 km de las primeras partidas no han cambiado: ni el suelo, ni los paisajes, ni una planta', () => {
    expect([77, 5].map(huella)).toEqual(antes);
  });

  test.each([1, 77, 2024])('semilla %i: hay diez paisajes, y cada uno tiene sitio de sobra', (s) => {
    const { gen } = montar(s);
    const n: Record<string, number> = {};
    let total = 0;
    const L = epoca.mundo.lado / 2 - 40;
    for (let x = -L; x <= L; x += 240) for (let z = -L; z <= L; z += 240) {
      if (gen.altura(x, z) < 0) { n.mar = (n.mar ?? 0) + 1; total++; continue; }
      const b = gen.biomaDominante(x, z);
      n[b] = (n[b] ?? 0) + 1;
      total++;
    }
    for (const b of ['desierto', 'costa', 'cedros', 'meseta']) expect(n[b] / total, b).toBeGreaterThan(0.035);
    expect(n.mar / total).toBeGreaterThan(0.03);
    expect(Object.keys(n).length).toBeGreaterThanOrEqual(BIOMAS.length);
  });

  test.each([1, 77, 2024])('semilla %i: el oasis y el lago alto tienen agua, el salar no y el mar está donde toca', (s) => {
    const { gen, suelo } = montar(s);
    const ag = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
    for (const l of epoca.mundo.lagos) {
      const hondo = gen.agua(l.x, l.z, ag).nivel - suelo.en(l.x, l.z);
      if (l.seco) expect(hondo).toBeLessThan(-4);
      else {
        expect(hondo).toBeGreaterThan(1);
        // Por fuera de la orilla el suelo está por encima del agua: no se derrama.
        for (let a = 0; a < 6.28; a += 0.2) {
          const R = l.radio * 1.35;
          expect(suelo.en(l.x + Math.sin(a) * R, l.z + Math.cos(a) * R)).toBeGreaterThan(l.nivel - 0.05);
        }
      }
    }
    expect(suelo.en(-5900, 1100)).toBeLessThan(-6);
    expect(suelo.en(-3500, 700)).toBeGreaterThan(0);
  });
});
