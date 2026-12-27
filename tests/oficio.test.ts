import { describe, expect, test } from 'vitest';
import { deTexto, type Partida } from '../src/guardado/partida';
import { cuerpoSano } from '../src/sim/cuerpo';
import { inventarioVacio } from '../src/sim/datos/inventario';
import type { TipoLugar } from '../src/sim/datos/tipos';
import { COMPAS, Faena, type Accion, type Suceso } from '../src/sim/faena';
import { Recursos } from '../src/sim/mundo/recursos';
import { crearAzar } from '../src/sim/nucleo/azar';
import { envejecer } from '../src/sim/objetos/comida';
import { Deposito } from '../src/sim/objetos/deposito';
import { Catalogo, claveDe, masaDe, Mochila } from '../src/sim/objetos/mochila';
import { duraDe, laborDe, saberVacio, Taller } from '../src/sim/objetos/taller';
import { Peces } from '../src/sim/peces';
import { SIN_ORDENES } from '../src/sim/personaje/personaje';
import { Reloj } from '../src/sim/tiempo';
import { Vida } from '../src/sim/vida';
import { epoca, LIMITE, montar } from './ayuda';

const cat = new Catalogo(epoca);
const tec = (id: string) => epoca.tecnicas.find((t) => t.id === id)!;
const LLANO = [700, -350] as const;

function escena(x: number, z: number, semilla = 9) {
  const w = montar(77);
  const m = new Mochila(inventarioVacio(), cat);
  const t = new Taller(epoca, m, saberVacio());
  const reloj = new Reloj(epoca.info.tiempo, 0.5);
  const p = w.nacer(x, z);
  const sucesos: Suceso[] = [];
  const emitir = (s: Suceso) => { sucesos.push(s); };
  const cazados = {};
  const v = new Vida(epoca, 77, p, w.solido, reloj, m, t, (a, b) => w.gen.biomaDominante(a, b), LIMITE, { cuerpo: cuerpoSano(), cazados, lugares: [], refugio: null }, crearAzar(semilla), emitir);
  (v.fauna as any).poblar = () => {};
  (v.peces as any).poblar = () => {};
  const f = new Faena(p, new Recursos(w.sembrador.elementos, {}, () => reloj.dias), m, t, [], (a, b, y) => w.solido.apoyo(a, b, y), crearAzar(5), emitir);
  f.extras = () => v.acciones(f);
  const pasar = (s: number, orden = SIN_ORDENES) => { for (let i = 0; i < s * 60; i++) { p.paso(orden, 1 / 60); f.paso(1 / 60, orden.fuerza > 0.05); v.paso(1 / 60); reloj.avanzar(1 / 60); } };
  pasar(0.4);
  const accion = (verbo: RegExp) => { f.revisar(); pasar(0.05); return [f.conLaHerramienta, ...f.conLaMano].find((o): o is Accion => o?.tipo === 'accion' && verbo.test(o.verbo)); };
  const dar = (id: string, mat: string, n = 1) => { for (let i = 0; i < n; i++) m.inv.carga.push(cat.simple(id, mat)); };
  const de = (tipo: Suceso['tipo']) => sucesos.filter((s) => s.tipo === tipo);
  return { w, m, t, reloj, p, v, f, sucesos, de, pasar, accion, dar, cazados };
}
/** Una orilla con agua de verdad delante, mirando hacia ella. */
function orilla() {
  const w = montar(77);
  const s = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
  const hondo = (x: number, z: number) => { const { nivel } = w.solido.agua(x, z, s); return nivel - w.solido.apoyo(x, z, nivel); };
  const { inicio } = epoca.mundo;
  for (let r = 0; r < 900; r += 4) for (let a = 0; a < 6.28; a += 0.12) {
    const x = inicio.x + Math.sin(a) * r, z = inicio.z + Math.cos(a) * r;
    if (hondo(x, z) > -0.15 || hondo(x, z) < -0.8) continue;
    for (let g = 0; g < 6.28; g += 0.3) if ([3, 4, 5].every((d) => { const h = hondo(x + Math.sin(g) * d, z + Math.cos(g) * d); return h > 0.45 && h < 1.2; })) return { x, z, rumbo: g };
  }
  throw new Error('no hay orilla');
}

