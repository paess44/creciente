import { describe, expect, test } from 'vitest';
import { cuerpoSano, Cuerpo, temperatura, type EstadoCuerpo } from '../src/sim/cuerpo';
import { inventarioVacio } from '../src/sim/datos/inventario';
import { Faena, type Accion, type Suceso } from '../src/sim/faena';
import { Fauna, type Cazados, type Intruso } from '../src/sim/fauna';
import { Guia } from '../src/sim/guia';
import { Recursos } from '../src/sim/mundo/recursos';
import { crearAzar } from '../src/sim/nucleo/azar';
import { Catalogo, Mochila, claveDe } from '../src/sim/objetos/mochila';
import { Taller, saberVacio } from '../src/sim/objetos/taller';
import { SIN_ORDENES } from '../src/sim/personaje/personaje';
import { Reloj } from '../src/sim/tiempo';
import { Vida } from '../src/sim/vida';
import { epoca, LIMITE, montar } from './ayuda';

const cat = new Catalogo(epoca);
const animal = (id: string) => epoca.animales.find((a) => a.id === id)!;
const tec = (id: string) => epoca.tecnicas.find((t) => t.id === id)!;
/** Un llano sin obstáculos para probar el comportamiento a solas. */
const llano = { apoyo: () => 10, agua: (_x: number, _z: number, s: any) => { s.nivel = 0; return s; }, separar: () => {}, bioma: () => 'estepa' as const };
const quieto = (x: number, z: number, extra: Partial<Intruso> = {}): Intruso => ({ x, y: 10, z, velocidad: 0, agachado: false, aSalvo: false, ...extra });
/** Fauna sin manadas propias: solo lo que se ponga. */
function corral(dias = 0.5) {
  const f = new Fauna([], 1, llano, {}, () => dias, 5000, crearAzar(3));
  return f;
}

function escena(x: number, z: number, cuerpo: EstadoCuerpo = cuerpoSano(), hora = 12) {
  const w = montar(77);
  const m = new Mochila(inventarioVacio(), cat);
  const t = new Taller(epoca, m, saberVacio());
  const reloj = new Reloj(epoca.info.tiempo, hora / 24);
  const p = w.nacer(x, z);
  const sucesos: Suceso[] = [];
  const emitir = (s: Suceso) => { sucesos.push(s); };
  const v = new Vida(epoca, 77, p, w.solido, reloj, m, t, (a, b) => w.gen.biomaDominante(a, b), LIMITE, { cuerpo, cazados: {}, lugares: [], refugio: null }, crearAzar(9), emitir);
  // Sin manadas al azar: cada prueba pone las suyas.
  (v.fauna as any).poblar = () => {};
  const f = new Faena(p, new Recursos(w.sembrador.elementos, {}, () => reloj.dias), m, t, [], (a, b, y) => w.solido.apoyo(a, b, y), crearAzar(5), emitir);
  f.extras = () => v.acciones(f);
  const pasar = (s: number) => { for (let i = 0; i < s * 60; i++) { p.paso(SIN_ORDENES, 1 / 60); f.paso(1 / 60, false); v.paso(1 / 60); reloj.avanzar(1 / 60); } };
  pasar(0.5);
  const accion = (verbo: RegExp) => { f.revisar(); pasar(0.05); return f.opciones.find((o): o is Accion => o.tipo === 'accion' && verbo.test(o.verbo)); };
  const dar = (id: string, mat: string, n = 1) => { for (let i = 0; i < n; i++) m.inv.carga.push(cat.simple(id, mat)); };
  return { w, m, t, reloj, p, v, f, sucesos, pasar, accion, dar };
}
const LLANO = [700, -350] as const;

