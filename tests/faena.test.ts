import { describe, expect, test } from 'vitest';
import { inventarioVacio } from '../src/sim/datos/inventario';
import { Faena, type Opcion, type Suceso } from '../src/sim/faena';
import { Exploracion, mapaVacio } from '../src/sim/mapa';
import { Recursos, type Cambios } from '../src/sim/mundo/recursos';
import { CAPAS, type Capa } from '../src/sim/mundo/plantas';
import { crearAzar } from '../src/sim/nucleo/azar';
import { Catalogo, Mochila, claveDe } from '../src/sim/objetos/mochila';
import { Taller, saberVacio } from '../src/sim/objetos/taller';
import { SIN_ORDENES } from '../src/sim/personaje/personaje';
import { epoca, montar } from './ayuda';

const cat = new Catalogo(epoca);
const tec = (id: string) => epoca.tecnicas.find((t) => t.id === id)!;
const nueva = () => {
  const m = new Mochila(inventarioVacio(), cat);
  return { m, t: new Taller(epoca, m, saberVacio()) };
};

/** Un personaje en el mundo de verdad, con su entorno cargado. */
function escena(x: number, z: number, cambios: Cambios = {}) {
  const w = montar(77);
  const { m, t } = nueva();
  const dia = { v: 0 };
  const r = new Recursos(w.sembrador.elementos, cambios, () => dia.v);
  for (const capa of ['alta', 'baja'] as Capa[]) {
    const L = CAPAS[capa].lado;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) r.poner(w.sembrador.generar(capa, Math.floor(x / L) + i, Math.floor(z / L) + j));
  }
  const p = w.nacer(x, z);
  const sucesos: Suceso[] = [];
  const f = new Faena(p, r, m, t, [], (a, b, y) => w.solido.apoyo(a, b, y), crearAzar(5), (s) => sucesos.push(s));
  const pasar = (s: number) => { for (let i = 0; i < s * 60; i++) { p.paso(SIN_ORDENES, 1 / 60); f.paso(1 / 60, false); } };
  const junto = (id: string) => {
    const b = r.alAlcance(p.e.x, p.e.y, p.e.z, 40).filter((q) => q.elemento.id === id).sort((a, c) => a.distancia - c.distancia)[0];
    const fuera = 0.9 + (b.elemento.tronco ?? 0) * b.escala + (b.elemento.modelo === 'penasco' ? 1.1 * b.escala : 0);
    p.e.x = b.x; p.e.z = b.z + fuera;
    p.e.y = w.solido.apoyo(p.e.x, p.e.z, b.y + 3);
    p.e.rumbo = Math.PI;
    f.revisar();
    pasar(0.3);
    return b;
  };
  const elegir = (id: string, clave?: string) => f.opciones.find((o): o is Opcion & { tipo: 'mundo' } => o.tipo === 'mundo' && o.ap.id === id && (!clave || o.blanco.clave === clave));
  return { w, m, t, r, p, f, sucesos, pasar, junto, elegir, dia };
}
const BOSQUE = [700, -350] as const;