describe('trabajar', () => {
  test('cuesta un rato, con sus golpes, y dejarlo a medias no gasta nada', () => {
    const q = escena(...LLANO);
    const t = tec('tallar-lascas');
    let hechas = 0;
    const empezar = () => q.f.fabricar(() => { hechas++; }, { dura: duraDe(t), labor: laborDe(t, epoca) });
    empezar();
    q.pasar(1);
    expect(q.f.gesto?.labor).toBe('picar');
    q.pasar(0.3, { ...SIN_ORDENES, z: 1, fuerza: 1 });
    expect(q.f.ocupado).toBe(false);
    expect(hechas).toBe(0);
    q.sucesos.length = 0;
    empezar();
    q.pasar(duraDe(t) + 0.1);
    expect(hechas).toBe(1);
    expect(q.de('labor').length).toBeGreaterThanOrEqual(Math.floor(duraDe(t) / COMPAS) - 1);
  });

  test('cada técnica tiene su manera y ninguna dura más de siete segundos', () => {
    expect(['tallar-lascas', 'montar-hacha', 'hoguera', 'raspar-piel', 'asar-pescado', 'choza', 'hoyo'].map((i) => laborDe(tec(i), epoca))).toEqual(['picar', 'atar', 'frotar', 'raspar', 'asar', 'montar', 'montar']);
    for (const t of epoca.tecnicas) expect(duraDe(t), t.id).toBeLessThan(7);
    expect(duraDe(tec('choza'))).toBeGreaterThan(duraDe(tec('tallar-lascas')));
  });

  test('sabe cuántas veces seguidas se puede hacer algo', () => {
    const q = escena(...LLANO);
    q.dar('hueso', 'hueso', 3);
    expect(q.t.veces(tec('tallar-anzuelo'))).toBe(3);
    q.dar('carne', 'carne', 20);
    expect(q.t.veces(tec('asar-carne'), 5)).toBe(5);
  });
});

describe('el fuego', () => {
  const junto = (d: number) => {
    const q = escena(...LLANO);
    q.v.lugares.poner('hoguera', q.p.e.x + d, q.p.e.y, q.p.e.z, 0);
    return q;
  };
  test('pisarlo quema y echa fuera', () => {
    const q = junto(0.2);
    q.pasar(0.3);
    expect(q.de('quema')).toHaveLength(1);
    expect(q.v.cuerpo.e.salud).toBeLessThan(95);
    q.pasar(2.5);
    const l = q.v.lugares.lista[0];
    expect(Math.hypot(q.p.e.x - l.x, q.p.e.z - l.z)).toBeGreaterThan(0.8);
    expect(q.de('quema').length).toBeLessThanOrEqual(2);
    expect(q.v.cuerpo.e.salud).toBeGreaterThan(60);
  });
  test('a un paso calienta y no quema; apagado del todo, tampoco', () => {
    const q = junto(1.3);
    q.pasar(5);
    expect(q.de('quema')).toHaveLength(0);
    const r = junto(0.2);
    r.v.lugares.lista[0].hasta = r.reloj.dias - 3;
    r.pasar(1);
    expect(r.de('quema')).toHaveLength(0);
  });
  test('insistir mata: no hay truco para quedarse dentro', () => {
    const q = junto(0.2);
    const l = q.v.lugares.lista[0];
    for (let i = 0; i < 60 && !q.v.caido; i++) { q.p.e.x = l.x; q.p.e.z = l.z; q.p.e.y = l.y; q.p.e.modo = 'suelo'; q.pasar(0.4); }
    expect(q.v.caido).toBe(true);
  });
});

