import { describe, expect, test } from 'vitest';
import { Consejero, guiaNueva, guiaVeterana, MAX_ELEGIDOS, PRIMER_ALBA, type GuiaGuardada } from '../src/sim/consejero';
import { cuerpoSano } from '../src/sim/cuerpo';
import { inventarioVacio } from '../src/sim/datos/inventario';
import { Faena, type Accion, type Suceso } from '../src/sim/faena';
import { Exploracion, mapaVacio } from '../src/sim/mapa';
import { CAPAS, type Capa } from '../src/sim/mundo/plantas';
import { Recursos } from '../src/sim/mundo/recursos';
import { crearAzar } from '../src/sim/nucleo/azar';
import { Catalogo, Mochila } from '../src/sim/objetos/mochila';
import { saberVacio, Taller } from '../src/sim/objetos/taller';
import { Reloj } from '../src/sim/tiempo';
import { Vida } from '../src/sim/vida';
import { epoca, LIMITE, montar } from './ayuda';

const cat = new Catalogo(epoca);
const PASO = 1 / 60;

/** Una partida entera sin pantalla. */
function partida(semilla: number, g: GuiaGuardada = guiaNueva(), x = epoca.mundo.inicio.x, z = epoca.mundo.inicio.z) {
  const w = montar(semilla);
  const reloj = new Reloj(epoca.info.tiempo);
  const m = new Mochila(inventarioVacio(), cat);
  const taller = new Taller(epoca, m, saberVacio());
  const p = w.nacer(x, z);
  const sucesos: Suceso[] = [];
  const azar = crearAzar(semilla);
  let c: Consejero | undefined;
  const emitir = (s: Suceso) => { sucesos.push(s); c?.anotar(s); if (s.tipo === 'come') v.cuerpo.comer(cat.objetos.get(s.objeto.def)!.comestible!); };
  const recursos = new Recursos(w.sembrador.elementos, {}, () => reloj.dias);
  const v = new Vida(epoca, semilla, p, w.solido, reloj, m, taller, (a, b) => w.gen.biomaDominante(a, b), LIMITE, { cuerpo: cuerpoSano(), cazados: {}, lugares: [], refugio: null }, azar, emitir);
  v.suaveHasta = PRIMER_ALBA;
  const f = new Faena(p, recursos, m, taller, [], (a, b, y) => w.solido.apoyo(a, b, y), azar, emitir);
  f.extras = () => v.acciones(f);
  const mapa = new Exploracion(epoca.mundo.lado, mapaVacio());
  c = new Consejero(epoca.guia, epoca, g, { personaje: p, vida: v, mochila: m, taller, reloj, recursos, mapa, gen: w.gen, limite: LIMITE }, emitir);
  taller.alHacer = (t) => c!.hizo(t);
  const puestas = new Set<string>();
  /** Lo mismo que ve el móvil en calidad baja. */
  const cargar = () => {
    for (const [capa, R] of [['alta', 130], ['baja', 36]] as [Capa, number][]) {
      const L = CAPAS[capa].lado;
      for (let i = Math.floor((p.e.x - R) / L); i <= Math.floor((p.e.x + R) / L); i++) for (let j = Math.floor((p.e.z - R) / L); j <= Math.floor((p.e.z + R) / L); j++) {
        const k = `${capa}${i},${j}`;
        if (puestas.has(k)) continue;
        puestas.add(k);
        const celda = w.sembrador.generar(capa, i, j);
        recursos.poner(celda);
        if (capa === 'alta' && !w.solido.tiene(i, j)) w.solido.poner(celda);
      }
    }
    mapa.ver(p.e.x, p.e.z, 150);
  };
  cargar();
  const dar = (id: string, mat: string, n = 1) => { for (let i = 0; i < n; i++) { m.inv.carga.push(cat.simple(id, mat)); taller.visto(id); } };
  const pasar = (s: number, orden = { x: 0, z: 0, fuerza: 0, esprintar: false, saltar: false }, giro = 0) => {
    for (let i = 0; i < s * 60; i++) {
      p.paso(orden, PASO); f.paso(PASO, orden.fuerza > 0.05); v.paso(PASO); c!.paso(PASO, giro); reloj.avanzar(PASO);
    }
  };
  return { w, reloj, m, taller, p, v, f, c, mapa, recursos, sucesos, cargar, dar, pasar };
}

