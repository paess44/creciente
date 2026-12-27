import { describe, expect, test } from 'vitest';
import { cuerpoSano } from '../src/sim/cuerpo';
import { inventarioVacio } from '../src/sim/datos/inventario';
import type { Aspecto, Objeto } from '../src/sim/datos/tipos';
import type { Animal } from '../src/sim/fauna';
import { Lugares, type Lugar } from '../src/sim/lugares';
import { CAPAS, type Capa } from '../src/sim/mundo/plantas';
import { Recursos } from '../src/sim/mundo/recursos';
import { crearAzar } from '../src/sim/nucleo/azar';
import { Catalogo } from '../src/sim/objetos/mochila';
import { Reloj } from '../src/sim/tiempo';
import { Asuntos, asuntosNuevos, type Asunto } from '../src/sim/tribu/asuntos';
import { caracterDe, destreza, ganasDeNegarse } from '../src/sim/tribu/caracter';
import { cosaEn, quienVa } from '../src/sim/tribu/cosas';
import type { TribuGuardada } from '../src/sim/tribu/persona';
import { Tribu, type Faenando, type SucesoTribu } from '../src/sim/tribu/tribu';
import { epoca, LIMITE, montar } from './ayuda';

const DT = 1 / 30;
const cat = new Catalogo(epoca);
const hachaDe = (m = 'basalto'): Objeto => ({ def: 'hacha', desgaste: 0, piezas: [{ rol: 'cabeza', material: m, masaKg: 0.9 }, { rol: 'mango', material: 'madera-roble', masaKg: 0.5 }, { rol: 'atadura', material: 'fibra-vegetal', masaKg: 0.1 }] });
const lanza = (): Objeto => ({ ...hachaDe('silex'), def: 'lanza' });

function aldea(semilla = 77, o: { guardada?: TribuGuardada; lugares?: Lugar[]; hora?: number; dias?: number } = {}) {
  const m = montar(semilla);
  const reloj = new Reloj(epoca.info.tiempo, o.dias ?? (o.hora ?? 9) / 24);
  const lugares = new Lugares(o.lugares ?? [], () => reloj.dias);
  const recursos = new Recursos(m.sembrador.elementos, {}, () => reloj.dias);
  const i = epoca.mundo.inicio, animales: Animal[] = [];
  for (const capa of ['alta', 'baja'] as Capa[]) {
    const L = CAPAS[capa].lado, n = Math.ceil(170 / L);
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
      const c = m.sembrador.generar(capa, Math.floor(i.x / L) + a, Math.floor(i.z / L) + b);
      recursos.poner(c);
      if (capa === 'alta') m.solido.poner(c);
    }
  }
  const t = new Tribu({
    epoca, entorno: m.solido, reloj, lugares, recursos, catalogo: cat, limite: LIMITE, animales: () => animales, azar: crearAzar(semilla),
    golpear: (a, d) => { a.vida -= d; if (a.vida <= 0) a.estado = 'muerto'; return a.vida <= 0; }, retirar: (a) => { animales.splice(animales.indexOf(a), 1); }, espantar: (a) => { a.estado = 'huye'; },
  }, { yo: { e: m.nacer(i.x, i.z).e, inv: inventarioVacio(), cuerpo: cuerpoSano() }, guardada: o.guardada, centro: i });
  const sucesos: SucesoTribu[] = [], faenas: Faenando[] = [];
  t.alSuceso = (s) => sucesos.push(s);
  t.alFaenar = (f) => faenas.push(f);
  const pasar = (segundos: number, hasta?: () => boolean) => {
    for (let k = 0; k < segundos / DT; k++) { t.paso(DT); reloj.avanzar(DT); if (k % 15 === 0 && hasta?.()) return true; }
    return false;
  };
  const casa = () => t.almacenes.flatMap((l) => l.guarda!);
  return { m, t, reloj, lugares, recursos, animales, sucesos, faenas, pasar, casa, quien: (id: string) => t.personas.find((p) => p.def.id === id)! };
}
const animal = (id: string, x: number, z: number, y = 0): Animal => ({ id: 7, def: epoca.animales.find((a) => a.id === id)!, x, y, z, vida: 30, estado: 'pasta', escala: 1, rumbo: 0 } as unknown as Animal);