describe('pescar', () => {
  const o = orilla();
  const def = epoca.peces[0];
  const aqui = (semilla = 9) => {
    const q = escena(o.x, o.z, semilla);
    q.p.e.rumbo = o.rumbo;
    return q;
  };
  test('hay peces donde hay agua y nunca en seco', () => {
    const w = montar(77);
    const p = new Peces(epoca.peces, 77, { agua: (x, z, s) => w.solido.agua(x, z, s), fondo: (x, z, n) => w.solido.apoyo(x, z, n) }, {}, () => 0, crearAzar(4));
    const q = { x: o.x, z: o.z, velocidad: 0, agachado: false };
    for (let i = 0; i < 900; i++) {
      p.paso(1 / 15, { ...q, velocidad: i % 200 > 150 ? 5 : 0 }, null);
      for (const z of p.vivos) expect(p.hondo(z.x, z.z)).toBeGreaterThan(0.05);
    }
    expect(p.vivos.length).toBeGreaterThan(2);
  });
  test('quien corre los espanta desde lejos; quien va despacio, no', () => {
    const q = aqui();
    const x = o.x + Math.sin(o.rumbo) * 4, z = o.z + Math.cos(o.rumbo) * 4;
    const pez = q.v.peces.nacer(def, x, z);
    q.v.peces.paso(1 / 15, { x: o.x, z: o.z, velocidad: 0.5, agachado: true }, null);
    expect(pez.huye).toBeLessThanOrEqual(0);
    q.v.peces.paso(1 / 15, { x: o.x, z: o.z, velocidad: 5, agachado: false }, null);
    expect(pez.huye).toBeGreaterThan(0);
  });
  test('con lanza se arponea lo que está cerca, y a veces se falla', () => {
    let bien = 0, mal = 0;
    for (let s = 1; s <= 24; s++) {
      const q = aqui(s);
      q.dar('fibra', 'fibra-vegetal', 1);
      const lanza = { def: 'lanza', piezas: cat.objetos.get('lanza')!.piezas.map((p) => ({ rol: p.rol, material: p.materiales[0], masaKg: 0.3 })), desgaste: 0 };
      q.m.inv.carga.push(lanza as any);
      q.m.empunar(claveDe(lanza as any));
      const pez = q.v.peces.nacer(def, o.x + Math.sin(o.rumbo) * 2.6, o.z + Math.cos(o.rumbo) * 2.6);
      const a = q.accion(/Arponear/);
      expect(a, 'se ofrece').toBeTruthy();
      q.f.hacer(a!);
      q.pasar(0.8);
      if (q.m.inv.carga.some((x) => x.def === 'pescado')) { bien++; expect(q.v.peces.vivos).not.toContain(pez); } else mal++;
    }
    expect(bien).toBeGreaterThan(mal);
    expect(mal).toBeGreaterThan(0);
  });
  const conSedal = (semilla = 9) => {
    const q = aqui(semilla);
    const d = cat.objetos.get('sedal')!;
    const s = { def: 'sedal', piezas: d.piezas.map((p) => ({ rol: p.rol, material: p.materiales[0], masaKg: 0.3 })), desgaste: 0 };
    q.m.inv.carga.push(s as any);
    q.m.empunar(claveDe(s as any));
    q.f.hacer(q.accion(/Echar sedal/)!);
    q.pasar(0.8);
    return { ...q, sedal: s };
  };
  test('con sedal: se echa, pican, se tira a tiempo y sale', () => {
    const q = conSedal();
    expect(q.v.sedal).not.toBeNull();
    let s = 0;
    for (; s < 40 && !(q.v.sedal!.pica > 0); s += 0.1) q.pasar(0.1);
    expect(s).toBeLessThan(40);
    expect(q.sucesos).toContainEqual(expect.objectContaining({ tipo: 'pesca', que: 'pica' }));
    q.f.hacer(q.accion(/Tira/)!);
    q.pasar(0.6);
    expect(q.m.inv.carga.some((x) => x.def === 'pescado')).toBe(true);
    expect(q.sedal.desgaste).toBeGreaterThan(0);
    expect(q.t.saber.vistos.some((v) => v.startsWith('pesca:'))).toBe(true);
  });
  test('si no se tira se escapa, y si uno se va se recoge', () => {
    const q = conSedal();
    for (let s = 0; s < 60 && !q.sucesos.some((x) => x.tipo === 'pesca' && x.que === 'escapa'); s += 0.2) q.pasar(0.2);
    expect(q.sucesos).toContainEqual(expect.objectContaining({ tipo: 'pesca', que: 'escapa' }));
    q.p.e.x -= Math.sin(o.rumbo) * 2; q.p.e.z -= Math.cos(o.rumbo) * 2;
    q.pasar(0.3);
    expect(q.v.sedal).toBeNull();
  });
  test('un tramo se agota y con los días se recupera', () => {
    let dias = 1;
    const w = montar(77);
    const p = new Peces(epoca.peces, 77, { agua: (x, z, s) => w.solido.agua(x, z, s), fondo: (x, z, n) => w.solido.apoyo(x, z, n) }, {}, () => dias, crearAzar(4));
    const x = o.x + Math.sin(o.rumbo) * 4, z = o.z + Math.cos(o.rumbo) * 4;
    const n = p.quedan(x, z);
    for (let i = 0; i < n; i++) p.sacar(p.nacer(def, x, z));
    expect(p.quedan(x, z)).toBe(0);
    dias = 4;
    expect(p.quedan(x, z)).toBe(n);
  });
});

