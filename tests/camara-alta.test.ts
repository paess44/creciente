import { describe, expect, test } from 'vitest';
import { CamaraAlta, ZOOM } from '../src/camara/alta';

const suelo = (x: number, z: number) => 8 * Math.sin(x / 90) + 5 * Math.cos(z / 70);
const nueva = (dist = 30, yaw = 0.7) => {
  const c = new CamaraAlta(2000, suelo);
  c.ancho = 832;
  c.alto = 384;
  c.colocar(100, -50, dist, yaw);
  return c;
};

describe('cámara desde fuera', () => {
  test('lo que hay bajo el dedo se queda bajo el dedo', () => {
    for (const d of [12, 60, 300]) {
      const c = nueva(d);
      // El arrastre trabaja en el plano del punto que se mira: se comprueba ahí.
      const q = c['plano'](500, 230);
      c.arrastrar(500, 230, 380, 280, 16);
      const p = c.proyectar(q.x, c.fy, q.z)!;
      expect(Math.hypot(p.x - 380, p.y - 280), `a ${d} m`).toBeLessThan(d < 20 ? 25 : 6);
    }
  });
  test('proyectar y tocar son inversas, también en cuesta', () => {
    for (const d of [10, 45, 220, 800]) {
      const c = nueva(d);
      for (const [x, y] of [[416, 192], [200, 300], [700, 250]]) {
        const t = c.tocar(x, y)!;
        const p = c.proyectar(t.x, t.y, t.z)!;
        expect(Math.hypot(p.x - x, p.y - y)).toBeLessThan(1);
      }
    }
  });
  test('pellizcar amplía alrededor de los dedos y no pasa de los límites', () => {
    const c = nueva(80);
    const q = c['plano'](600, 250);
    c.pinzar(600, 250, 600, 250, 1.5, 0.3);
    const p = c.proyectar(q.x, c.fy, q.z)!;
    expect(Math.hypot(p.x - 600, p.y - 250)).toBeLessThan(6);
    for (let i = 0; i < 60; i++) c.pinzar(400, 200, 400, 200, 2, 0);
    expect(c.dist).toBe(ZOOM.min);
    for (let i = 0; i < 60; i++) c.pinzar(400, 200, 400, 200, 0.5, 0);
    expect(c.dist).toBe(ZOOM.max);
  });
  test('nunca sale del territorio ni se mete bajo tierra', () => {
    const c = nueva(8);
    for (let i = 0; i < 400; i++) {
      c.arrastrar(100, 200, 700, 100 + (i % 7) * 30, 16);
      c.actualizar(1 / 60, null);
      expect(Math.max(Math.abs(c.fx), Math.abs(c.fz))).toBeLessThanOrEqual(2000);
      expect(c.oy).toBeGreaterThan(suelo(c.ox, c.oz) + 1.5);
    }
  });
  test('vuela hasta un sitio y se queda; al soltar el dedo frena sola', () => {
    const c = nueva(400);
    c.volar(-300, 700, 26);
    for (let i = 0; i < 180; i++) c.actualizar(1 / 60, null);
    expect([c.fx, c.fz, c.dist].map(Math.round)).toEqual([-300, 700, 26]);
    c.arrastrar(400, 200, 300, 200, 16);
    c.soltar();
    const x = c.fx;
    for (let i = 0; i < 240; i++) c.actualizar(1 / 60, null);
    const y = c.fx;
    c.actualizar(1 / 60, null);
    expect(y).not.toBe(x);
    expect(c.fx).toBe(y);
  });
});
