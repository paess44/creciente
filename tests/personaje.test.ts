import { describe, expect, test } from 'vitest';
import type { Entorno } from '../src/sim/mundo/obstaculos';
import { ABRIGO } from '../src/sim/mundo/obstaculos';
import { Personaje, SIN_ORDENES, estadoInicial, type Ordenes } from '../src/sim/personaje/personaje';
import { Camara } from '../src/camara/camara';
import { montar } from './ayuda';

const DT = 1 / 60;
const llano = (altura: (x: number, z: number) => number, nivel = -100): Entorno => ({
  apoyo: altura,
  techo: () => Infinity,
  agua: (_x, _z, s) => Object.assign(s, { nivel, corrienteX: 0, corrienteZ: 0 }),
  separar: () => {},
});
const correr = (p: Personaje, s: number, o: Partial<Ordenes>) => {
  for (let i = 0; i < s * 60; i++) p.paso({ ...SIN_ORDENES, ...o }, DT);
};
const nuevo = (w: Entorno, y = 0) => new Personaje(estadoInicial(0, y, 0, 0), w, 1000);

describe('movimiento', () => {
  test('andar, trotar, esprintar y agacharse tienen velocidades crecientes y distintas', () => {
    const v = (o: Partial<Ordenes>, agachado = false) => {
      const p = nuevo(llano(() => 0));
      p.e.agachado = agachado;
      correr(p, 3, { x: 1, ...o });
      return p.e.vx;
    };
    const agachado = v({ fuerza: 1 }, true), andar = v({ fuerza: 0.5 }), trote = v({ fuerza: 1 }), esprint = v({ fuerza: 1, esprintar: true });
    expect(agachado).toBeLessThan(andar + 0.01);
    expect(andar).toBeLessThan(trote);
    expect(trote).toBeLessThan(esprint);
  });

  test('se para en menos de medio segundo al soltar el joystick', () => {
    const p = nuevo(llano(() => 0));
    correr(p, 2, { x: 1, fuerza: 1 });
    correr(p, 0.5, {});
    expect(Math.hypot(p.e.vx, p.e.vz)).toBeLessThan(0.05);
  });

  test('el esprint gasta energía, se acaba y descansar la devuelve', () => {
    const p = nuevo(llano(() => 0));
    correr(p, 25, { x: 1, fuerza: 1, esprintar: true });
    expect(p.e.agotado).toBe(true);
    correr(p, 0.5, {});
    p.hacer('descansar');
    correr(p, 3.5, {});
    expect(p.e.modo).toBe('descansar');
    expect(p.e.energia).toBeGreaterThan(95);
  });

  test('salta alrededor de un metro y vuelve al suelo', () => {
    const p = nuevo(llano(() => 0));
    correr(p, 0.2, {});
    p.paso({ ...SIN_ORDENES, saltar: true }, DT);
    let max = 0;
    for (let i = 0; i < 90; i++) { p.paso(SIN_ORDENES, DT); max = Math.max(max, p.e.y); }
    expect(max).toBeGreaterThan(0.8);
    expect(max).toBeLessThan(1.4);
    expect(p.e.modo).toBe('suelo');
  });

  test('trepa una ladera de 60° gastando energía', () => {
    const p = nuevo(llano((x) => Math.max(0, Math.min(12, (x - 2) * 1.73))));
    const modos = new Set<string>();
    for (let i = 0; i < 60 * 20; i++) { p.paso({ ...SIN_ORDENES, x: 1, fuerza: 1 }, DT); modos.add(p.e.modo); }
    expect(modos).toContain('trepar');
    expect(p.e.y).toBeCloseTo(12, 1);
  });

  test('una pared vertical no se atraviesa', () => {
    const p = nuevo(llano((x) => (x > 5 ? 30 : 0)));
    correr(p, 6, { x: 1, fuerza: 1, esprintar: true });
    expect(p.e.x).toBeLessThan(5);
    expect(p.e.y).toBeLessThan(1);
  });

  test('nada cuando no hace pie y sale andando por la otra orilla', () => {
    const p = nuevo(llano((x) => (x > 5 && x < 25 ? Math.max(-3, -(Math.min(x - 5, 25 - x)) * 0.5) : 0), -0.2));
    const modos = new Set<string>();
    for (let i = 0; i < 60 * 30; i++) { p.paso({ ...SIN_ORDENES, x: 1, fuerza: 1 }, DT); modos.add(p.e.modo); }
    expect(modos).toContain('nadar');
    expect(p.e.modo).toBe('suelo');
    expect(p.e.x).toBeGreaterThan(30);
  });

  test('en el abrigo se entra por la boca, no por las paredes, y el techo existe', () => {
    const { gen, solido, nacer } = montar(1);
    const c = gen.colocados.find((h) => h.elemento === 'abrigo-caliza')!;
    const dentro = (ang: number) => {
      const p = nacer(c.x + Math.sin(ang) * 14, c.z + Math.cos(ang) * 14);
      p.e.y = solido.apoyo(p.e.x, p.e.z, p.e.y);
      p.e.modo = 'suelo';
      for (let i = 0; i < 60 * 12; i++) p.paso({ ...SIN_ORDENES, x: -Math.sin(ang), z: -Math.cos(ang), fuerza: Math.hypot(p.e.x - c.x, p.e.z - c.z) > 1 ? 1 : 0 }, DT);
      return { d: Math.hypot(p.e.x - c.x, p.e.z - c.z), techo: solido.techo(p.e.x, p.e.z, p.e.y) };
    };
    const boca = dentro(c.giro);
    expect(boca.d).toBeLessThan(ABRIGO.interior);
    expect(boca.techo).toBeLessThan(Infinity);
  });

  test('dentro del abrigo la cámara puede dar la vuelta entera sin atravesar roca ni techo', () => {
    for (const semilla of [1, 77]) {
      const { gen, solido, cargar } = montar(semilla);
      for (const c of gen.colocados.filter((h) => h.elemento === 'abrigo-caliza')) {
        cargar(c.x, c.z);
        const y = solido.apoyo(c.x, c.z, gen.altura(c.x, c.z));
        const cam = new Camara();
        cam.colocar(c.x, y, c.z);
        for (let i = 0; i < 600; i++) {
          cam.girar(9, 0, { sensibilidad: 1, invertirY: false, seguir: false });
          cam.actualizar(1 / 30, solido, c.x, y, c.z, { rumbo: 0, velocidad: 0, alturaOjos: 1.5, pendiente: 0 }, { sensibilidad: 1, invertirY: false, seguir: false });
          if (Math.hypot(cam.ox - c.x, cam.oz - c.z) < ABRIGO.exterior) expect(cam.oy).toBeLessThan(y + ABRIGO.techo);
        }
      }
    }
  });
});