describe('cómo es cada cual', () => {
  test('el carácter y la maña no dependen del aspecto', () => {
    const { t } = aldea();
    const p = t.personas[1], antes = (['recoger', 'talar', 'piedra', 'manos', 'cazar', 'rastrear'] as const).map((m) => destreza(p, m));
    const guardado = { ...p.def.aspecto };
    Object.assign(p.def.aspecto, { piel: '#000000', pelo: '#ffffff', panza: 1, talla: 0.7, peinado: 'corto', barba: true } as Partial<Aspecto>);
    expect((['recoger', 'talar', 'piedra', 'manos', 'cazar', 'rastrear'] as const).map((m) => destreza(p, m))).toEqual(antes);
    expect(caracterDe(p.def, epoca)).toBe(p.caracter);
    Object.assign(p.def.aspecto, guardado);
    // Quien llega sin carácter apuntado recibe siempre el mismo.
    expect(caracterDe({ id: 'n4' }, epoca)).toBe(caracterDe({ id: 'n4' }, epoca));
    expect(new Set([...Array(40)].map((_, i) => caracterDe({ id: `n${i}` }, epoca).id)).size).toBeGreaterThan(3);
  });
  test('cuanto menos se fía, más se niega; y lo peligroso le cuesta a quien es prudente', () => {
    const { quien } = aldea();
    const orke = quien('orke'), dunu = quien('dunu'), ishen = quien('ishen');
    orke.fe = 90; expect(ganasDeNegarse(orke, 0)).toBe(0);
    orke.fe = 10; expect(ganasDeNegarse(orke, 0)).toBeGreaterThan(0.4);
    expect(ganasDeNegarse(dunu, 0.5)).toBeGreaterThan(ganasDeNegarse(ishen, 0.5));
  });
  test('si se niega se puede insistir: va, pero se fía menos', () => {
    const { t, quien, sucesos } = aldea();
    const p = quien('orke'), c = t.campamento, d = { que: 'ir' as const, x: c.x + 12, z: c.z, verbo: 'Ir' };
    p.noQuiere = 5;
    expect(t.encargar(p, d)).toBe(false);
    expect(sucesos.at(-1)).toMatchObject({ que: 'no', insistir: d });
    const fe = p.fe;
    expect(t.encargar(p, d, 0, 1, 'insiste')).toBe(true);
    expect(p.fe).toBeLessThan(fe);
  });
});

