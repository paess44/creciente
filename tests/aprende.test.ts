import { describe, expect, test } from 'vitest';
import { Aprende, aprendeNuevo, type Novedad } from '../src/sim/aprende';
import { epoca } from './ayuda';

const nueva = () => { const n: Novedad[] = [], g = aprendeNuevo(); return { n, g, a: new Aprende(epoca.aprender, g, (x) => n.push(x)) }; };

describe('la guía de la tribu', () => {
  test('se hace jugando, paso a paso, y avisa al cambiar de capítulo y al acabar', () => {
    const { a, n } = nueva();
    let vueltas = 0;
    while (a.paso && vueltas++ < 200) a.pasa(a.paso.que);
    expect(a.acabada).toBe(true);
    expect(n.filter((x) => x.que === 'capitulo')).toHaveLength(epoca.aprender.capitulos.length - 1);
    expect(n.at(-1)!.que).toBe('fin');
  });
  test('lo que ya se ha hecho no se vuelve a pedir, aunque estuviera apagada', () => {
    const { a, g } = nueva();
    g.activa = false;
    for (const q of ['mueve', 'zoom', 'cosa', 'mandar', 'persona']) a.pasa(q);
    expect(a.paso).toBeNull();
    g.activa = true;
    expect(a.paso!.id).toBe('traer');
    expect(a.van(a.paso!)).toBe(1);
  });
  test('se puede saltar un paso y empezar de nuevo', () => {
    const { a } = nueva(), p = a.paso!;
    a.saltar();
    expect(a.paso).not.toBe(p);
    a.repetir();
    expect(a.paso).toBe(p);
  });
  test('los avisos de primera vez salen una sola vez', () => {
    const { a, n } = nueva();
    a.pasa('no'); a.pasa('no');
    expect(n.filter((x) => x.que === 'aviso')).toHaveLength(1);
  });
  test('los textos son cortos: caben en la pantalla del móvil', () => {
    for (const c of epoca.aprender.capitulos) for (const p of c.pasos) { expect(p.haz.length, p.id).toBeLessThan(42); expect(p.texto.length, p.id).toBeLessThan(150); }
  });
});