describe('cuerpo', () => {
  const normal = { aire: 20, abrigo: 0, enAgua: false, esfuerzo: 0, descansa: false };
  const horas = (c: Cuerpo, h: number, a = normal) => { for (let i = 0; i < h * 50; i++) c.paso(1, a); };
  test('aguanta más de un día sin comer ni beber y avisa antes de matar', () => {
    const c = new Cuerpo(cuerpoSano());
    horas(c, 20);
    expect(c.e.agua).toBeGreaterThan(5);
    expect(c.e.salud).toBe(100);
    horas(c, 30);
    expect(c.tope).toBeLessThan(100);
    expect(c.e.salud).toBeLessThan(60);
  });
  test('de noche en la montaña se pasa frío; con capa y fuego, no', () => {
    const t = epoca.info.tiempo;
    const noche = temperatura(t, 8.1, 200);
    expect(noche).toBeLessThan(6);
    expect(temperatura(t, 3.62, 20)).toBeGreaterThan(24);
    const solo = new Cuerpo(cuerpoSano()), listo = new Cuerpo(cuerpoSano());
    horas(solo, 6, { ...normal, aire: noche });
    horas(listo, 6, { ...normal, aire: noche, abrigo: 9 + 12 });
    expect(solo.e.calor).toBeLessThan(20);
    expect(listo.e.calor).toBeGreaterThan(90);
  });
  test('mojado se enfría uno más', () => {
    const c = new Cuerpo(cuerpoSano());
    const seco = c.sensacion(normal);
    c.paso(1, { ...normal, enAgua: true });
    expect(c.sensacion(normal)).toBeLessThan(seco - 7);
  });
});

describe('animales', () => {
  test('la gacela huye del que corre y no nota al que se acerca agachado por detrás', () => {
    const f = corral();
    const a = f.nacer(animal('gacela'), 0, 0, 0);
    expect(f.alcanceDe(a, quieto(0, -20, { velocidad: 7 }))).toBeGreaterThan(20);
    expect(f.alcanceDe(a, quieto(0, -8, { velocidad: 1.4, agachado: true }))).toBeLessThan(8);
    for (let i = 0; i < 80; i++) f.paso(0.05, quieto(0, 12, { velocidad: 7 }));
    expect(a.estado).toBe('huye');
    expect(Math.hypot(a.x, a.z - 12)).toBeGreaterThan(35);
  });
  test('si se asusta una, corre toda la manada', () => {
    const f = corral();
    const g = [0, 6, 12, 18].map((x) => f.nacer(animal('gacela'), x, 0, 0));
    f.herir(g[0], 5, { x: -5, z: 0 });
    expect(g.every((a) => a.estado === 'huye')).toBe(true);
  });
  test('el jabalí avisa antes de embestir, y se le puede esquivar', () => {
    const golpes = (esquiva: boolean) => {
      const f = corral();
      let n = 0;
      f.alHerir = () => n++;
      const a = f.nacer(animal('jabali'), 0, 0, 0);
      const estados = new Set<string>();
      const q = quieto(0, 5);
      for (let i = 0; i < 70; i++) {
        f.paso(0.05, q);
        estados.add(a.estado);
        if (esquiva && a.estado === 'embiste') q.x += 0.05 * 6.5;
      }
      expect([...estados]).toContain('avisa');
      return n;
    };
    expect(golpes(false)).toBeGreaterThan(0);
    expect(golpes(true)).toBe(0);
  });
  test('los lobos atacan de noche, pero no a quien está junto al fuego', () => {
    const mordiscos = (fuego?: { x: number; z: number }) => {
      const f = corral(0.05);
      let n = 0;
      f.alHerir = () => n++;
      f.nacer(animal('lobo'), 14, 0, 0);
      f.nacer(animal('lobo'), -14, 3, 0);
      for (let i = 0; i < 700; i++) f.paso(0.05, quieto(0, 0, { fuego }));
      return n;
    };
    expect(mordiscos()).toBeGreaterThan(0);
    expect(mordiscos({ x: 0, z: 1 })).toBe(0);
  });
  test('las manadas dependen de la semilla y cazar de más se nota', () => {
    const w = montar(77);
    const caz: Cazados = {};
    const hacer = (c: Cazados) => {
      const f = new Fauna(epoca.animales, 77, { ...w.solido, apoyo: (x, _z, y) => w.solido.apoyo(x, _z, y), agua: (x, z, s) => w.solido.agua(x, z, s), separar: () => {}, bioma: (x, z) => w.gen.biomaDominante(x, z) }, c, () => 0.5, LIMITE, crearAzar(1));
      f.paso(0.05, quieto(600, -300));
      return f;
    };
    const a = hacer(caz);
    expect(a.vivos.length).toBeGreaterThan(3);
    expect(a.vivos.every((q) => q.def.activo !== 'noche')).toBe(true);
    const b = hacer({});
    expect(b.vivos.map((q) => q.def.id + q.casa.x)).toEqual(a.vivos.map((q) => q.def.id + q.casa.x));
    a.herir(a.vivos[0], 999, { x: 0, z: 0 });
    expect(Object.values(caz)[0][0]).toBe(1);
    expect(hacer(caz).vivos.length).toBe(b.vivos.length - 1);
  });
  test('hay animales en todos los biomas y nunca aparecen encima', () => {
    const w = montar(77);
    const vistos = new Set<string>();
    for (const dias of [0.5, 0.05]) for (let i = 0; i < 260; i++) {
      // Primero el centro y después las afueras.
      const x = i < 60 ? -1700 + (i % 10) * 370 : -5600 + (i % 20) * 590, z = i < 60 ? -1600 + Math.floor(i / 10) * 620 : -5500 + Math.floor((i - 60) / 20) * 1200;
      const f = new Fauna(epoca.animales, 77, { apoyo: (a, _b, y) => w.solido.apoyo(a, _b, y), agua: (a, b, s) => w.solido.agua(a, b, s), separar: () => {}, bioma: (a, b) => w.gen.biomaDominante(a, b) }, {}, () => dias, LIMITE, crearAzar(1));
      f.paso(0.05, quieto(x, z));
      for (const a of f.vivos) {
        vistos.add(a.def.id);
        expect(Math.hypot(a.x - x, a.z - z)).toBeGreaterThan(24);
      }
    }
    expect([...vistos].sort()).toEqual(epoca.animales.map((a) => a.id).sort());
  });
});