describe('tocar la cosa y va quien mejor lo hace', () => {
  test('un árbol ofrece lo que da, dice qué falta, y con hacha cae y la leña llega a casa', () => {
    const a = aldea();
    const c = a.t.campamento;
    const q = a.recursos.masCercano(c.x, c.z, 120, (x) => x.id === 'talar' && x.aguante! >= 8, (x, z) => a.t.seLlega(c, { x, z }))!;
    const cosa = cosaEn(a.t, q.x, q.z, 1);
    expect(cosa.tipo).toBe('planta');
    const sin = cosa.opciones.find((o) => o.que === 'util')!;
    expect(sin.falta).toMatch(/hacha/);
    expect(a.t.encargar(a.quien('dunu'), sin, 0, 1, 'suyo')).toBe(false);
    a.t.dejar([hachaDe()]);
    const con = cosaEn(a.t, q.x, q.z, 1).opciones.find((o) => o.que === 'util')!;
    expect(con.falta).toBeUndefined();
    const van = quienVa(a.t, con);
    expect(van.length).toBeGreaterThan(4);
    expect(van.some((v) => v.p.menor)).toBe(false);
    const p = van[0].p, lena = a.casa().filter((o) => o.def === 'lena').length;
    expect(a.t.encargar(p, con, 0, 1, 'suyo')).toBe(true);
    expect(a.pasar(200, () => a.faenas.some((f) => f.que === 'cae'))).toBe(true);
    expect(a.faenas.filter((f) => f.que === 'golpe').length).toBeGreaterThan(3);
    expect(a.pasar(120, () => !p.mano && !p.brazos.length)).toBe(true);
    expect(a.casa().filter((o) => o.def === 'lena').length).toBeGreaterThan(lena);
    // El hacha vuelve al cesto, y algo gastada.
    expect(a.casa().find((o) => o.def === 'hacha')!.desgaste).toBeGreaterThan(0);
  });
  test('una gacela se caza con lanza, se despieza y la carne llega a casa', () => {
    const a = aldea();
    const c = a.t.campamento;
    let s = { x: c.x + 45, z: c.z };
    for (let g = 0; g < 6.28; g += 0.3) { const q = { x: c.x + Math.sin(g) * 45, z: c.z + Math.cos(g) * 45 }; if (a.t.seLlega(c, q)) { s = q; break; } }
    a.animales.push(animal('gacela', s.x, s.z, a.m.suelo.en(s.x, s.z)));
    const caza = () => cosaEn(a.t, s.x, s.z, 1).opciones.find((o) => o.que === 'cazar')!;
    expect(caza().falta).toMatch(/lanza/);
    a.t.dejar([lanza()]);
    const p = quienVa(a.t, caza())[0].p;
    expect(['ishen', 'amat', 'mirea']).toContain(p.def.id);
    expect(a.t.encargar(p, caza(), 0, 1, 'suyo')).toBe(true);
    // Si se le escapa, se le vuelve a mandar.
    for (let i = 0; i < 6 && !a.casa().some((o) => o.def === 'carne'); i++) {
      a.pasar(150, () => !p.tarea?.pedida);
      if (a.animales[0] && a.animales[0].estado !== 'muerto') { a.animales[0].estado = 'pasta'; a.t.encargar(p, caza(), 0, 1, 'suyo'); }
      a.pasar(20);
    }
    expect(a.t.vistos.has('carne')).toBe(true);
    expect(a.t.vistos.has('piel')).toBe(true);
  });
  test('una fiera o un animal enorme no se manda a una sola persona', () => {
    const a = aldea(), c = a.t.campamento;
    a.animales.push(animal('uro', c.x + 40, c.z));
    expect(cosaEn(a.t, c.x + 40, c.z, 1).opciones[0].falta).toMatch(/cacería/);
  });
  test('el agua, el fuego, el cesto y el suelo también contestan', () => {
    const a = aldea(), c = a.t.campamento, o = a.t.orilla(c.x, c.z)!;
    const f = a.t.hoguera!, l = a.t.almacenes[0];
    expect(cosaEn(a.t, f.x, f.z, 1).tipo).toBe('fuego');
    const cesto = cosaEn(a.t, l.x, l.z, 0.5);
    expect(cesto.tipo).toBe('cesto');
    expect(cesto.opciones[0].verbo).toMatch(/^Traer/);
    // Un poco más adentro que la orilla.
    let agua = null;
    for (let r = 0; r < 12 && !agua; r++) for (let g = 0; g < 6.28; g += 0.4) { const x = o.x + Math.sin(g) * r, z = o.z + Math.cos(g) * r; if (a.t.hondo(x, z) > 0.3) { agua = cosaEn(a.t, x, z, 0.3); break; } }
    expect(agua!.opciones.map((q) => q.verbo)).toContain('Pescar');
    for (const x of [cesto, agua!]) for (const q of x.opciones) if (!q.falta) expect(quienVa(a.t, q).length, q.verbo).toBeGreaterThan(0);
  });
});

