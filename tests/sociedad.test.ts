import { describe, expect, test } from 'vitest';
import { cuerpoSano } from '../src/sim/cuerpo';
import { inventarioVacio } from '../src/sim/datos/inventario';
import { Lugares } from '../src/sim/lugares';
import { Exploracion, mapaVacio } from '../src/sim/mapa';
import { Caminos, largo } from '../src/sim/mundo/caminos';
import { CAPAS, type Capa } from '../src/sim/mundo/plantas';
import { Recursos } from '../src/sim/mundo/recursos';
import { crearAzar } from '../src/sim/nucleo/azar';
import { Catalogo } from '../src/sim/objetos/mochila';
import { Reloj } from '../src/sim/tiempo';
import { Sociedad, sociedadNueva, TOPE, type Salida, type SucesoSociedad } from '../src/sim/tribu/sociedad';
import { Tribu } from '../src/sim/tribu/tribu';
import { epoca, LIMITE, montar } from './ayuda';

const DT = 1 / 30;
const catalogo = new Catalogo(epoca);

function aldea(semilla: number, plantas = false, hora = 8) {
  const m = montar(semilla), reloj = new Reloj(epoca.info.tiempo, hora / 24);
  const lugares = new Lugares([], () => reloj.dias), recursos = new Recursos(m.sembrador.elementos, {}, () => reloj.dias), i = epoca.mundo.inicio;
  if (plantas) for (const capa of ['alta', 'baja'] as Capa[]) {
    const L = CAPAS[capa].lado, n = Math.ceil(170 / L);
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
      const c = m.sembrador.generar(capa, Math.floor(i.x / L) + a, Math.floor(i.z / L) + b);
      recursos.poner(c);
      if (capa === 'alta') m.solido.poner(c);
    }
  }
  const azar = crearAzar(semilla + 1);
  const t = new Tribu({ epoca, entorno: m.solido, reloj, lugares, recursos, catalogo, limite: LIMITE, animales: () => [], azar }, { yo: { e: m.nacer(i.x, i.z).e, inv: inventarioVacio(), cuerpo: cuerpoSano() }, centro: i });
  const vistos: string[] = [];
  const mapa = new Exploracion(epoca.mundo.lado, mapaVacio());
  const w = {
    epoca, gen: m.gen, reloj, tribu: t, mapa, catalogo, suelo: (x: number, z: number) => m.suelo.en(x, z), vistos: () => vistos,
    descubre: (x: number, z: number) => {
      const h = epoca.mundo.hitos.find((q) => !vistos.includes(q.id) && Math.hypot(q.x - x, q.z - z) < ('radio' in q ? Math.max(150, q.radio) : 150));
      if (h) vistos.push(h.id);
      return h?.nombre;
    },
    foco: () => t.campamento, limite: LIMITE, azar,
  };
  const s = new Sociedad(w, sociedadNueva(reloj.dias));
  const sucesos: SucesoSociedad[] = [];
  s.alSuceso = (q) => sucesos.push(q);
  /** `todo`: también se mueve la tribu, no solo las salidas. */
  const pasar = (segundos: number, todo = false, cada?: () => void) => {
    const dt = todo ? DT : 0.25;
    for (let k = 0; k < segundos / dt; k++) {
      if (todo) t.paso(dt);
      s.paso(dt);
      reloj.avanzar(dt);
      if (k % 60 === 0) cada?.();
    }
  };
  const dar = (objeto: string, material: string, n: number) => t.dejar(Array.from({ length: n }, () => catalogo.simple(objeto, material)));
  return { m, t, s, w, reloj, lugares, vistos, sucesos, pasar, dar, mapa };
}
const ids = (a: ReturnType<typeof aldea>, n: number) => a.s.candidatos().slice(0, n).map((p) => p.def.id);

describe('caminos largos', () => {
  test('hay por dónde llegar andando a cada tribu y a cada lugar, sin cruzar agua honda', () => {
    for (const semilla of [1, 77, 2024]) {
      const a = aldea(semilla), ag = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
      const c = new Caminos(a.m.gen);
      for (const q of [...epoca.vecinos.pueblos.map((p) => a.s.sitio(p.id)), ...epoca.mundo.hitos]) {
        const r = c.buscar(a.t.campamento.x, a.t.campamento.z, q.x, q.z);
        expect(r, `${semilla} ${q.x},${q.z}`).not.toBeNull();
        expect(largo(r!)).toBeLessThan(Math.hypot(q.x - a.t.campamento.x, q.z - a.t.campamento.z) * 1.9 + 200);
        for (const [x, z] of r!.slice(1, -1)) expect(a.m.gen.agua(x, z, ag).nivel - a.m.gen.altura(x, z)).toBeLessThan(2.7);
      }
    }
  });
});