describe('caza y fuego en el mundo', () => {
  function lanza(s: ReturnType<typeof escena>) {
    s.dar('lasca', 'silex'); s.dar('rama', 'madera-roble', 2); s.dar('cordel', 'fibra-vegetal');
    const r = s.t.intentar(tec('montar-lanza'), s.t.sugerir(tec('montar-lanza')))!;
    s.m.meter(r.objetos[0]);
    s.m.empunar(claveDe(r.objetos[0]));
  }
  test('una lanza bien lanzada mata una gacela, cae al suelo y se despieza con una lasca', () => {
    const s = escena(...LLANO);
    lanza(s);
    s.p.e.rumbo = 0;
    s.p.e.agachado = true;
    const a = s.v.fauna.nacer(animal('gacela'), s.p.e.x, s.p.e.z + 9, 0);
    s.accion(/Lanzar/);
    s.f.hacer(s.f.conLaHerramienta!);
    s.pasar(1.2);
    expect(a.estado).toBe('muerto');
    expect(s.f.sueltos.map((q) => q.o.def)).toEqual(['lanza']);
    s.p.e.x = a.x; s.p.e.z = a.z - 1;
    expect(s.accion(/Despiezar/)!.falta).toBeTruthy();
    s.dar('lasca', 'silex');
    s.f.hacer(s.accion(/Despiezar/)!);
    s.pasar(1.7);
    const defs = new Set(s.m.inv.carga.map((o) => o.def));
    for (const d of ['carne', 'piel', 'hueso', 'tendon', 'cuerno']) expect(defs).toContain(d);
    expect(s.v.fauna.vivos).toHaveLength(0);
  });
  test('se enciende una hoguera, se asa, calienta y se apaga', () => {
    const s = escena(...LLANO);
    s.dar('rama', 'madera-roble', 5); s.dar('fibra', 'fibra-vegetal', 2);
    s.m.meter(s.t.intentar(tec('palos-fuego'), s.t.sugerir(tec('palos-fuego')))!.objetos[0]);
    const r = s.t.intentar(tec('hoguera'), s.t.sugerir(tec('hoguera')))!;
    expect(r.lugar).toBe('hoguera');
    expect(s.m.inv.carga.map((o) => o.def)).toEqual(['taladro']);
    expect(s.v.montar('hoguera')).toBe(true);
    const l = s.v.lugares.lista[0];
    expect(s.v.lugares.calor(l.x, l.z + 1, false)).toBeGreaterThan(8);
    s.dar('carne', 'carne', 3);
    expect(s.t.intentar(tec('asar-carne'), s.t.sugerir(tec('asar-carne')))).toBeNull();
    s.f.hacer(s.accion(/Asar/)!);
    s.pasar(1.7);
    expect(s.m.inv.carga.filter((o) => o.def === 'carne-asada')).toHaveLength(3);
    expect(s.t.saber.hechas).toContain('asar-carne');
    const antes = l.hasta;
    s.dar('lena', 'madera-roble');
    s.f.hacer(s.accion(/Echar/)!);
    s.pasar(0.6);
    expect(l.hasta).toBeGreaterThan(antes + 0.2);
    s.reloj.dias += 1;
    expect(s.v.lugares.arde(l)).toBe(false);
    expect(s.accion(/Reavivar/)!.falta).toBeTruthy();
  });
  test('dormir solo de noche y a cubierto; se amanece descansado', () => {
    const s = escena(...LLANO);
    s.v.montar('hoguera');
    s.v.montar('cama');
    expect(s.accion(/Dormir/)).toBeUndefined();
    s.reloj.fraccion = 0.9;
    s.v.lugares.lista[0].hasta = s.reloj.dias + 0.5;
    expect(s.accion(/Dormir/)).toBeTruthy();
    s.v.cuerpo.e.salud = 40;
    s.v.dormir();
    expect(s.reloj.hora).toBeCloseTo(6.48, 1);
    expect(Math.floor(s.reloj.dias)).toBe(1);
    expect(s.v.cuerpo.e.salud).toBeGreaterThan(80);
  });
  test('quedarse sin salud no borra nada: se despierta en el refugio', () => {
    const s = escena(...LLANO, { ...cuerpoSano(), salud: 5 });
    s.dar('piedra', 'silex', 2);
    s.v.refugio = { x: 1, z: 2 };
    s.v.paso(0.06);
    s.v.fauna.alHerir(s.v.fauna.nacer(animal('uro'), s.p.e.x + 1, s.p.e.z), s.v.yo!);
    expect(s.sucesos.some((q) => q.tipo === 'cae-personaje')).toBe(true);
    expect(s.v.recuperar()).toEqual({ x: 1, z: 2 });
    expect(s.v.cuerpo.e.salud).toBeGreaterThan(40);
    expect(s.m.inv.carga).toHaveLength(2);
  });
  test('el odre nace vacío, se llena en el agua y da cuatro tragos', () => {
    const s = escena(...LLANO);
    s.dar('piel-raspada', 'piel-raspada'); s.dar('tendon', 'tendon'); s.dar('punzon', 'hueso');
    const o = s.t.intentar(tec('coser-odre'), s.t.sugerir(tec('coser-odre')))!.objetos[0];
    expect(o.desgaste).toBe(1);
    o.desgaste = 0;
    s.v.cuerpo.e.agua = 0;
    s.v.beberDe(o);
    expect(s.v.cuerpo.e.agua).toBeGreaterThan(30);
    expect(new Guia(epoca, cat).estado(o)).toBe('3 de 4 tragos');
    s.m.inv.carga.push(o);
    o.desgaste = 1;
    s.m.empunar(claveDe(o));
    s.m.gastar();
    expect(s.m.inv.carga).toContain(o);
  });
  test('la capa se pone, abriga y deja de estar puesta si se suelta', () => {
    const s = escena(...LLANO);
    s.dar('piel-raspada', 'piel-raspada', 2); s.dar('tendon', 'tendon', 2); s.dar('punzon', 'hueso');
    const o = s.t.intentar(tec('coser-capa'), s.t.sugerir(tec('coser-capa')))!.objetos[0];
    s.m.inv.carga.push(o);
    s.m.vestir(claveDe(o));
    s.pasar(0.2);
    expect(s.v.abrigo).toBe(9);
    s.f.soltar(claveDe(o), 1);
    expect(s.m.puesto).toBeNull();
  });
});

describe('guía', () => {
  const g = new Guia(epoca, cat);
  test('de cada objeto se sabe de dónde sale y para qué sirve', () => {
    for (const o of epoca.objetos.filter((q) => !q.futura)) {
      expect(g.origen(o.id), o.id).not.toHaveLength(0);
      expect(o.sirve, o.id).toBeTruthy();
    }
    expect(g.origen('piel').join()).toMatch(/Cazando: .*oveja salvaje/);
    expect(g.usos('hueso').map((t) => t.id)).toContain('punzon');
  });
  test('las categorías colocan cada cosa donde se espera', () => {
    const c = (id: string) => g.categoria(cat.objetos.get(id)!);
    expect([c('hacha'), c('lasca'), c('punzon'), c('taladro'), c('sedal')]).toEqual(Array(5).fill('herramientas'));
    expect([c('piedra'), c('rama'), c('piel'), c('hueso'), c('cuerno')]).toEqual(Array(5).fill('materiales'));
    expect([c('torta'), c('carne')]).toEqual(['comida', 'comida']);
    expect([c('cesta'), c('odre'), c('capa')]).toEqual(Array(3).fill('llevar'));
  });
});