describe('pedir una herramienta', () => {
  test('un hacha: se junta lo que falta, se tuerce el cordel y sale con la piedra pedida', () => {
    const a = aldea();
    const m = a.t.pedidos.materiales('hacha');
    expect(m.map((x) => x.id)).not.toContain('caliza');
    const con = m.find((x) => !x.lejos)!;
    expect(con.nota.length).toBeGreaterThan(5);
    expect(a.t.pedidos.pega('hacha', con.id)).toBeNull();
    const p = a.t.pedidos.pedir('hacha', con.id);
    expect(p).toMatchObject({ tecnica: 'montar-hacha', material: con.id });
    const vistas = new Set<string>();
    expect(a.pasar(900, () => { for (const q of a.t.personas) if (q.tarea?.pedido) vistas.add(q.tarea.que); return a.sucesos.some((s) => s.que === 'pedido'); }), JSON.stringify([a.t.pedidos.lista, a.t.hay('rama'), a.t.hay('fibra')])).toBe(true);
    expect([...vistas].sort()).toEqual(['coger', 'oficio']);
    const h = a.casa().find((o) => o.def === 'hacha')!;
    expect(h.piezas[0].material).toBe(con.id);
    expect(a.t.pedidos.lista).toHaveLength(0);
    expect(a.t.hechas.has('montar-hacha')).toBe(true);
  }, 30000);
  test('cuchillo y lanza se hacen con la lasca de la piedra elegida', () => {
    const a = aldea();
    const s = (d: string, m: string, n: number) => Array.from({ length: n }, () => cat.simple(d, m));
    a.t.dejar([...s('piedra', 'silex', 2), ...s('piedra', 'obsidiana', 1), ...s('rama', 'madera-alamo', 2), ...s('rama', 'madera-pistacho', 1), ...s('fibra', 'fibra-vegetal', 8)]);
    expect(a.t.pedidos.pega('cuchillo', 'obsidiana')).toBeNull();
    a.t.pedidos.pedir('cuchillo', 'obsidiana');
    expect(a.pasar(500, () => a.sucesos.some((q) => q.que === 'pedido'))).toBe(true);
    const c = a.casa().find((o) => o.def === 'cuchillo')!;
    expect(c.piezas.map((q) => q.material)).toEqual(['obsidiana', 'madera-pistacho', 'fibra-vegetal']);
  }, 30000);
  test('lo que sale de la caza dice que hay que cazar, y se descubre al tener la piel', () => {
    const a = aldea();
    expect(a.t.pedidos.ignora('capa')).toContain('piel');
    expect(a.t.pedidos.pega('capa')).toMatch(/caza/);
    a.t.dejar(['piel', 'tendon', 'hueso'].flatMap((d) => [cat.simple(d, cat.objetos.get(d)!.piezas[0].materiales[0]), cat.simple(d, cat.objetos.get(d)!.piezas[0].materiales[0])]));
    expect(a.t.pedidos.ignora('capa')).toEqual([]);
    expect(a.sucesos.some((s) => s.que === 'nuevo')).toBe(true);
  });
  test('no más de tres a la vez, y se pueden dejar', () => {
    const a = aldea();
    for (let i = 0; i < 3; i++) expect(typeof a.t.pedidos.pedir('cordel')).toBe('object');
    expect(a.t.pedidos.pedir('cordel')).toMatch(/3/);
    a.t.pedidos.cancelar(a.t.pedidos.lista[0].id);
    expect(a.t.pedidos.lista).toHaveLength(2);
  });
});