describe('recoger y golpear', () => {
  test('una rama del suelo se coge con la mano, desaparece y vuelve a los días', () => {
    const s = escena(...BOSQUE);
    const b = s.junto('rama-roble');
    const o = s.elegir('coger', b.clave)!;
    s.f.hacer(o);
    s.pasar(0.6);
    expect(s.m.inv.carga.map((q) => q.def)).toEqual(['rama']);
    expect(s.r.alAlcance(b.x, b.y, b.z, 0.2).some((q) => q.clave === b.clave)).toBe(false);
    s.dia.v = 6;
    s.r.refrescar(b.x + 100, b.z);
    expect(s.r.alAlcance(b.x, b.y, b.z, 0.2).some((q) => q.clave === b.clave)).toBe(true);
  });
  test('sin herramienta no se tala; con hacha el árbol cae y deja leña', () => {
    const s = escena(...BOSQUE);
    const b = s.junto('roble');
    const sin = s.elegir('talar', b.clave)!;
    expect(sin.falta).toBe('cortar');
    s.f.hacer(sin);
    expect(s.sucesos.at(-1)).toMatchObject({ tipo: 'aviso' });
    s.m.meter({ def: 'hacha', desgaste: 0, piezas: [{ rol: 'cabeza', material: 'basalto', masaKg: 0.9 }, { rol: 'mango', material: 'madera-roble', masaKg: 0.4 }, { rol: 'atadura', material: 'fibra-vegetal', masaKg: 0.1 }] });
    s.f.revisar();
    s.pasar(0.3);
    s.f.hacer(s.elegir('talar', b.clave)!);
    s.pasar(14);
    expect(s.sucesos.some((q) => q.tipo === 'cae')).toBe(true);
    expect(s.f.sueltos.filter((q) => q.o.def === 'lena').length).toBeGreaterThan(0);
    expect(s.m.enMano!.desgaste).toBeGreaterThan(0);
  });
  test('lo talado sigue talado al reabrir la partida', () => {
    const cambios: Cambios = {};
    const s = escena(...BOSQUE, cambios);
    const b = s.junto('rama-roble');
    s.f.hacer(s.elegir('coger', b.clave)!);
    s.pasar(0.6);
    const otra = escena(...BOSQUE, JSON.parse(JSON.stringify(cambios)));
    expect(otra.r.alAlcance(b.x, b.y, b.z, 0.2).some((q) => q.clave === b.clave)).toBe(false);
  });
  test('moverse cancela el trabajo', () => {
    const s = escena(...BOSQUE);
    const b = s.junto('rama-roble');
    s.f.hacer(s.elegir('coger', b.clave)!);
    s.f.paso(1 / 60, true);
    expect(s.f.ocupado).toBe(false);
    expect(s.m.inv.carga).toHaveLength(0);
  });
});

describe('objetos', () => {
  test('el límite de carga existe y una cesta lo amplía', () => {
    const { m } = nueva();
    let n = 0;
    while (m.meter(cat.simple('piedra', 'basalto'))) n++;
    expect(n).toBeGreaterThan(5);
    expect(n).toBeLessThan(20);
    expect(m.meter(cat.simple('cesta', 'fibra-vegetal'))).toBe(true);
    expect(m.meter(cat.simple('piedra', 'basalto'))).toBe(true);
  });
  test('el mango y la cabeza se notan', () => {
    const h = (c: string, g: string) => ({ def: 'hacha', desgaste: 0, piezas: [{ rol: 'cabeza' as const, material: c, masaKg: 1 }, { rol: 'mango' as const, material: g, masaKg: 1 }] });
    expect(cat.eficacia(h('silex', 'madera-roble'), 'cortar')).toBeGreaterThan(cat.eficacia(h('basalto', 'madera-roble'), 'cortar'));
    expect(cat.gastoPorGolpe(h('silex', 'madera-roble'))).toBeGreaterThan(cat.gastoPorGolpe(h('basalto', 'madera-roble')));
    expect(cat.gastoPorGolpe(h('basalto', 'madera-alamo'))).toBeGreaterThan(cat.gastoPorGolpe(h('basalto', 'madera-roble')));
  });
  test('una herramienta gastada se rompe y devuelve el mango', () => {
    const { m } = nueva();
    m.meter({ def: 'cuchillo', desgaste: 0.999, piezas: [{ rol: 'cabeza', material: 'silex', masaKg: 0.1 }, { rol: 'mango', material: 'madera-roble', masaKg: 0.4 }] });
    m.empunar(claveDe(m.inv.carga[0]));
    expect(m.gastar()!.def).toBe('cuchillo');
    expect(m.inv.carga.map((o) => o.def)).toEqual(['rama']);
    expect(m.inv.mano).toBeNull();
    expect(m.inv.barra).not.toContain('cuchillo/silex/madera-roble');
  });
});