/**
 * Alguien que no ha jugado nunca: no sabe nada y solo hace lo que dice el aviso.
 * Va adonde señala, toca lo que late y fabrica lo que se le abre.
 */
function novato(semilla: number) {
  const q = partida(semilla);
  const { p, c, f, v, taller, reloj, sucesos } = q;
  const diario: string[] = [];
  let atasco = 0, rodeo = 0, ultimo = '', caidas = 0;
  let previo = { x: p.e.x, z: p.e.z };
  for (let s = 0; s < 2400 && reloj.dias < 2 && c.g.primerDia; s += 0.1) {
    if (Math.round(s * 10) % 10 === 0) q.cargar();
    const k = c.consejo;
    if (k && `${k.id}${k.texto}` !== ultimo) { ultimo = `${k.id}${k.texto}`; diario.push(`${reloj.dias.toFixed(2)} ${k.texto}`); }
    let orden = { x: 0, z: 0, fuerza: 0, esprintar: false, saltar: false };
    let giro = 0;
    if (f.ocupado || !k) { /* espera */ }
    else if (k.senala === 'andar') orden = { ...orden, z: 1, fuerza: 1 };
    else if (k.senala === 'mirar') giro = 0.05;
    else if (k.senala === 'mochila') {
      if (k.tecnica) {
        const t = c.tecnica(k.tecnica);
        if (t.resultado.lugar && !v.sitio()) orden = { ...orden, x: 1, fuerza: 1 };
        else f.fabricar(() => {
          f.parar();
          const r = taller.intentar(t, taller.sugerir(t));
          if (r?.objetos.length) f.recibir(r.objetos);
          if (r?.lugar) v.montar(r.lugar);
        });
      } else {
        const come = q.m.inv.carga.filter((o) => (cat.objetos.get(o.def)!.comestible?.comida ?? 0) >= 3)[0];
        if (come) { q.m.empunar(q.m.montones().find((x) => x.objetos.includes(come))!.clave); f.comer(); }
      }
    } else if (k.senala === 'accion') {
      const o = f.conLaMano[0];
      const dormir = f.conLaMano.find((x): x is Accion => x.tipo === 'accion' && x.verbo === 'Dormir');
      if (k.id === 'sueno' && dormir) { v.dormir(); c.durmio(); }
      // Pulsa lo que ofrece el botón; si no es lo que busca, elige en la lista lo que toca.
      else {
        const quiere = k.icono === 'agua' ? f.conLaMano.find((x) => x.verbo.startsWith('Beber')) : /Reaviva/.test(k.texto) ? f.conLaMano.find((x) => x.verbo === 'Reavivar') : f.conLaMano.find((x) => x.tipo === 'mundo' && !!k.destino && Math.hypot(x.blanco.x - k.destino!.x, x.blanco.z - k.destino!.z) < 0.2);
        if (quiere ?? o) f.hacer(quiere ?? o);
        if (!quiere && k.destino) orden = { x: k.destino.x - p.e.x, z: k.destino.z - p.e.z, fuerza: 0.5, esprintar: false, saltar: false };
      }
    } else if (k.destino) {
      const g = Math.atan2(k.destino.x - p.e.x, k.destino.z - p.e.z) + rodeo;
      orden = { x: Math.sin(g), z: Math.cos(g), fuerza: 0.9, esprintar: false, saltar: atasco > 6 };
    } else if (!/duerme|noche/.test(k.texto) && !/Quédate/.test(k.texto)) orden = { ...orden, x: Math.sin(s / 20), z: Math.cos(s / 20), fuerza: 0.9 };
    if (orden.fuerza) {
      const d = Math.hypot(p.e.x - previo.x, p.e.z - previo.z);
      atasco = d < 0.08 ? atasco + 1 : Math.max(0, atasco - 1);
      if (atasco > 10) { rodeo = rodeo > 0 ? -1.1 : 1.1; atasco = 0; } else if (Math.round(s * 10) % 40 === 0) rodeo = 0;
      const l = Math.hypot(orden.x, orden.z) || 1;
      orden.x /= l; orden.z /= l;
    }
    previo = { x: p.e.x, z: p.e.z };
    q.pasar(0.1, orden, giro);
    if (v.caido) { caidas++; const r = v.recuperar(); Object.assign(p.e, { x: r.x, z: r.z, y: q.w.suelo.en(r.x, r.z) }); }
  }
  return { ...q, diario, caidas, avisos: sucesos.filter((s) => s.tipo === 'guia') };
}

