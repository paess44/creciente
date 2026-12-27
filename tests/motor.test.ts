import { describe, expect, test } from 'vitest';
import { cronologia } from '../src/epocas/creciente-fertil/cronologia';
import crudo from '../src/epocas/creciente-fertil/motor.json';
import mapa from '../src/epocas/creciente-fertil/mapa/mapa.json';
import { crearAzar } from '../src/sim/nucleo/azar';
import { aGrupo, aPersonas, cuantos, nombreDe, pasar, total, vivos } from '../src/sim/motor/gente';
import { Motor } from '../src/sim/motor/motor';
import { cadena, efectos, fecha } from '../src/sim/motor/sucesos';
import type { DatosMotor, EstadoMotor } from '../src/sim/motor/tipos';
import { habitable, zonaEn } from '../src/sim/motor/zonas';
import { datos, motor, vivir, zonas } from './ayuda-motor';

/** Las cifras del mundo, sin nombres propios. */
const cifras = (e: EstadoMotor) => JSON.stringify([e.zonas, e.nacidos, e.muertos, e.grupos.map(({ conocidas: _, nombre: _n, pueblo: _p, ...g }) => g)]);
const con = (cambio: (d: DatosMotor) => void) => { const d = structuredClone(datos); cambio(d); return new Motor(d, zonas); };

describe('zonas del mapa real', () => {
  test('cada tribu empieza en su sitio, en tierra y con comida', () => {
    for (const t of datos.tribus) {
      const m = mapa.tribus.find((q) => q.id === t.id)!;
      expect(t.zona).toBe(zonaEn(m.x, m.z));
      expect(habitable(zonas[t.zona]), t.id).toBe(true);
    }
    expect(new Set(datos.tribus.map((t) => t.zona)).size).toBe(6);
  });
  test('las vecinas lo son en los dos sentidos y no hay mar entre ellas', () => {
    for (const z of zonas) for (const v of z.vecinas) { expect(zonas[v].vecinas).toContain(z.id); expect(habitable(zonas[v])).toBe(true); }
  });
  test('todos los paisajes del mapa están contemplados', () => expect(Object.keys(crudo.paisajes).sort()).toEqual([...mapa.paisajes].sort()));
});

describe('población cerrada', () => {
  test('año a año, la gente que hay es la del principio más nacimientos menos muertes', () => {
    const e = motor.nuevo(4);
    expect(total(e)).toBe(84);
    for (let i = 0; i < 700; i++) {
      motor.avanzar(e);
      if (total(e) !== e.iniciales + e.nacidos - e.muertos) throw new Error(`No cuadra el año ${i}`);
      for (const g of e.grupos) for (const n of [...g.mujeres, ...g.hombres]) if (!Number.isInteger(n) || n < 0) throw new Error(`Cuenta rara en ${g.nombre}: ${n}`);
      for (const g of e.grupos) if (g.fin !== undefined && cuantos(g)) throw new Error(`Queda gente en un grupo que ya no existe: ${g.nombre}`);
    }
  });
  test('pasar a alguien de un grupo a otro no cambia el total', () => {
    const e = vivir(2, 60), [a, b] = vivos(e), antes = total(e), edad = a.mujeres.findIndex((n) => n > 0);
    pasar(a, b, 'm', edad, e.anio, crearAzar(1));
    expect(total(e)).toBe(antes);
    expect(b.raices.reduce((x, y) => x + y)).toBeCloseTo(1, 6);
  });
  test('de grupo a personas y vuelta: mismas cifras, y nadie repite nombre', () => {
    const e = vivir(3, 400), nombres: string[] = [];
    for (const g of vivos(e)) {
      const antes = JSON.stringify([g.mujeres, g.hombres]), gente = aPersonas(e, g);
      expect(gente.length).toBe(cuantos(g));
      nombres.push(...gente.map((p) => p.nombre));
      aGrupo(e, g, gente);
      expect(JSON.stringify([g.mujeres, g.hombres])).toBe(antes);
    }
    expect(new Set(nombres).size).toBe(total(e));
    expect(new Set(Array.from({ length: 20000 }, (_, i) => nombreDe(7, i))).size).toBe(20000);
  });
  test('acercarse no cambia lo que va a pasar, y quien ya tenía nombre lo conserva', () => {
    const a = vivir(5, 200), b = structuredClone(a);
    const vistos = new Map(vivos(b).flatMap((g) => aPersonas(b, g)).map((p) => [p.id, p.nombre]));
    for (let i = 0; i < 30; i++) { motor.avanzar(a); motor.avanzar(b); }
    expect(cifras(b)).toBe(cifras(a));
    let siguen = 0;
    for (const g of vivos(b)) {
      const viejas = g.conocidas.filter((p) => vistos.has(p.id)).length, gente = aPersonas(b, g);
      expect(gente.length).toBe(cuantos(g));
      for (const p of gente) if (vistos.has(p.id)) expect(p.nombre).toBe(vistos.get(p.id));
      siguen += viejas;
    }
    expect(siguen).toBeGreaterThan(10);
  });
});

