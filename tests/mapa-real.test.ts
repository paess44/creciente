import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { validarEpoca } from '../src/sim/datos/validar';
import { enUso } from '../src/sim/datos/hitos';
import { BIOMAS } from '../src/sim/datos/tipos';
import { ConstructorParcelas, LADO_PARCELA, N, ladoNivel } from '../src/sim/mundo/malla';
import { Sembrador } from '../src/sim/mundo/plantas';
import { Caminos } from '../src/sim/mundo/caminos';
import { celdaDe, P, REJILLA } from '../src/sim/mundo/real/atlas';
import { AFUERAS } from '../src/sim/mundo/generador';
import mapa from '../src/epocas/creciente-fertil/mapa/mapa.json';
import { aguaDulce, atlas, epoca, LIMITE, montar } from './ayuda-real';

const SEMILLAS = [1, 77, 2024];
const agua = () => ({ nivel: 0, corrienteX: 0, corrienteZ: 0, salada: false });
const paisaje = (x: number, z: number) => atlas.paisajes[celdaDe(x, z)];

describe('los datos del mapa', () => {
  test('la época en el mapa real pasa las mismas comprobaciones que la de siempre', () => {
    expect(validarEpoca(epoca)).toEqual([]);
  });
  test('se desempaqueta sin perder nada', () => {
    const D = 'src/epocas/creciente-fertil/mapa/', b = readFileSync(D + 'alturas.bin');
    // Lejos de las orillas, que se retocan, las alturas son las del archivo.
    let distintas = 0;
    for (let k = 0; k < REJILLA * REJILLA; k += 7) if (!atlas.cuerpo[k] && atlas.alturas[k] !== b.readInt16LE(k * 2)) distintas++;
    expect(distintas).toBe(0);
    expect(Buffer.compare(Buffer.from(atlas.paisajes), readFileSync(D + 'paisajes.bin'))).toBe(0);
    expect(Buffer.compare(Buffer.from(atlas.futura), readFileSync(D + 'costa_futura.bin'))).toBe(0);
  });
  test('el Mediterráneo queda al oeste, el Zagros al este, y el norte arriba', () => {
    const { gen } = montar(77);
    const ag = agua();
    // Frente a la gente de la Orilla: mar al oeste y tierra al este.
    expect(paisaje(-5000, -1260)).toBe(P.mar);
    expect(gen.agua(-5000, -1260, ag).nivel - gen.altura(-5000, -1260)).toBeGreaterThan(5);
    expect(ag.salada).toBe(true);
    const media = (x: number, z: number) => { let s = 0; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) s += gen.altura(x + a * 60, z + b * 60); return s / 81; };
    // A la misma latitud, la sierra del este está muy por encima de la llanura del centro.
    expect(media(4500, 200)).toBeGreaterThan(media(2300, 200) + 100);
    // La meseta de Anatolia, al norte; el desierto, al sur.
    expect(media(-2500, -4500)).toBeGreaterThan(170);
    expect(paisaje(-1000, 3500)).toBe(P.desierto);
    // Los ríos bajan hacia el sudeste.
    const e = gen.cursos.find((c) => c.nombre === 'Éufrates')!.rio, n = e.x.length - 1;
    expect(e.x[n]).toBeGreaterThan(e.x[0]);
    expect(e.z[n]).toBeGreaterThan(e.z[0]);
  });
  test('el fondo del Golfo sigue seco y se sabe qué cubrirá el mar', () => {
    const { gen } = montar(77);
    let n = 0;
    for (let x = 4000; x < 5980; x += 40) for (let z = 3500; z < 5980; z += 40) if (gen.seraMar(x, z)) { n++; expect(gen.altura(x, z)).toBeGreaterThan(0); }
    expect(n).toBeGreaterThan(100);
  });
  test('todos los paisajes del juego tienen sitio', () => {
    const { gen } = montar(5), n: Record<string, number> = {};
    for (let x = -5900; x <= 5900; x += 240) for (let z = -5900; z <= 5900; z += 240) { const b = gen.biomaDominante(x, z); n[b] = (n[b] ?? 0) + 1; }
    for (const b of BIOMAS) expect(n[b] ?? 0, b).toBeGreaterThan(8);
    expect(AFUERAS.every((b) => n[b])).toBe(true);
  });
});

