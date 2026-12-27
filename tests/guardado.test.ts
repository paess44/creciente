import { ingenioNuevo } from '../src/sim/tribu/ingenio';
import { describe, expect, test } from 'vitest';
import { Almacen, type Cajon } from '../src/guardado/almacen';
import { aTexto, deTexto, type Partida } from '../src/guardado/partida';
import { guiaNueva, guiaVeterana } from '../src/sim/consejero';
import { cuerpoSano } from '../src/sim/cuerpo';
import { estadoInicial } from '../src/sim/personaje/personaje';
import { inventarioVacio } from '../src/sim/datos/inventario';
import { mapaVacio } from '../src/sim/mapa';
import { sociedadNueva } from '../src/sim/tribu/sociedad';
import { asuntosNuevos } from '../src/sim/tribu/asuntos';
import { aprendeNuevo } from '../src/sim/aprende';
import { saberVacio } from '../src/sim/objetos/taller';

const partida = (x: number, guardada: string): Partida => ({
  juego: 'creciente', version: 10, epoca: 'creciente-fertil', tierra: 'antigua', semilla: 42, dias: 3.4,
  personaje: { ...estadoInicial(x, 12.5, -300.25, 1.1), modo: 'suelo', energia: 61 },
  camara: { yaw: 0.4, pitch: 0.2, zoom: 5 }, inventario: inventarioVacio(), saber: saberVacio(), mapa: mapaVacio(), cambios: { '12,30': { talar: [4.5, 1] } }, sueltos: [], cuerpo: { ...cuerpoSano(), agua: 33 }, lugares: [], cazados: { '3,4': [1, 2.5] }, refugio: { x: 5, z: 6 }, guia: { ...guiaNueva(), cuenta: { 'recoger.0': 1 }, hechos: ['mover'], elegidos: ['cama'], humo: { x: 1, z: 2, visto: false } }, tribu: null, sociedad: sociedadNueva(3.4), asuntos: asuntosNuevos(), aprender: aprendeNuevo(), segundosJugados: 900, guardada,
});
const cajon = (): Cajon & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};

