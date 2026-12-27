import { describe, expect, test } from 'vitest';
import { ConstructorParcelas, CASILLA, LADO_PARCELA, N, NIVEL_RAIZ, ladoNivel } from '../src/sim/mundo/malla';
import { claveParcela, seleccionar } from '../src/sim/mundo/parcelas';
import { crearAzar } from '../src/sim/nucleo/azar';
import { epoca, montar } from './ayuda';

const LADO = N + 1;
const SEMILLAS = [1, 77, 2024];

describe('generación', () => {
  test('la misma semilla da el mismo mundo y otra semilla da otro', () => {
    const a = montar(5), b = montar(5), c = montar(6);
    let distintos = 0;
    for (let i = 0; i < 200; i++) {
      const x = i * 19 - 1900, z = i * 13 - 1300;
      expect(a.gen.altura(x, z)).toBe(b.gen.altura(x, z));
      if (a.gen.altura(x, z) !== c.gen.altura(x, z)) distintos++;
    }
    expect(distintos).toBeGreaterThan(190);
    expect(a.sembrador.generar('alta', 2, 3)).toEqual(b.sembrador.generar('alta', 2, 3));
  });

  test.each(SEMILLAS)('semilla %i: los seis biomas ocupan un espacio apreciable', (s) => {
    const { gen } = montar(s);
    const n: Record<string, number> = {};
    let total = 0;
    for (let x = -2000; x <= 2000; x += 80) for (let z = -2000; z <= 2000; z += 80) {
      const b = gen.biomaDominante(x, z);
      n[b] = (n[b] ?? 0) + 1;
      total++;
    }
    for (const b of ['valle', 'bosque', 'estepa', 'marisma', 'colinas', 'montana']) {
      expect(n[b] / total, b).toBeGreaterThan(0.025);
    }
  });

  test.each(SEMILLAS)('semilla %i: el río baja siempre, lleva agua y no se desborda', (s) => {
    const { gen, suelo } = montar(s);
    const ag = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
    for (const r of gen.rios) {
      let secos = 0, fuera = 0, n = 0;
      for (let i = 1; i < r.x.length - 1; i++) {
        expect(r.nivel[i]).toBeLessThanOrEqual(r.nivel[i - 1] + 1e-6);
        if (Math.max(Math.abs(r.x[i]), Math.abs(r.z[i])) > epoca.mundo.lado / 2) continue;
        n++;
        if (gen.agua(r.x[i], r.z[i], ag).nivel - suelo.en(r.x[i], r.z[i]) < 0.7) secos++;
        // En la orilla (justo fuera del cauce) el terreno debe quedar por encima del agua.
        const dx = r.x[i + 1] - r.x[i], dz = r.z[i + 1] - r.z[i], l = Math.hypot(dx, dz);
        if (r.nivel[i] < 0.3) continue;
        // En la confluencia la "orilla" de un río cae dentro del otro.
        const c = { d: 0, nivel: 0, ancho: 0, dx: 0, dz: 0, caida: 0 };
        if (gen.rios.some((o) => o !== r && o.cerca(r.x[i], r.z[i], c).d < c.ancho + 25)) continue;
        for (const lado of [-1, 1]) {
          const d = (r.ancho[i] + 4.5) * lado;
          if (suelo.en(r.x[i] - (dz / l) * d, r.z[i] + (dx / l) * d) < r.nivel[i] - 0.15) fuera++;
        }
      }
      expect(secos / n).toBeLessThan(0.02);
      expect(fuera / n).toBeLessThan(0.02);
    }
  });

  test('los materiales especiales solo salen cerca de su hito', () => {
    const { sembrador } = montar(1);
    const v = epoca.mundo.hitos.find((h) => h.id === 'volcan')!;
    const id = sembrador.elementos.findIndex((e) => e.id === 'colada-obsidiana');
    const contar = (x: number, z: number) => {
      let n = 0;
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
        const c = sembrador.generar('alta', Math.floor(x / 64) + i, Math.floor(z / 64) + j);
        n += c.tipos.find((t) => t.elemento === id)?.cuantos ?? 0;
      }
      return n;
    };
    expect(contar(v.x, v.z)).toBeGreaterThan(20);
    expect(contar(-600, -600)).toBe(0);
  });
});

describe('terreno sin huecos', () => {
  const { gen, suelo } = montar(77);
  const con = new ConstructorParcelas(gen, epoca);

  test('las parcelas vecinas comparten exactamente el borde', () => {
    for (const nivel of [0, 2, 4]) {
      const a = con.construir(nivel, 0, 0), b = con.construir(nivel, 1, 0), c = con.construir(nivel, 0, 1);
      for (let i = 0; i < LADO; i++) {
        expect(a.posiciones[(i * LADO + N) * 3 + 1]).toBe(b.posiciones[i * LADO * 3 + 1]);
        expect(a.posiciones[(N * LADO + i) * 3 + 1]).toBe(c.posiciones[i * 3 + 1]);
      }
    }
  });

  test('una parcela fundida del todo coincide con su madre: el cambio de detalle no se nota', () => {
    const madre = con.construir(1, 1, -2);
    for (let k = 0; k < 4; k++) {
      const hija = con.construir(0, 2 + (k & 1), -4 + (k >> 1));
      const oi = (k & 1) * (N / 2), oj = (k >> 1) * (N / 2);
      for (let j = 0; j <= N; j += 2) for (let i = 0; i <= N; i += 2) {
        const v = j * LADO + i;
        expect(hija.fundido[v]).toBe(0);
        expect(hija.posiciones[v * 3 + 1]).toBe(madre.posiciones[((oj + j / 2) * LADO + oi + i / 2) * 3 + 1]);
      }
    }
  });

  test('el personaje pisa justo lo que se dibuja', () => {
    const p = con.construir(0, 3, 2);
    for (let j = 0; j < N; j += 3) for (let i = 0; i < N; i += 3) {
      const h = p.posiciones[(j * LADO + i) * 3 + 1];
      expect(suelo.en(3 * LADO_PARCELA + i * CASILLA, 2 * LADO_PARCELA + j * CASILLA)).toBeCloseTo(h, 4);
    }
  });

  test('se dibuja siempre todo el territorio, sin huecos ni solapes, aunque falten parcelas por cargar', () => {
    const azar = crearAzar(9);
    const total = (ladoNivel(NIVEL_RAIZ) * 2) ** 2;
    for (let caso = 0; caso < 60; caso++) {
      const x = (azar() - 0.5) * 4096, z = (azar() - 0.5) * 4096, corte = azar();
      const raiz = Math.floor(claveParcela(NIVEL_RAIZ, -512, -512));
      const listas = new Map<number, boolean>();
      const { dibujar } = seleccionar(x, z, 1.5, (k) => {
        if (k >= raiz) return true;
        if (!listas.has(k)) listas.set(k, azar() < 0.5 + corte / 2);
        return listas.get(k)!;
      });
      let area = 0;
      const vistos = new Set<string>();
      for (const p of dibujar) {
        area += ladoNivel(p.nivel) ** 2;
        // Ninguna antecesora puede estar también en la lista (sería un solape).
        for (let n = p.nivel, i = p.ix, j = p.iz; n <= NIVEL_RAIZ; n++, i >>= 1, j >>= 1) {
          if (n > p.nivel) expect(vistos.has(`${n},${i},${j}`)).toBe(false);
        }
        vistos.add(`${p.nivel},${p.ix},${p.iz}`);
      }
      expect(area).toBe(total);
      expect(vistos.size).toBe(dibujar.length);
    }
  });
});