describe('reglas del mundo', () => {
  test('con la misma semilla sale lo mismo; guardar a mitad y seguir, también', () => {
    const a = vivir(9, 500), b = vivir(9, 220), c = JSON.parse(JSON.stringify(b)) as EstadoMotor;
    for (let i = 0; i < 280; i++) motor.avanzar(c);
    expect(JSON.stringify(c)).toBe(JSON.stringify(a));
    expect(cifras(vivir(10, 500))).not.toBe(cifras(a));
  });
  test('ninguna tribu tiene ventaja por ser quien es: con otro nombre salen las mismas cifras', () => {
    const otras = con((d) => { const l = d.tribus.map((t) => [t.id, t.nombre]); d.tribus.forEach((t, i) => { [t.id, t.nombre] = l[(i + 2) % 6]; }); });
    expect(cifras(vivir(6, 700, otras))).toBe(cifras(vivir(6, 700)));
  });
  test('el año del calendario no enseña nada: solo cuenta lo que pasa', () => {
    const otro = con((d) => { d.anioInicial += 3000; d.clima = d.clima.map(([a, v]) => [a + 3000, v]); });
    expect(cifras(vivir(8, 900, otro))).toBe(cifras(vivir(8, 900)));
  });
  test('sin cereal nadie siembra, y sin crías nadie tiene rebaño', () => {
    const sin = con((d) => { for (const p of Object.values(d.paisajes)) if (p) { p.cereal = 0; p.crias = 0; } }), z = zonas.map((q) => ({ ...q, cereal: 0, crias: 0 }));
    const e = vivir(1, 1500, new Motor(sin.d, z));
    expect(e.sucesos.filter((s) => s.que === 'tecnica' && ['siembra', 'cabras'].includes(s.tema!))).toEqual([]);
    expect(e.sucesos.some((s) => s.que === 'tecnica')).toBe(true);
  });
  test('la caza no sale de la nada: donde se acaba y no hay al lado, no vuelve', () => {
    const e = motor.nuevo(1);
    e.grupos.forEach((g) => { g.fin = 0; });
    for (const z of e.zonas) z.caza = 0;
    for (let i = 0; i < 200; i++) motor.avanzar(e);
    expect(Math.max(...e.zonas.map((z) => z.caza))).toBe(0);
    const k = datos.tribus[0].zona;
    e.zonas[k].caza = 5;
    for (let i = 0; i < 60; i++) motor.avanzar(e);
    expect(zonas[k].vecinas.some((v) => e.zonas[v].caza > 1)).toBe(true);
  });
  test('sin nadie, la tierra se recupera: poco a poco el bosque y el suelo', () => {
    const e = motor.nuevo(1), k = datos.tribus[1].zona;
    e.grupos.forEach((g) => { g.fin = 0; });
    e.zonas[k].bosque = 0.2; e.zonas[k].suelo = 0.3;
    for (let i = 0; i < 25; i++) motor.avanzar(e);
    expect(e.zonas[k].bosque).toBeLessThan(0.6);
    for (let i = 0; i < 400; i++) motor.avanzar(e);
    expect(e.zonas[k].bosque).toBeGreaterThan(0.7);
    expect(e.zonas[k].suelo).toBeGreaterThan(0.9);
  });
});

describe('técnicas', () => {
  test('son diez, existen en la cronología y piden como poco lo mismo que ella', () => {
    expect(datos.tecnicas).toHaveLength(10);
    const ids = new Set(datos.tecnicas.map((t) => t.id));
    for (const t of datos.tecnicas) {
      const f = cronologia.fichas.find((q) => q.id === t.id);
      expect(f, t.id).toBeDefined();
      for (const r of f!.requiere.tecnicas) if (ids.has(r)) expect(t.requiere, t.id).toContain(r);
      expect(t.gente).toBeGreaterThanOrEqual(Math.min(6, f!.requiere.gente ?? 1));
    }
  });
  test('los apoyos citan fuentes que existen', () => {
    const hay = new Set(cronologia.fuentes.map((f) => f.id));
    for (const r of crudo.respaldo) for (const f of r.fuentes) expect(hay.has(f), f).toBe(true);
  });
  test('un suceso se puede seguir hacia atrás y hacia delante', () => {
    const e = vivir(1, 1200), t = e.sucesos.find((s) => s.que === 'tecnica' && s.causas.length > 1)!;
    const c = cadena(e, t.id);
    expect(c.length).toBeGreaterThan(2);
    expect(c.at(-1)).toBe(t);
    expect(efectos(e, c[0].id)).toContainEqual(expect.objectContaining({ id: expect.any(Number) }));
    expect(fecha(-9500)).toBe('9500 a. C.');
    expect(fecha(-10000)).toBe('10.000 a. C.');
  });
});