describe('guardado', () => {
  test('exportar e importar devuelve la partida idéntica', () => {
    const p = partida(123.456, '2026-01-01T10:00:00Z');
    expect(deTexto(aTexto(p))).toEqual(p);
  });
  test('una partida de la primera versión se abre, con la mochila vacía', () => {
    const v1 = { ...partida(7, 'x'), version: 1, inventario: { manos: [null, null], barra: [null, null, null, null, null], carga: [] }, saber: undefined, mapa: undefined, cambios: undefined, sueltos: undefined };
    const p = deTexto(JSON.stringify(v1));
    expect(p.version).toBe(10);
    expect(p.personaje.x).toBe(7);
    expect(p.inventario).toEqual(inventarioVacio());
    expect(p.saber).toEqual(saberVacio());
  });
  test('una partida de la segunda versión conserva la mochila y empieza sana', () => {
    const base = partida(7, 'x');
    const { cuerpo: _c, lugares: _l, cazados: _z, refugio: _r, ...v2 } = base;
    const carga = [{ def: 'piedra', piezas: [{ rol: 'cuerpo' as const, material: 'silex', masaKg: 0.5 }], desgaste: 0 }];
    const { puesto: _p, ...inv } = { ...inventarioVacio(), carga };
    const p = deTexto(JSON.stringify({ ...v2, version: 2, inventario: inv }));
    expect(p.version).toBe(10);
    expect(p.inventario.carga).toEqual(carga);
    expect(p.inventario.puesto).toBeNull();
    expect(p.cuerpo).toEqual(cuerpoSano());
    expect([p.lugares, p.cazados, p.refugio]).toEqual([[], {}, null]);
  });
  test('una partida anterior a la guía no repite lo básico, pero sí recibe avisos', () => {
    const { guia: _g, ...v3 } = partida(7, 'x');
    const p = deTexto(JSON.stringify({ ...v3, version: 3 }));
    expect(p.version).toBe(10);
    expect(p.guia).toEqual(guiaVeterana());
    expect([p.guia.activa, p.guia.primerDia]).toEqual([true, false]);
  });
  test('una guía dañada no impide abrir la partida', () => {
    const p = deTexto(JSON.stringify({ ...partida(7, 'x'), guia: { activa: 1, primerDia: 'sí', cuenta: { a: 'x', b: 2 }, elegidos: [3, 'a', 'b', 'c', 'd'], humo: { x: 'no' } } }));
    expect(p.guia).toEqual({ activa: true, primerDia: false, cuenta: { b: 2 }, hechos: [], elegidos: ['a'], humo: null });
  });
  test('una partida anterior a la tribu se abre igual y se guarda copia de cómo estaba', () => {
    const { tribu: _t, ...v5 } = { ...partida(7, '2026-01-01T10:00:00Z'), version: 5 };
    const c = cajon();
    const texto = JSON.stringify(v5);
    c.m.set('creciente.partida.a', texto);
    const a = new Almacen(c);
    const p = a.cargar()!;
    expect(p).toEqual({ ...partida(7, '2026-01-01T10:00:00Z'), vieja: true, version: 10 });
    expect(a.anteriores[0]?.texto).toBe(texto);
    // Las partidas nuevas no pisan esa copia.
    a.guardar(p);
    a.guardar({ ...p, guardada: '2026-01-01T10:00:09Z' });
    new Almacen(c).cargar();
    expect(a.anteriores[0]?.texto).toBe(texto);
  });
  test('una copia de otra versión no pisa a la que ya había', () => {
    const c = cajon();
    for (const version of [5, 6]) {
      c.m.set('creciente.partida.a', JSON.stringify({ ...partida(version, '2026-01-01T10:00:00Z'), version }));
      new Almacen(c).cargar();
    }
    expect(new Almacen(c).anteriores.map((q) => q.version)).toEqual([6, 5]);
  });
  test('metas, tratos y viajes se guardan; lo dañado se tira y no se cuelan etiquetas', () => {
    const viaje = { id: 1, que: 'explorar', quienes: ['ishen'], nombre: '<b>x', ruta: [[0, 0], [9, 9]], tramo: 0, en: 2, fase: 'va', t: 0, carga: [], notas: [] };
    const sociedad = { ...sociedadNueva(3.4), meta: 2, logrado: [1], pueblos: { orilla: { trato: 40, aprendido: true, invitado: false, ultima: 2, llego: -9 } }, salidas: [viaje, { ...viaje, ruta: 'mal' }], diario: [{ dia: 1, texto: '<img src=x>hola' }] };
    const p = deTexto(JSON.stringify({ ...partida(7, 'x'), sociedad }));
    expect(p.sociedad.meta).toBe(2);
    expect(p.sociedad.pueblos.orilla.trato).toBe(40);
    expect(p.sociedad.salidas).toHaveLength(1);
    expect(p.sociedad.salidas[0].nombre).toBe('bx');
    expect(p.sociedad.diario[0].texto).not.toMatch(/[<>]/);
  });
  test('la gente se guarda entera, y quien tenga datos dañados no estropea a los demás', () => {
    const uno = { id: 'a', e: { ...estadoInicial(1, 2, 3, 0) }, inv: inventarioVacio(), cuerpo: cuerpoSano(), cansancio: 12, brazos: [], encargo: null };
    const tribu = { campamento: { x: 4, z: 5 }, personas: [uno, { ...uno, id: 'b', e: { x: 'mal' } }] };
    const p = deTexto(JSON.stringify({ ...partida(7, 'x'), tribu }));
    expect(p.tribu).toEqual({ campamento: { x: 4, z: 5 }, personas: [{ ...uno, sabe: [], desde: 3.4, achaque: null }], nuevas: [], idas: [], obra: null, ingenio: ingenioNuevo(3.4) });
    expect(deTexto(JSON.stringify({ ...partida(7, 'x'), tribu: { campamento: {} } })).tribu).toBeNull();
  });
  test('los inventos, los senderos y los años se guardan; lo dañado se arregla o se tira', () => {
    const uno = { id: 'a', e: { ...estadoInicial(1, 2, 3, 0) }, inv: inventarioVacio(), cuerpo: cuerpoSano(), cansancio: 12, brazos: [], encargo: null, desde: 1, sabe: [{ a: 'fibra', x: 1, z: 2, n: 1, dia: 2 }, { a: 'fibra', x: 'mal' }], achaque: { de: 'edad', dia: 2, fin: 5 } };
    const ingenio = { ...ingenioNuevo(3.4), hechos: { pozo: 2 }, ideas: { zanja: { quien: 'a', problema: 'agua', dia: 2 }, mal: 3 }, nivel: { agua: 900 } };
    const l = (tipo: string, dato?: object) => ({ tipo, x: 1, y: 2, z: 3, giro: 0, hasta: 0, dato });
    const p = deTexto(JSON.stringify({ ...partida(7, 'x'), tribu: { campamento: { x: 4, z: 5 }, personas: [uno], senderos: '9,9,z', ingenio }, lugares: [l('zanja', { cauce: [[0, 0, 2], [5, 5, 1]], limpia: 7 }), l('zanja'), l('balsa'), l('tumba', { quien: '<i>Orke' })] }));
    expect(p.tribu!.personas[0]).toMatchObject({ desde: 1, achaque: { fin: 5 }, sabe: [{ a: 'fibra', n: 1 }] });
    expect(p.tribu!.ingenio).toMatchObject({ hechos: { pozo: 2 }, nivel: { agua: 100 }, ideas: { zanja: { quien: 'a' } } });
    expect(Object.keys(p.tribu!.ingenio!.ideas)).toEqual(['zanja']);
    expect(p.tribu!.senderos).toBe('9,9,z');
    expect(p.lugares.map((q) => q.tipo)).toEqual(['zanja', 'balsa', 'tumba']);
    expect(p.lugares[0].dato).toMatchObject({ limpia: 1 });
    expect(p.lugares[1].dato!.agua).toBeGreaterThan(0);
    expect(p.lugares[2].dato!.quien).not.toMatch(/[<>]/);
  });
  test('una partida de la versión 7 se abre en su mapa de siempre, sin cambiar nada más, y deja copia', () => {
    const { tierra: _t, ...v7 } = { ...partida(7, '2026-01-01T10:00:00Z'), version: 7 };
    const c = cajon(), texto = JSON.stringify(v7);
    c.m.set('creciente.partida.a', texto);
    const a = new Almacen(c);
    expect(a.cargar()).toEqual({ ...v7, vieja: true, version: 10, tierra: 'antigua' });
    expect(a.anteriores[0]).toMatchObject({ version: 7, texto });
  });
  test('cada partida recuerda su mapa, y una de antes nunca acaba en el nuevo', () => {
    expect(deTexto(aTexto({ ...partida(1, 'x'), tierra: 'real' })).tierra).toBe('real');
    expect(deTexto(JSON.stringify({ ...partida(1, 'x'), version: 7, tierra: 'real' })).tierra).toBe('antigua');
    expect(deTexto(JSON.stringify({ ...partida(1, 'x'), tierra: 'otra' })).tierra).toBe('antigua');
  });
  test('al empezar otro mundo, la partida anterior queda aparte y se puede volver', () => {
    const c = cajon(), a = new Almacen(c), p = partida(3, '2026-01-01T10:00:00Z');
    a.guardar(p);
    expect(a.apartada).toBeNull();
    expect(a.apartar(p)).toBe(true);
    a.borrar();
    expect(a.cargar()).toBeNull();
    expect(new Almacen(c).apartada).toEqual(p);
  });
  test('al reabrir se carga la última', () => {
    const c = cajon();
    const a = new Almacen(c);
    for (let i = 0; i < 5; i++) a.guardar(partida(i, `2026-01-01T10:00:0${i}Z`));
    expect(new Almacen(c).cargar()!.personaje.x).toBe(4);
  });
  test('si el último guardado quedó a medias, se recupera el anterior', () => {
    const c = cajon();
    const a = new Almacen(c);
    a.guardar(partida(1, '2026-01-01T10:00:01Z'));
    a.guardar(partida(2, '2026-01-01T10:00:02Z'));
    c.m.set('creciente.partida.b', c.m.get('creciente.partida.b')!.slice(0, 50));
    expect(new Almacen(c).cargar()!.personaje.x).toBe(1);
  });
  test('rechaza archivos ajenos, dañados o de una versión futura con un mensaje claro', () => {
    expect(() => deTexto('hola')).toThrow(/dañado/);
    expect(() => deTexto('{"a":1}')).toThrow(/no es una partida/);
    expect(() => deTexto(JSON.stringify({ ...partida(1, ''), version: 99 }))).toThrow(/más nueva/);
    expect(() => deTexto(JSON.stringify({ ...partida(1, ''), semilla: null }))).toThrow(/semilla/);
  });
  test('sin espacio en el dispositivo no revienta', () => {
    const c = cajon();
    c.setItem = () => { throw new Error('lleno'); };
    expect(new Almacen(c).guardar(partida(1, ''))).toBe(false);
  });
  test('la versión 8 pasa a la 10 con aviso, copia y todo el mundo a medias de fiarse', () => {
    const { asuntos: _a, aprender: _b, ...v8 } = { ...partida(7, '2026-01-01T10:00:00Z'), version: 8 };
    const texto = JSON.stringify(v8), c = cajon();
    c.m.set('creciente.partida.a', texto);
    const a = new Almacen(c), p = a.cargar()!;
    expect(p).toMatchObject({ version: 10, vieja: true, asuntos: asuntosNuevos(), aprender: aprendeNuevo() });
    expect(a.venia).toEqual({ version: 8, copiada: true, texto });
    expect(a.anteriores[0]).toMatchObject({ version: 8, texto });
    // Ya guardada con la nueva, no se vuelve a avisar.
    a.guardar(partida(7, '2026-02-01T10:00:00Z'));
    const b = new Almacen(c);
    b.cargar();
    expect(b.venia).toBeNull();
  });
  test('si no cabe la copia, se dice', () => {
    const c = cajon();
    c.m.set('creciente.partida.a', JSON.stringify({ ...partida(7, 'x'), version: 8 }));
    c.setItem = () => { throw new Error('lleno'); };
    const a = new Almacen(c);
    expect(a.cargar()).not.toBeNull();
    expect(a.venia!.copiada).toBe(false);
  });
  test('la confianza, los recuerdos y los encargos se guardan, y lo dañado se limpia', () => {
    const e = { ...estadoInicial(1, 2, 3, 0) };
    const persona = { id: 'orke', e, inv: inventarioVacio(), cuerpo: cuerpoSano(), cansancio: 3, brazos: [], encargo: null, fe: 340, practica: { talar: 5, x: 'no' }, recuerdos: [{ dia: 2, texto: '<b>Hola</b>', gusto: 1 }, { dia: 'x' }], mano: { def: 1 }, mayor: true };
    const p = deTexto(JSON.stringify({ ...partida(7, 'x'), tribu: { campamento: { x: 0, z: 0 }, personas: [persona], pedidos: [{ id: 1, tecnica: 'montar-hacha', quien: 'orke', fallos: 0, material: 'silex' }, { id: 'x' }], vistos: ['piel', 4], hechas: [] }, asuntos: { falta: -5, dia: { voz: 1 }, fiebres: [{ id: 'orke', dia: 2 }, 3], contestadas: 4 } }));
    expect(p.tribu!.personas[0]).toMatchObject({ fe: 100, practica: { talar: 5 }, recuerdos: [{ dia: 2, texto: 'bHola/b', gusto: 1 }], mano: null, mayor: true });
    expect(p.tribu!.pedidos).toEqual([{ id: 1, tecnica: 'montar-hacha', quien: 'orke', fallos: 0, material: 'silex' }]);
    expect(p.tribu!.vistos).toEqual(['piel']);
    expect(p.asuntos).toEqual({ falta: 0, dia: { voz: 1 }, fiebres: [{ id: 'orke', dia: 2 }], contestadas: 4 });
  });
});