describe('lo que preguntan', () => {
  const conAsuntos = (o?: Parameters<typeof aldea>[1]) => {
    const a = aldea(77, o), g = asuntosNuevos(), s = new Asuntos(a.t, g), salen: Asunto[] = [];
    s.alPreguntar = (q) => salen.push(q);
    const pasar = (seg: number) => { for (let k = 0; k < seg / DT; k++) { a.t.paso(DT); s.paso(DT); a.reloj.avanzar(DT); if (s.abierto) return true; } return false; };
    return { ...a, s, g, salen, pasar };
  };
  test('todas tienen textos completos, sin huecos, y cada respuesta hace algo', () => {
    for (const def of epoca.trato.asuntos) for (const i of [null, 0, 1, 2]) {
      if (i !== null && !def.respuestas[i]) continue;
      const a = conAsuntos({ hora: 12 }), [p, q, r] = [a.quien('ishen'), a.quien('orke'), a.quien('sefa')];
      a.t.dejar([hachaDe(), ...Array.from({ length: 9 }, () => cat.simple('rama', 'madera-roble')), ...Array.from({ length: 3 }, () => cat.simple('fibra', 'fibra-vegetal'))]);
      const lobo = animal('lobo', a.t.campamento.x + 20, a.t.campamento.z);
      const antes = JSON.stringify([a.t.guardar(), a.g]);
      (a.s as unknown as { preguntar(id: string, d: object): boolean }).preguntar(def.id, { quien: def.id === 'crecer' ? a.quien('teko') : p, otro: q, uno: r, objeto: 'cesta', fiera: lobo, ...(def.id === 'invento' ? { inventos: [epoca.ingenio.inventos[2], epoca.ingenio.inventos[0]] } : {}) });
      const s = a.s.abierto!;
      const texto = a.s.responder(i === null ? null : def.respuestas[i].id);
      for (const x of [s.dice, texto, ...s.respuestas.flatMap((z) => [z.nombre, z.detalle]), ...p.recuerdos.map((z) => z.texto)]) expect(x, def.id).not.toMatch(/[{}]|undefined| {2}|^$/);
      expect(s.respuestas.length).toBeGreaterThanOrEqual(2);
      expect(a.s.abierto).toBeNull();
      expect(JSON.stringify([a.t.guardar(), a.g]), `${def.id} ${i}`).not.toBe(antes);
      if (i !== null) expect(a.t.personas.some((z) => z.recuerdos.length), def.id).toBe(true);
      a.t.paso(DT);
    }
  }, 60000);
  test('la primera pregunta es quién eres, y luego una cada varios minutos', () => {
    const a = conAsuntos();
    expect(a.pasar(200)).toBe(true);
    expect(a.salen[0].def.id).toBe('voz');
    a.s.responder('ayuda');
    let n = 0;
    for (let i = 0; i < 12; i++) if (a.pasar(100)) { n++; a.s.responder(a.s.abierto!.respuestas[0].id); }
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(6);
  }, 60000);
  test('una herida se pregunta enseguida; sin curar da fiebre, y curada no', () => {
    const a = conAsuntos();
    a.g.dia.voz = 0;
    const p = a.quien('hano');
    p.cuerpo.salud = 40;
    a.s.herido(p);
    expect(a.pasar(80)).toBe(true);
    expect(a.salen[0]).toMatchObject({ def: { id: 'herida' }, otro: p });
    const salud = p.cuerpo.salud;
    a.t.dejar([cat.simple('fibra', 'fibra-vegetal'), cat.simple('fibra', 'fibra-vegetal')]);
    a.s.responder(a.salen[0].respuestas.some((r) => r.id === 'lavar') ? 'lavar' : 'quemar');
    expect(p.cuerpo.salud).toBeGreaterThan(salud);
    expect(a.g.fiebres).toHaveLength(0);
    expect(p.recuerdos.at(-1)!.texto).toMatch(/herida de Hano/);
  });
  test('quien se pierde vuelve si se le busca', () => {
    const a = conAsuntos({ hora: 10 });
    a.g.dia.voz = 0;
    const p = a.quien('liru');
    expect((a.s as unknown as { alejar(q: unknown): boolean }).alejar(p)).toBe(true);
    expect(a.pasar(140)).toBe(true);
    expect(a.salen[0].def.id).toBe('perdido');
    a.s.responder('buscar');
    for (let i = 0; i < 6; i++) { a.pasar(25); if (a.s.abierto) a.s.responder(null); }
    expect(Math.hypot(p.e.x - a.t.campamento.x, p.e.z - a.t.campamento.z)).toBeLessThan(45);
    expect(a.sucesos.some((s) => /encontrado a Liru/.test(s.texto))).toBe(true);
  });
  test('todo eso se guarda y vuelve igual', () => {
    const a = conAsuntos();
    const p = a.quien('orke');
    p.fe = 81; p.acordarse(2, 'Algo.', 1); p.practica.piedra = 4; p.mano = hachaDe();
    a.t.pedidos.pedir('cordel');
    const g = JSON.parse(JSON.stringify(a.t.guardar())) as TribuGuardada;
    const b = aldea(77, { guardada: g, lugares: JSON.parse(JSON.stringify(a.lugares.lista)), dias: a.reloj.dias });
    expect(b.t.guardar()).toEqual(g);
  });
});