describe.each(SEMILLAS)('mapa real, semilla %i', (s) => {
  test('ningún río sube, todos llevan agua y ninguno se derrama', () => {
    const { gen, suelo } = montar(s), ag = agua();
    for (const { nombre, rio: r } of gen.cursos) {
      let secos = 0, fuera = 0, n = 0, orillas = 0;
      for (let i = 1; i < r.x.length - 1; i++) {
        expect(r.nivel[i], `${nombre} en ${r.x[i] | 0},${r.z[i] | 0}`).toBeLessThanOrEqual(r.nivel[i - 1] + 1e-6);
        if (Math.max(Math.abs(r.x[i]), Math.abs(r.z[i])) > LIMITE || i % 3) continue;
        n++;
        if (gen.agua(r.x[i], r.z[i], ag).nivel - suelo.en(r.x[i], r.z[i]) < 0.25) secos++;
        // Donde se junta con otra agua no hay orilla propia.
        if (atlas.cuerpo[celdaDe(r.x[i], r.z[i])]) continue;
        const c = { d: 0, nivel: 0, ancho: 0, dx: 0, dz: 0, caida: 0 };
        if (gen.rios.some((o) => o !== r && o.cerca(r.x[i], r.z[i], c).d < c.ancho + 40)) continue;
        const dx = r.x[i + 1] - r.x[i], dz = r.z[i + 1] - r.z[i], l = Math.hypot(dx, dz) || 1;
        for (const lado of [-1, 1]) {
          orillas++;
          const d = (r.ancho[i] + 6) * lado;
          // Cuenta el agua que tiene enfrente: en un rápido o una curva cerrada no es la de este punto.
          const x = r.x[i] - (dz / l) * d, z = r.z[i] + (dx / l) * d;
          r.cerca(x, z, c);
          if (c.d > c.ancho + 3 && suelo.en(x, z) < c.nivel - 0.15) fuera++;
        }
      }
      expect(secos / n, `${nombre} seco`).toBeLessThan(0.02);
      expect(fuera / Math.max(1, orillas), `${nombre} derramado`).toBeLessThan(0.03);
    }
  });
  test('el agua que se dibuja es la que hay: ninguna lámina flota sobre un valle seco', () => {
    const { gen } = montar(s), ag = agua();
    let flotan = 0, n = 0, donde = '';
    for (const l of gen.laminas()) for (let t = 0; t < l.indices.length; t += 21) {
      const [a, b, c] = [0, 1, 2].map((k) => l.indices[t + k] * 3), p = l.posiciones;
      const x = (p[a] + p[b] + p[c]) / 3, y = (p[a + 1] + p[b + 1] + p[c + 1]) / 3, z = (p[a + 2] + p[b + 2] + p[c + 2]) / 3;
      n++;
      if (y - gen.altura(x, z) > 1.5 && gen.agua(x, z, ag).nivel < y - 1.5) { flotan++; donde += ` ${x | 0},${z | 0}(${y.toFixed(0)})`; }
    }
    expect(flotan / n, donde.slice(0, 400)).toBeLessThan(0.0005);
  });
  test('cada río se puede cruzar a pie por algún vado cercano', () => {
    const { gen } = montar(s), ag = agua();
    gen.cursos.forEach((c, i) => {
      const v = gen.vados[i].filter((q) => Math.max(Math.abs(q.x), Math.abs(q.z)) < LIMITE);
      for (const q of v) if (!atlas.cuerpo[celdaDe(q.x, q.z)]) expect(gen.agua(q.x, q.z, ag).nivel - gen.altura(q.x, q.z), `${c.nombre} ${q.x | 0},${q.z | 0}`).toBeLessThan(1.5);
      expect(v.length, c.nombre).toBeGreaterThan(0);
    });
  });
  test('lagos y oasis tienen agua a su nivel, y bajo el nivel del mar no aparece mar', () => {
    const { gen } = montar(s), ag = agua();
    for (const l of mapa.lagos) {
      const id = atlas.cuerpos.findIndex((c) => c.nombre === l.nombre) + 1;
      expect(id, l.nombre).toBeGreaterThan(0);
      let n = 0, bien = 0;
      for (let k = 0; k < REJILLA * REJILLA; k += 5) {
        if (atlas.cuerpo[k] !== id || atlas.paisajes[k] !== P.lago) continue;
        const x = ((k % REJILLA) + 0.5) * mapa.metros_por_celda - 6000, z = (Math.floor(k / REJILLA) + 0.5) * mapa.metros_por_celda - 6000;
        n++;
        gen.agua(x, z, ag);
        if (Math.abs(ag.nivel - l.nivel_m) < 0.4 && gen.altura(x, z) < l.nivel_m && ag.salada === !l.dulce) bien++;
      }
      expect(bien / n, l.nombre).toBeGreaterThan(0.85);
    }
    for (const o of mapa.oasis) {
      expect(Math.abs(gen.agua(o.x, o.z, ag).nivel - o.nivel_m), o.nombre).toBeLessThan(0.4);
      expect(gen.altura(o.x, o.z)).toBeLessThan(o.nivel_m - 0.5);
    }
    // El valle del Jordán está más bajo que el mar: junto a Jericó se anda en seco.
    const j = mapa.lugares.find((l) => l.id === 'jerico')!;
    expect(gen.altura(j.x, j.z)).toBeLessThan(0);
    expect(gen.agua(j.x, j.z, ag).nivel).toBeLessThan(gen.altura(j.x, j.z));
  });
  test('tribus y lugares están en seco, con agua dulce cerca de cada tribu, y se llega andando a todos', () => {
    const { gen } = montar(s), ag = agua();
    const caminos = new Caminos(gen);
    const i = epoca.mundo.inicio;
    const sitios = [
      ...mapa.tribus.map((t) => ({ id: `tribu ${t.id}`, x: t.x, z: t.z, tribu: true })),
      ...mapa.lugares.map((l) => ({ id: l.id, x: l.x, z: l.z, tribu: false })),
      ...epoca.mundo.hitos.map((h) => ({ id: h.id, x: h.x, z: h.z, tribu: false })),
      ...gen.colocados.map((h) => ({ id: h.hito, x: h.x, z: h.z, tribu: false })),
    ];
    for (const q of sitios) {
      expect(gen.agua(q.x, q.z, ag).nivel, q.id).toBeLessThan(gen.altura(q.x, q.z) + 0.02);
      if (q.tribu) expect(aguaDulce(gen, q.x, q.z), q.id).toBeLessThan(250);
      expect(caminos.buscar(i.x, i.z, q.x, q.z), `camino a ${q.id}`).not.toBeNull();
    }
  });
  test('cada paisaje tiene sus plantas y sus piedras, y no crecen dentro del agua', () => {
    const { gen, suelo } = montar(s), sem = new Sembrador(gen, suelo, epoca), ag = agua();
    const hay = (x: number, z: number) => {
      const r: Record<string, number> = {};
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const c = sem.generar('alta', Math.floor(x / 64) + a, Math.floor(z / 64) + b);
        for (const t of c.tipos) {
          r[sem.elementos[t.elemento].id] = (r[sem.elementos[t.elemento].id] ?? 0) + t.cuantos;
          for (let k = t.desde; k < t.desde + t.cuantos; k++) expect(gen.agua(c.datos[k * 4], c.datos[k * 4 + 2], ag).nivel - c.datos[k * 4 + 1]).toBeLessThan(1);
        }
      }
      return r;
    };
    const h = (id: string) => epoca.mundo.hitos.find((q) => q.id === id)!;
    const de = (id: string) => hay(h(id).x, h(id).z);
    expect(de('cedros').cedro).toBeGreaterThan(5);
    expect(de('oasis').palmera).toBeGreaterThan(2);
    expect(de('volcan')['colada-obsidiana']).toBeGreaterThan(5);
    expect(de('ergani')['afloramiento-malaquita']).toBeGreaterThan(0);
    expect(de('cueva-este').roble).toBeGreaterThan(5);
    expect(hay(epoca.mundo.inicio.x, epoca.mundo.inicio.z).alamo).toBeGreaterThan(5);
  });
  test('no hay huecos entre zonas del terreno, tampoco entre niveles de detalle', () => {
    const { gen } = montar(s), c = new ConstructorParcelas(gen, epoca), L = N + 1;
    const alto = (d: { posiciones: Float32Array }, i: number, j: number) => d.posiciones[(j * L + i) * 3 + 1];
    for (const [ix, iz] of [[-19, -13], [-34, -10], [7, -31], [27, 26], [-36, 21], [40, 5]]) {
      const a = c.construir(0, ix, iz), e = c.construir(0, ix + 1, iz), sur = c.construir(0, ix, iz + 1);
      for (let k = 0; k <= N; k++) {
        expect(alto(a, N, k)).toBe(alto(e, 0, k));
        expect(alto(a, k, N)).toBe(alto(sur, k, 0));
      }
      // Al fundirse, el detalle fino coincide con la parcela del nivel de arriba.
      const p = c.construir(1, ix >> 1, iz >> 1), ox = (ix & 1) * (N / 2), oz = (iz & 1) * (N / 2);
      for (let j = 0; j <= N; j += 2) for (let i = 0; i <= N; i += 2) expect(Math.abs(alto(a, i, j) - alto(p, ox + i / 2, oz + j / 2))).toBeLessThan(1e-3);
      expect(ladoNivel(0)).toBe(LADO_PARCELA);
    }
  });
});

test('la semilla solo cambia el detalle: la forma del terreno es la misma', () => {
  const a = montar(1).gen, b = montar(2024).gen;
  let suma = 0, max = 0, n = 0;
  for (let x = -5900; x <= 5900; x += 170) for (let z = -5900; z <= 5900; z += 170) { const d = Math.abs(a.altura(x, z) - b.altura(x, z)); suma += d; max = Math.max(max, d); n++; }
  expect(suma / n).toBeGreaterThan(0.1);
  expect(suma / n).toBeLessThan(3);
  expect(max).toBeLessThan(30);
});

test('un sitio que aún no existe no se nombra ni se descubre', () => {
  const de = (id: string) => epoca.mundo.hitos.find((h) => h.id === id)!;
  expect(enUso(de('uruk'), epoca, { anio: 0 })).toBe(false);
  expect(enUso(de('uruk'), epoca, { anio: 6000 })).toBe(true);
  expect(enUso(de('gobekli_tepe'), epoca, { anio: 0 })).toBe(false);
  expect(enUso(de('abu_hureyra'), epoca, { anio: 0 })).toBe(true);
});