describe('la guía del principio', () => {
  test('de noche nunca manda a dormir al cesto, y en vela se sigue al amanecer', () => {
    const q = partida(7);
    q.reloj.dias = 0.85;
    const e = q.p.e;
    q.v.lugares.poner('cesto', e.x + 3, e.y, e.z, 0);
    const cama = q.v.lugares.poner('cama', e.x + 30, e.y, e.z, 0);
    q.pasar(1);
    expect(q.c.consejo?.id).toBe('sueno');
    expect(q.c.consejo?.destino?.x).toBeCloseTo(cama.x, 3);
    q.reloj.dias = PRIMER_ALBA;
    q.pasar(1);
    expect(q.c.g.humo).not.toBeNull();
    expect(q.c.g.cuenta['dormir.0']).toBe(1);
  }, 60000);

  test.each([77, 5, 2024, 999, 31337])('quien solo sigue el aviso llega vivo al segundo día y encuentra el humo (semilla %i)', (semilla) => {
    const r = novato(semilla);
    const cuento = r.diario.join('\n');
    expect(r.caidas, cuento).toBe(0);
    expect(r.c.g.hechos.slice().sort(), cuento).toEqual(expect.arrayContaining(epoca.guia.pasos.map((p) => p.id)));
    expect(r.c.g.primerDia).toBe(false);
    // El fuego se enciende antes de que caiga la noche.
    const fuego = r.diario.findIndex((d) => /hasta la noche|duerme junto/.test(d));
    expect(Number(r.diario[fuego].split(' ')[0]), cuento).toBeLessThan(18.5 / 24);
    if (process.env.DIARIO) console.log(cuento);
  }, 60000);

  test('lo urgente va por orden: peligro, frío, sed, hambre y sueño', () => {
    const q = partida(77, guiaVeterana());
    (q.v.fauna as any).poblar = () => {};
    const e = q.v.cuerpo.e;
    const dice = () => { q.pasar(0.5); return q.c.consejo?.id; };
    q.reloj.dias = 0.85;
    expect(dice()).toBe('sueno');
    e.comida = 20; expect(dice()).toBe('hambre');
    e.agua = 20; expect(dice()).toBe('sed');
    e.calor = 20; expect(dice()).toBe('frio');
    const jabali = epoca.animales.find((a) => a.caracter === 'embiste')!;
    q.v.fauna.nacer(jabali, q.p.e.x + 6, q.p.e.z).estado = 'avisa';
    expect(dice()).toBe('peligro');
  });

  test('el aviso no parpadea alrededor del límite', () => {
    const q = partida(77, guiaVeterana());
    q.v.cuerpo.e.agua = 39;
    q.pasar(0.5);
    expect(q.c.consejo?.id).toBe('sed');
    q.v.cuerpo.e.agua = 45;
    q.pasar(0.5);
    expect(q.c.consejo?.id).toBe('sed');
    q.v.cuerpo.e.agua = 70;
    q.pasar(0.5);
    expect(q.c.consejo?.id).not.toBe('sed');
  });

  test('solo señala agua que ya se ha visto; si no, da una pista', () => {
    const q = partida(77, guiaVeterana());
    q.v.cuerpo.e.agua = 20;
    q.pasar(0.5);
    const d = q.c.consejo!.destino!;
    expect(q.mapa.visto(d.x, d.z)).toBe(true);
    const a = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
    expect(q.w.gen.agua(d.x, d.z, a).nivel).toBeGreaterThan(q.w.gen.altura(d.x, d.z));
    q.mapa.bits.fill(0);
    q.pasar(1.5);
    expect(q.c.consejo?.destino).toBeUndefined();
    expect(q.c.consejo?.texto).toContain(epoca.guia.pistas.agua);
  });

  test('vale cualquier orden y dice cuánto falta', () => {
    const q = partida(77);
    (q.v.fauna as any).poblar = () => {};
    q.dar('rama', 'madera-roble', 4);
    const paso = (id: string) => epoca.guia.pasos.find((p) => p.id === id)!;
    expect(q.c.tareasDe(paso('recoger')).map((t) => t.lleva)).toEqual([0, 4, 0]);
    const hoguera = q.c.piezas(q.c.tecnica('hoguera'));
    expect(hoguera.find((p) => p.objeto === 'rama')).toMatchObject({ hay: 4, hacen: 3 });
    expect(hoguera.find((p) => p.objeto === 'taladro')).toMatchObject({ hay: 0, hacen: 1, con: { id: 'palos-fuego' } });
    q.c.hizo('palos-fuego');
    q.c.hizo('hoguera');
    q.pasar(0.5);
    expect(q.c.g.hechos).toContain('fuego');
    expect(q.c.g.hechos).not.toContain('recoger');
  });

  test('la primera noche nada mata; después, sí', () => {
    const q = partida(77);
    (q.v.fauna as any).poblar = () => {};
    Object.assign(q.v.cuerpo.e, { salud: 14, comida: 0, agua: 0, calor: 0 });
    q.reloj.dias = 0.9;
    q.pasar(60);
    expect(q.v.caido).toBe(false);
    expect(q.v.cuerpo.e.salud).toBeGreaterThanOrEqual(12);
    q.reloj.dias = 1.4;
    q.pasar(240);
    expect(q.v.caido).toBe(true);
  });

  test('se puede saltar, apagar y repetir', () => {
    const q = partida(77);
    q.pasar(0.5);
    expect(q.c.consejo?.id).toBe('paso:mover');
    q.c.saltar();
    q.pasar(0.5);
    expect(q.c.consejo?.id).toBe('objetivo:guardar');
    q.c.activar(false);
    q.v.cuerpo.e.agua = 5;
    q.pasar(0.5);
    expect(q.c.consejo).toBeNull();
    expect(q.v.callado).toBe(false);
    q.v.cuerpo.e.agua = 90;
    q.c.repetir();
    q.pasar(0.5);
    expect(q.c.consejo?.id).toBe('paso:mover');
  });

  test('los objetivos van en orden; uno se puede adelantar y al cumplirlo se vuelve al orden', () => {
    const q = partida(77, guiaVeterana());
    (q.v.fauna as any).poblar = () => {};
    q.pasar(0.5);
    expect(q.c.consejo).toMatchObject({ id: 'objetivo:guardar', tecnica: 'cesto-grande' });
    expect(q.c.consejo?.texto).toMatch(/Falta manojo de fibra: 0 de 8/);
    for (const id of ['techo', 'cama']) expect(q.c.elegir(id)).toBe(true);
    expect(q.c.g.elegidos).toEqual(['cama']);
    expect(q.c.g.elegidos).toHaveLength(MAX_ELEGIDOS);
    q.dar('fibra', 'fibra-vegetal', 6);
    q.pasar(0.5);
    expect(q.c.consejo).toMatchObject({ id: 'objetivo:cama', tecnica: 'cama', senala: 'mochila' });
    q.taller.intentar(q.c.tecnica('cama'), q.taller.sugerir(q.c.tecnica('cama')));
    q.pasar(0.5);
    expect(q.c.g.elegidos).toEqual([]);
    expect(q.c.objetivo?.id).toBe('guardar');
    expect(q.sucesos).toContainEqual(expect.objectContaining({ tipo: 'guia', que: 'objetivo' }));
    expect(q.c.elegir('cama')).toBe(false);
  });

  test('si lo que falta está guardado, dice dónde y lleva hasta allí', () => {
    const q = partida(77, guiaVeterana());
    (q.v.fauna as any).poblar = () => {};
    const e = q.p.e;
    const l = q.v.lugares.poner('cesto', e.x + 30, e.y, e.z, 0);
    l.guarda = Array.from({ length: 6 }, () => cat.simple('fibra', 'fibra-vegetal'));
    q.c.elegir('cama');
    q.pasar(0.5);
    expect(q.c.consejo?.texto).toMatch(/cesto grande/);
    expect(q.c.consejo?.destino).toMatchObject({ x: l.x, z: l.z });
    l.x = e.x + 1;
    q.pasar(0.5);
    expect(q.c.consejo).toMatchObject({ senala: 'mochila', tecnica: 'cama' });
  });

  test('todos los objetivos abiertos llevan a algo que se puede hacer', () => {
    for (const o of epoca.guia.objetivos) {
      const { tarea: t } = o;
      if (t.tipo === 'sabe') expect(epoca.tecnicas.some((q) => q.id === t.tecnica), o.id).toBe(true);
      else expect(t.clave, o.id).toBeTruthy();
    }
    for (const c of epoca.guia.capitulos) expect(c.cerrado || epoca.guia.objetivos.some((o) => o.capitulo === c.id), c.id).toBeTruthy();
  });
});
