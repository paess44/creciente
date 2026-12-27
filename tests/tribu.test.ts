import { describe, expect, test } from 'vitest';
import { cuerpoSano } from '../src/sim/cuerpo';
import { inventarioVacio } from '../src/sim/datos/inventario';
import type { Animal } from '../src/sim/fauna';
import { LUGARES, Lugares, type Lugar } from '../src/sim/lugares';
import { CAPAS, type Capa } from '../src/sim/mundo/plantas';
import { Recursos } from '../src/sim/mundo/recursos';
import { crearAzar } from '../src/sim/nucleo/azar';
import { Catalogo } from '../src/sim/objetos/mochila';
import { Reloj } from '../src/sim/tiempo';
import { haciendo, type Persona, type TribuGuardada } from '../src/sim/tribu/persona';
import { Tribu, type SucesoTribu } from '../src/sim/tribu/tribu';
import { epoca, LIMITE, montar } from './ayuda';

const DT = 1 / 30;

function aldea(semilla: number, o: { lugares?: Lugar[]; guardada?: TribuGuardada; hora?: number; dias?: number } = {}) {
  const m = montar(semilla);
  const reloj = new Reloj(epoca.info.tiempo, o.dias ?? (o.hora ?? 8) / 24);
  const lugares = new Lugares(o.lugares ?? [], () => reloj.dias);
  const recursos = new Recursos(m.sembrador.elementos, {}, () => reloj.dias);
  const i = epoca.mundo.inicio;
  const animales: Animal[] = [];
  /** Todo lo que está a 170 m del comienzo, como lo tendría cargado el juego. */
  for (const capa of ['alta', 'baja'] as Capa[]) {
    const L = CAPAS[capa].lado, n = Math.ceil(170 / L);
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
      const c = m.sembrador.generar(capa, Math.floor(i.x / L) + a, Math.floor(i.z / L) + b);
      recursos.poner(c);
      if (capa === 'alta') m.solido.poner(c);
    }
  }
  const yo = { e: m.nacer(i.x, i.z).e, inv: inventarioVacio(), cuerpo: cuerpoSano() };
  const t = new Tribu({ epoca, entorno: m.solido, reloj, lugares, recursos, catalogo: new Catalogo(epoca), limite: LIMITE, animales: () => animales, azar: crearAzar(semilla) },
    { yo, guardada: o.guardada, centro: i });
  const sucesos: SucesoTribu[] = [];
  t.alSuceso = (s) => sucesos.push(s);
  const pasar = (segundos: number, cada?: (t: number) => void) => {
    for (let k = 0; k < segundos / DT; k++) {
      t.paso(DT);
      reloj.avanzar(DT);
      if (k % 30 === 0) cada?.(k * DT);
    }
  };
  return { m, t, reloj, lugares, recursos, animales, sucesos, pasar, quien: (id: string) => t.personas.find((p) => p.def.id === id)! };
}
const lejos = (p: Persona, x: number, z: number) => Math.hypot(p.e.x - x, p.e.z - z);