describe('la tribu como sociedad', () => {
  test('una expedición va, descubre, vuelve con cosas y lo cuenta', () => {
    const a = aldea(77);
    const p = a.s.sitio('pozo'), casa = { ...a.t.campamento };
    const s = a.s.salir('explorar', ids(a, 3), { x: p.x + 140, z: p.z + 240, nombre: 'El sur' }) as Salida;
    expect(s.ruta.length).toBeGreaterThan(10);
    expect(a.t.personas.filter((p) => p.viaje)).toHaveLength(3);
    expect(a.s.pueblo('pozo')).toBeTruthy();
    let lejos = 0;
    a.pasar(2400, false, () => { for (const p of a.t.personas) lejos = Math.max(lejos, Math.hypot(p.e.x - casa.x, p.e.z - casa.z)); });
    expect(lejos).toBeGreaterThan(3500);
    expect(a.s.g.salidas).toHaveLength(0);
    expect(a.t.personas.some((p) => p.viaje)).toBe(false);
    // De camino se ve el humo de la gente del Pozo y se van a saludar.
    expect(a.s.conoce('pozo')).toBe(true);
    expect(a.s.g.climas).toContain('desierto');
    expect(a.vistos.length).toBeGreaterThan(0);
    expect(a.sucesos.map((q) => q.que)).toContain('vuelve');
    expect(a.mapa.visto(p.x, p.z)).toBe(true);
  });

  test('siempre se queda alguien en casa, y no se va a donde no se puede', () => {
    const a = aldea(77);
    expect(a.s.salir('explorar', ids(a, 10), { x: 900, z: 900, nombre: 'x' })).toMatch(/fuego/);
    expect(a.s.salir('explorar', [], { x: 900, z: 900, nombre: 'x' })).toMatch(/Elige/);
    expect(a.s.salir('explorar', ids(a, 2), { x: 9000, z: 900, nombre: 'x' })).toMatch(/Más allá/);
    expect(a.t.personas.some((p) => p.viaje)).toBe(false);
  });

  test('con otra tribu se habla, se regala, se cambia, se aprende y se hace amistad', () => {
    const a = aldea(5);
    a.dar('piedra', 'silex', 14);
    const ir = () => {
      const s = a.s.salir('visitar', ids(a, 3), { ...a.s.sitio('encinar'), nombre: a.s.pueblo('encinar').nombre, pueblo: 'encinar' }) as Salida;
      expect(typeof s).toBe('object');
      for (let k = 0; k < 4000 && s.fase !== 'alli'; k++) a.pasar(1);
      expect(s.fase).toBe('alli');
      return s;
    };
    let s = ir();
    expect(s.carga.length).toBeGreaterThan(4);
    a.s.hacer(s, 'hablar');
    a.s.hacer(s, 'regalar');
    expect(a.s.trato('encinar').trato).toBeGreaterThan(25);
    a.s.hacer(s, 'cambiar');
    expect(s.carga.some((o) => o.def === 'pistachos')).toBe(true);
    a.s.hacer(s, 'aprender');
    expect(a.t.rinde).toBe(2);
    a.s.hacer(s, 'irse');
    a.pasar(900);
    expect(a.s.g.salidas).toHaveLength(0);
    a.dar('piedra', 'silex', 14);
    a.reloj.dias = Math.floor(a.reloj.dias) + 1.35;
    s = ir();
    a.s.hacer(s, 'hablar');
    a.s.hacer(s, 'regalar');
    expect(a.s.trato('encinar').trato).toBeGreaterThanOrEqual(50);
    expect(a.sucesos.some((q) => q.titulo === 'Ya sois amigos')).toBe(true);
    a.s.hacer(s, 'fiesta');
    expect(a.s.invitados).toHaveLength(1);
  });

  test('si nadie decide en un encuentro, se apañan y vuelven', () => {
    const a = aldea(1);
    a.s.salir('visitar', ids(a, 2), { ...a.s.sitio('encinar'), nombre: 'x', pueblo: 'encinar' });
    a.pasar(1500);
    expect(a.s.g.salidas).toHaveLength(0);
    expect(a.s.trato('encinar').trato).toBeGreaterThan(15);
  });

  test('una cacería en grupo trae carne más veces cuanta más gente va', () => {
    const a = aldea(77);
    const p1 = a.s.presas(2), p2 = a.s.presas(6);
    expect(p1.length).toBeGreaterThan(1);
    expect(p2[0].suerte).toBeGreaterThan(p1[0].suerte + 0.2);
    a.s.salir('cazar', ids(a, 6), { x: p2[0].x, z: p2[0].z, nombre: p2[0].def.nombre, animal: p2[0].def.id });
    a.pasar(900);
    expect(a.s.g.salidas).toHaveLength(0);
    expect(a.s.g.cuenta.cacerias).toBe(1);
  });

  test('levantar una choza entre varios gasta material y lleva un rato', () => {
    const a = aldea(77);
    expect(a.t.levantar('choza')).toMatch(/Falta/);
    a.dar('rama', 'madera-roble', 40);
    a.dar('fibra', 'fibra-vegetal', 10);
    const antes = a.t.chozas().length, r = a.t.hay('rama');
    expect(a.t.levantar('choza')).toBeNull();
    expect(a.t.hay('rama')).toBe(r - 16);
    a.pasar(100, true);
    expect(a.t.chozas()).toHaveLength(antes + 1);
    expect(a.t.obra).toBeNull();
  });

  test('con techo, comida y ánimo llega gente; sin comida, alguien se va', () => {
    const a = aldea(77);
    a.dar('rama', 'madera-roble', 40);
    a.dar('fibra', 'fibra-vegetal', 40);
    for (let i = 0; i < 6; i++) { a.t.obra = null; a.t.levantar('choza'); if (a.t.obra) { const o: any = a.t.obra; a.lugares.poner('choza', o.x, o.y, o.z, o.giro); a.t.obra = null; } }
    for (let i = 0; i < 6; i++) a.lugares.poner('cesto', a.t.campamento.x + 5, 0, a.t.campamento.z + i, 0).guarda = [];
    a.dar('torta', 'pan', 200);
    a.s.g.animo = 80;
    const antes = a.s.bocas;
    // Sin mover a la tribu, los días pasan más deprisa.
    const dias = (n: number) => { for (let i = 0; i < n * 40; i++) { a.reloj.dias += 1 / 40; a.t.hoguera!.hasta = a.reloj.dias + 1; a.s.paso(1); } };
    // Que nazca gente no quita que también llegue: se espera hasta ver las dos cosas.
    for (let k = 0; k < 40 && !(a.t.guardar().nuevas!.length && a.s.bocas > antes + 1); k++) { dias(1); if (a.s.g.bebes.length > 1) a.s.g.bebes.pop(); }
    expect(a.s.bocas).toBeGreaterThan(antes + 1);
    expect(a.s.bocas).toBeLessThanOrEqual(TOPE);
    const g = JSON.parse(JSON.stringify(a.t.guardar()));
    expect(g.nuevas.length).toBeGreaterThan(0);
    a.t.sacar(() => true, 999);
    const lleno = a.s.bocas;
    dias(12);
    expect(a.s.bocas).toBeLessThan(lleno);
    expect(a.t.personas.length).toBeGreaterThanOrEqual(8);
    expect(a.t.personas.some((p) => p.def.tu)).toBe(true);
    expect(a.sucesos.some((q) => q.que === 'triste')).toBe(true);
  });

  test('las metas se cumplen por partes y pasan a la siguiente con premio', () => {
    const a = aldea(77);
    a.dar('rama', 'madera-roble', 60);
    a.pasar(3);
    expect(a.s.tareas()[1].hecha).toBe(true);
    a.t.sacar((o) => o.def === 'rama', 99);
    a.pasar(3);
    // Lo logrado no se pierde por gastarlo.
    expect(a.s.tareas()[1].hecha).toBe(true);
    for (let i = 0; i < 3; i++) a.lugares.poner('choza', a.t.campamento.x + 9, 0, a.t.campamento.z + i * 3, 0);
    a.dar('torta', 'pan', 60);
    const n = a.t.personas.length;
    a.pasar(3);
    expect(a.s.g.meta).toBe(1);
    expect(a.t.personas.length).toBe(n + 2);
  });

  test('mudarse lleva a toda la tribu, las chozas y lo guardado', () => {
    const a = aldea(77);
    a.dar('rama', 'madera-roble', 12);
    const ch = a.t.chozas().length, r = a.t.hay('rama');
    expect(typeof a.s.salir('mudarse', a.t.personas.map((p) => p.def.id), { x: 700, z: 900, nombre: 'x' })).toBe('object');
    expect(a.t.almacenes).toHaveLength(0);
    a.pasar(700);
    expect(Math.hypot(a.t.campamento.x - 700, a.t.campamento.z - 900)).toBeLessThan(140);
    expect(a.t.chozas()).toHaveLength(ch);
    expect(a.t.hay('rama')).toBe(r);
    expect(a.t.personas.some((p) => p.viaje)).toBe(false);
  });

  test('la fiesta sube el ánimo, se baila y se acaba sola', () => {
    const a = aldea(77);
    expect(a.s.celebrar()).toMatch(/Falta comida/);
    a.dar('torta', 'pan', 20);
    const antes = a.s.g.animo;
    expect(a.s.celebrar()).toBeNull();
    a.pasar(20, true);
    expect(a.s.g.animo).toBeGreaterThan(antes + 8);
    expect(a.t.personas.filter((p) => p.tarea?.que === 'fiesta').length).toBeGreaterThan(8);
    a.pasar(130, true);
    expect(a.t.personas.filter((p) => p.tarea?.que === 'fiesta')).toHaveLength(0);
  });

  test('una partida a medias se guarda y se retoma con el grupo de camino', () => {
    const a = aldea(77);
    a.s.salir('explorar', ids(a, 2), { x: 2000, z: 800, nombre: 'x' });
    a.pasar(40);
    const g = JSON.parse(JSON.stringify(a.s.g));
    const t2 = new Tribu({ epoca, entorno: a.m.solido, reloj: a.reloj, lugares: a.lugares, recursos: new Recursos(a.m.sembrador.elementos, {}, () => 0), catalogo, limite: LIMITE, animales: () => [], azar: Math.random },
      { yo: { e: a.m.nacer(0, 0).e, inv: inventarioVacio(), cuerpo: cuerpoSano() }, guardada: JSON.parse(JSON.stringify(a.t.guardar())), centro: { x: 0, z: 0 } });
    const s2 = new Sociedad({ ...a.w, tribu: t2 }, g);
    expect(t2.personas.filter((p) => p.viaje)).toHaveLength(2);
    for (let i = 0; i < 4000; i++) s2.paso(0.25);
    expect(s2.g.salidas).toHaveLength(0);
  });
});