describe('guardar', () => {
  const con = (tipo: TipoLugar = 'cesto') => {
    const q = escena(...LLANO);
    const l = q.v.lugares.poner(tipo, q.p.e.x + 1, q.p.e.y, q.p.e.z, 0);
    l.guarda = [];
    q.pasar(0.2);
    return { ...q, l, d: new Deposito(l, q.m) };
  };
  test('meter y sacar no crea ni pierde nada', () => {
    const q = con();
    q.dar('piedra', 'basalto', 3);
    q.dar('rama', 'roble', 4);
    const k = claveDe(cat.simple('piedra', 'basalto'));
    expect(q.d.meter(k, 1)).toBe(1);
    expect(q.d.meter(k)).toBe(2);
    expect(q.m.cuantos(k)).toBe(0);
    expect(q.l.guarda).toHaveLength(3);
    expect(q.d.meterSobrante()).toBe(4);
    expect(q.m.inv.carga).toHaveLength(0);
    q.d.sacarTodo();
    expect(q.m.inv.carga.length + q.l.guarda!.length).toBe(7);
    expect(q.m.inv.carga.length).toBeGreaterThan(0);
  });
  test('tiene un límite y no lo pasa', () => {
    const q = con();
    q.dar('piedra', 'basalto', 200);
    q.d.meterSobrante();
    expect(q.l.guarda!.reduce((s, o) => s + masaDe(o), 0)).toBeLessThanOrEqual(q.d.capacidad.kg + 0.01);
    expect(q.m.inv.carga.length).toBeGreaterThan(0);
    expect(q.m.inv.carga.length + q.l.guarda!.length).toBe(200);
  });
  test('lo guardado al lado vale para fabricar; desde lejos, no', () => {
    const q = con();
    for (let i = 0; i < 6; i++) q.l.guarda!.push(cat.simple('fibra', 'fibra-vegetal'));
    const t = tec('cama');
    expect(q.t.alcanza(t, q.t.sugerir(t))).toBe(true);
    expect(q.t.intentar(t, q.t.sugerir(t))?.lugar).toBe('cama');
    expect(q.l.guarda!.length).toBe(6 - t.piezas[0].cuantos);
    q.l.x += 20;
    q.pasar(0.2);
    expect(q.m.aMano).toHaveLength(0);
  });
  test('no se tira uno lleno para hacer otro, y se abre con el botón', () => {
    const q = con('hoyo');
    for (let i = 0; i < 20; i++) if (!q.v.lugares.lleno('hoyo')) q.v.lugares.poner('hoyo', q.p.e.x + 30 + i, 0, 0, 0);
    expect(q.v.lugares.lleno('hoyo')).toBe(true);
    expect(q.v.montar('hoyo')).toBe(false);
    expect(q.v.lugares.lista).toContain(q.l);
    q.p.e.rumbo = Math.PI / 2;
    q.f.hacer(q.accion(/Abrir hoyo/)!);
    q.pasar(0.5);
    expect(q.de('abre')).toHaveLength(1);
  });
  test('la comida se pasa, asada aguanta más y en el hoyo más todavía', () => {
    const dura = (id: string, mat: string, ritmo: number) => {
      const l = [cat.simple(id, mat)];
      let d = 0;
      while (l.length && d < 50) { envejecer(l, 0.05, ritmo, cat); d += 0.05; }
      return d;
    };
    expect(dura('pescado', 'pescado', 1)).toBeLessThan(dura('pescado-asado', 'pescado-asado', 1));
    expect(dura('carne', 'carne', 1)).toBeLessThan(dura('carne-asada', 'carne-asada', 1));
    expect(dura('carne', 'carne', 0.4)).toBeGreaterThan(2 * dura('carne', 'carne', 1));
    expect(dura('piedra', 'basalto', 1)).toBeGreaterThan(49);
  });
  test('la partida guarda lo de dentro y las de antes se abren igual', () => {
    const base = { juego: 'creciente', version: 5, epoca: 'creciente-fertil', semilla: 1, dias: 1, personaje: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rumbo: 0, modo: 'suelo', energia: 100, agotado: false, agachado: false }, camara: { yaw: 0, pitch: 0, zoom: 5 }, inventario: inventarioVacio(), saber: saberVacio(), cuerpo: cuerpoSano(), guardada: 'x' };
    const l = { tipo: 'cesto', x: 1, y: 2, z: 3, giro: 0, hasta: 99, guarda: [cat.simple('piedra', 'basalto'), { roto: 1 }, null] };
    const p = deTexto(JSON.stringify({ ...base, lugares: [l] })) as Partida;
    expect(p.lugares[0].guarda).toEqual([cat.simple('piedra', 'basalto')]);
    const v4 = deTexto(JSON.stringify({ ...base, version: 4, lugares: [{ tipo: 'choza', x: 1, y: 2, z: 3, giro: 0, hasta: 99 }, { ...l, guarda: undefined }] }));
    expect(v4.version).toBe(10);
    expect(v4.lugares[0].guarda).toBeUndefined();
    expect(v4.lugares[1].guarda).toEqual([]);
  });
});