describe('la tribu', () => {
  test('son doce, con nombre propio, en un sitio llano, seco y con lo básico', () => {
    for (const s of [77, 5, 901]) {
      const { t, lugares, m } = aldea(s);
      expect(t.personas).toHaveLength(12);
      expect(new Set(t.personas.map((p) => p.def.nombre)).size).toBe(12);
      const tipos = lugares.lista.map((l) => l.tipo).sort().join();
      expect(tipos).toBe('cesto,cesto,choza,choza,choza,hoguera');
      for (const l of lugares.lista) expect(m.gen.agua(l.x, l.z, { nivel: 0, corrienteX: 0, corrienteZ: 0 }).nivel).toBeLessThan(l.y);
    }
  });

  test('en un día entero nadie se atasca, el fuego sigue vivo y se llena el cesto', () => {
    for (const s of [77, 5]) {
      const a = aldea(s);
      const hechas = new Map<string, Set<string>>();
      const quieta = new Map<string, { x: number; z: number; t: number; peor: number }>();
      let apagado = 0, durmiendo = 0;
      a.pasar(1200, (seg) => {
        if (!a.lugares.arde(a.t.hoguera!)) apagado++;
        for (const p of a.t.personas) {
          if (p.tarea) hechas.set(p.def.id, (hechas.get(p.def.id) ?? new Set()).add(p.tarea.que));
          expect(haciendo(p).length).toBeGreaterThan(3);
          // Nadie lleva un rato intentando andar sin moverse del sitio.
          const q = quieta.get(p.def.id) ?? { x: p.e.x, z: p.e.z, t: seg, peor: 0 };
          if (!p.tarea || p.tarea.fase === 'hace' || Math.hypot(p.e.x - q.x, p.e.z - q.z) > 1.2) Object.assign(q, { x: p.e.x, z: p.e.z, t: seg });
          q.peor = Math.max(q.peor, seg - q.t);
          quieta.set(p.def.id, q);
        }
        if (a.reloj.hora > 23 && a.reloj.hora < 23.2) durmiendo = a.t.personas.filter((p) => p.dormida).length;
      });
      for (const p of a.t.personas) {
        expect(hechas.get(p.def.id)!.size, `${s} ${p.def.nombre}: ${[...hechas.get(p.def.id)!]}`).toBeGreaterThanOrEqual(4);
        expect(quieta.get(p.def.id)!.peor, `${s} ${p.def.nombre} atascada`).toBeLessThan(40);
      }
      expect(durmiendo).toBe(12);
      expect(apagado, `apagado ${apagado} s`).toBeLessThan(60);
      expect(a.t.hay('rama') + a.t.hay('fibra') + a.t.hay('comida') + a.t.hay('piedra')).toBeGreaterThan(12);
    }
  }, 60000);

  test('si el fuego se muere de noche, alguien se levanta a echar leña', () => {
    const a = aldea(77, { hora: 21.5 });
    a.t.almacenes[0].guarda!.push(...Array.from({ length: 12 }, () => new Catalogo(epoca).simple('rama', epoca.materiales.find((q) => q.id === 'roble')?.id ?? epoca.materiales[0].id)));
    a.pasar(60);
    a.t.hoguera!.hasta = a.reloj.dias + 0.03;
    a.pasar(60);
    expect(a.t.hoguera!.hasta - a.reloj.dias).toBeGreaterThan(0.1);
  });

  test('un encargo se cumple, se cuenta y después sigue con su vida', () => {
    const a = aldea(77);
    const p = a.quien('dunu');
    const c = a.t.campamento;
    const d = a.t.interpretar(c.x + 18, c.z + 12, 0.2);
    const meta = { ...d, que: 'ir' as const, x: c.x + 18, z: c.z + 12, falta: undefined };
    expect(a.t.encargar(p, meta)).toBe(true);
    expect(p.tarea).toMatchObject({ pedida: true, porque: 'Se lo has pedido' });
    let llego = false;
    a.pasar(60, () => { llego ||= lejos(p, meta.x, meta.z) < 1.5; });
    expect(llego).toBe(true);
    expect(a.sucesos.some((s) => s.que === 'hecho' && s.persona === p)).toBe(true);
    expect(p.tarea?.pedida ?? false).toBe(false);
  });

  test('al mandarle a por algo lo recoge y lo lleva al cesto', () => {
    const a = aldea(77);
    const p = a.quien('amat');
    const c = a.t.campamento;
    const r = a.recursos.masCercano(c.x, c.z, 60, (q) => !q.uso && q.da[0].objeto === 'rama', (x, z) => Math.hypot(x - c.x, z - c.z) > 14)!;
    const d = a.t.interpretar(r.x, r.z, 1.2);
    expect(d.que).toBe('coger');
    const antes = a.lugares.lista.flatMap((l) => l.guarda ?? []).length;
    a.t.encargar(p, d);
    a.pasar(150);
    expect(a.sucesos.some((s) => s.que === 'hecho' && s.persona === p)).toBe(true);
    expect(a.lugares.lista.flatMap((l) => l.guarda ?? []).length).toBeGreaterThan(antes);
  });

  test('puede decir que no, y dice por qué', () => {
    const a = aldea(77);
    const p = a.quien('pajo'), nina = a.quien('liru');
    const c = a.t.campamento;
    const aqui = { que: 'ir' as const, x: c.x + 10, z: c.z, verbo: 'Ir aquí' };
    p.cansancio = 95;
    expect(a.t.encargar(p, aqui)).toBe(false);
    expect(p.dice).toMatch(/descansar/);
    p.cansancio = 10;
    p.cuerpo.salud = 20;
    expect(a.t.pega(p, aqui)).toMatch(/heridas/);
    p.cuerpo.salud = 100;
    expect(a.t.pega(p, aqui)).toBeNull();
    expect(a.t.pega(nina, { ...aqui, x: c.x + 200 })).toMatch(/lejos/);
    a.reloj.fraccion = 0.95;
    expect(a.t.pega(p, { ...aqui, x: c.x + 200 })).toMatch(/noche/);
    a.reloj.fraccion = 0.5;
    a.animales.push({ def: epoca.animales.find((q) => q.caracter === 'caza')!, x: c.x + 60, z: c.z, estado: 'pasta' } as Animal);
    expect(a.t.pega(p, { ...aqui, x: c.x + 64 })).toMatch(/peligro/);
    expect(a.sucesos.map((s) => s.que)).toEqual(['no']);
  });

  test('un grupo no se amontona en el mismo punto', () => {
    const a = aldea(77);
    const c = a.t.campamento;
    const cinco = a.t.personas.filter((p) => !p.menor).slice(0, 5);
    cinco.forEach((p, i) => a.t.encargar(p, { que: 'ir', x: c.x - 16, z: c.z + 9, verbo: 'Ir aquí' }, i, 5));
    a.pasar(22);
    for (const p of cinco) {
      expect(lejos(p, c.x - 16, c.z + 9)).toBeLessThan(4.5);
      for (const q of cinco) if (q !== p) expect(lejos(p, q.e.x, q.e.z)).toBeGreaterThan(0.35);
    }
  });

  test('ante una fiera que acecha corre al fuego', () => {
    const a = aldea(77);
    const p = a.quien('hano');
    const c = a.t.campamento;
    Object.assign(p.e, { x: c.x + 45, z: c.z, y: a.m.suelo.en(c.x + 45, c.z), modo: 'suelo' });
    a.animales.push({ def: epoca.animales.find((q) => q.caracter === 'caza')!, x: c.x + 55, z: c.z, estado: 'acecha' } as Animal);
    let cerca = Infinity;
    a.pasar(25, () => { cerca = Math.min(cerca, lejos(p, a.t.hoguera!.x, a.t.hoguera!.z)); });
    expect(cerca).toBeLessThan(5);
  });

  test('a quien se maneja no se le cambia la tarea, y al soltarlo vuelve a lo suyo', () => {
    const a = aldea(77);
    const p = a.quien('nela');
    p.brazos.push(...a.t.entrar(p));
    const antes = { ...p.e };
    a.pasar(10);
    expect(p.tarea).toBeNull();
    expect(p.e).toEqual(antes);
    expect(a.t.salir()).toBe(p);
    a.pasar(3);
    expect(p.tarea).not.toBeNull();
  });

  test('se guarda y se recupera, con el encargo pendiente', () => {
    const a = aldea(77);
    a.pasar(20);
    const p = a.quien('pajo');
    const c = a.t.campamento;
    a.t.encargar(p, { que: 'ir', x: c.x + 60, z: c.z + 5, verbo: 'Ir aquí' });
    const g = JSON.parse(JSON.stringify(a.t.guardar())) as TribuGuardada;
    const b = aldea(77, { guardada: g, lugares: JSON.parse(JSON.stringify(a.lugares.lista)), dias: a.reloj.dias });
    expect(b.t.guardar().campamento).toEqual(g.campamento);
    expect(b.quien('pajo').tarea).toMatchObject({ que: 'ir', pedida: true });
    expect(b.quien('sefa').e.x).toBeCloseTo(a.quien('sefa').e.x, 3);
    expect(b.lugares.lista).toHaveLength(a.lugares.lista.length);
  });

  test('instalarse nunca tira lo que ya había construido quien juega', () => {
    const suyos: Lugar[] = [...Array(LUGARES.choza.max)].map((_, i) => ({ tipo: 'choza', x: 500 + i * 6, y: 10, z: 500, giro: 0, hasta: 50 }));
    for (let i = 0; i < LUGARES.cesto.max; i++) suyos.push({ tipo: 'cesto', x: 500 + i * 2, y: 10, z: 510, giro: 0, hasta: 9999, guarda: [] });
    const a = aldea(77, { lugares: [...suyos] });
    for (const l of suyos) expect(a.lugares.lista).toContain(l);
    expect(a.t.hoguera).toBeDefined();
    // Sin cestos propios también se vive.
    a.pasar(60);
  });
});