describe('vivir varios días', () => {
  test('sin tocar nada durante cuatro días comen, no se va nadie y las metas avanzan', () => {
    const a = aldea(77, true);
    const notas: string[] = [];
    a.pasar(4 * 1200, true, () => { if (a.reloj.dias % 0.125 < 0.0015) notas.push(`${a.reloj.dias.toFixed(2)} com ${a.t.raciones()} rama ${a.t.hay('rama')} fib ${a.t.hay('fibra')} an ${a.s.g.animo.toFixed(0)} n ${a.s.bocas} ch ${a.t.chozas().length} hamb ${Math.min(...a.t.personas.map((p) => p.cuerpo.comida)).toFixed(0)} meta ${a.s.g.meta} ${a.s.g.logrado} ${a.t.personas.map((p) => (p.tarea?.que ?? '-') + (p.tarea?.que === 'coger' ? ':' + p.tarea.nombre : '')).join(' ')} | ${Object.entries(a.t.almacenes.flatMap((l) => l.guarda!).reduce((n: any, o) => ({ ...n, [o.def]: (n[o.def] ?? 0) + 1 }), {})).join(' ')}`); });
    if (process.env.NOTAS) require('node:fs').writeFileSync(process.env.NOTAS, notas.join('\n') + '\n' + JSON.stringify(a.sucesos.map((q) => q.texto)));
    expect(a.t.personas.length).toBeGreaterThanOrEqual(12);
    expect(a.sucesos.some((q) => q.que === 'triste')).toBe(false);
    expect(Math.min(...a.t.personas.map((p) => p.cuerpo.comida))).toBeGreaterThan(4);
    expect(a.t.raciones()).toBeGreaterThan(5);
    expect(a.s.g.animo).toBeGreaterThan(40);
  }, 120000);
});