describe('taller', () => {
  test('la caliza no salta en lascas y enseña por qué; el sílex sí', () => {
    const { m, t } = nueva();
    for (const x of ['caliza', 'basalto', 'silex']) m.meter(cat.simple('piedra', x));
    const mal = t.intentar(tec('tallar-lascas'), { cuerpo: 'piedra/caliza', percutor: 'piedra/basalto' })!;
    expect(mal.bien).toBe(false);
    expect(mal.texto).toContain('vítrea');
    expect(m.cuantos('piedra/caliza')).toBe(0);
    const bien = t.intentar(tec('tallar-lascas'), { cuerpo: 'piedra/silex', percutor: 'piedra/basalto' })!;
    expect(bien.objetos.map((o) => o.piezas[0].material)).toEqual(['silex', 'silex', 'silex']);
    expect(m.cuantos('piedra/basalto')).toBe(1);
  });
  test('no se puede golpear una piedra consigo misma', () => {
    const { m, t } = nueva();
    m.meter(cat.simple('piedra', 'silex'));
    expect(t.intentar(tec('tallar-lascas'), { cuerpo: 'piedra/silex', percutor: 'piedra/silex' })).toBeNull();
  });
  test('de las manos vacías al hacha, solo con lo que hay por el suelo', () => {
    const { m, t } = nueva();
    const coge = (d: string, x: string, n = 1) => { for (let i = 0; i < n; i++) { m.meter(cat.simple(d, x)); t.visto(d); } };
    expect(t.estado(tec('montar-hacha'))).toBe('oculta');
    coge('piedra', 'basalto', 2); coge('rama', 'madera-roble'); coge('fibra', 'fibra-vegetal', 6);
    for (let i = 0; i < 2; i++) t.intentar(tec('torcer-cordel'), t.sugerir(tec('torcer-cordel')))!.objetos.forEach((o) => m.meter(o));
    expect(t.estado(tec('montar-hacha'))).toBe('posible');
    const r = t.intentar(tec('montar-hacha'), t.sugerir(tec('montar-hacha')))!;
    expect(r).toMatchObject({ bien: true, nueva: true });
    expect(r.objetos[0].piezas.map((p) => p.material)).toEqual(['basalto', 'madera-roble', 'fibra-vegetal']);
    expect(cat.eficacia(r.objetos[0], 'cortar')).toBeGreaterThan(1.5);
  });
});

describe('mapa', () => {
  test('se descubre al andar y se guarda', () => {
    const m = new Exploracion(4096, mapaVacio());
    expect(m.visto(100, 100)).toBe(false);
    m.ver(100, 100, 120);
    m.marcas.push({ x: 5, z: 6, tipo: 'campamento' });
    const n = new Exploracion(4096, JSON.parse(JSON.stringify(m.guardar())));
    expect(n.visto(100, 100)).toBe(true);
    expect(n.visto(500, 100)).toBe(false);
    expect(n.marcas).toHaveLength(1);
    m.ver(3000, 0, 500);
    expect(m.parte()).toBeLessThan(0.1);
  });
});

test('cerca del inicio hay de todo lo necesario para empezar', () => {
  const i = epoca.mundo.inicio;
  for (const semilla of [1, 77, 2024]) {
    const w = montar(semilla);
    const hay = new Set<string>();
    const L = CAPAS.baja.lado;
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
      const c = w.sembrador.generar('baja', Math.floor(i.x / L) + a, Math.floor(i.z / L) + b);
      for (const t of c.tipos) hay.add(w.sembrador.elementos[t.elemento].id);
    }
    for (const x of ['canto-basalto', 'nodulo-silex', 'rama-alamo', 'hierba-verde']) expect(hay, `semilla ${semilla}`).toContain(x);
  }
});
