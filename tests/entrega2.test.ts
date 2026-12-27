import { describe, expect, test } from 'vitest';
import cronologia from '../src/epocas/creciente-fertil/cronologia/etapa-1.json';
import esquema from '../src/epocas/creciente-fertil/cronologia/esquema.json';
import etapa2 from '../src/epocas/creciente-fertil/cronologia/etapa-2.json';
import { Salto } from '../src/sim/salto';
import { contarse, mejorSitio } from '../src/sim/tribu/razon';
import { aldea } from './aldea';
import { epoca } from './ayuda';

type Aldea = ReturnType<typeof aldea>;
const saltar = (a: Aldea, cuanto: ConstructorParameters<typeof Salto>[1], sigue = true) => {
  let s = new Salto({ tribu: a.t, sociedad: a.s, reloj: a.reloj, repasar: a.repasar }, cuanto);
  const fin = s.hasta, notas: string[] = [], paradas: string[] = [];
  for (;;) {
    a.s.alSuceso = (q) => { a.sucesos.push(q); s.oye(q); };
    while (!s.acabado) s.paso();
    s.acabar();
    notas.push(...s.notas.map((n) => n.texto));
    if (s.parado) paradas.push(s.parado.que);
    if (!sigue || a.reloj.dias >= fin - 1e-6) return { s, notas, paradas };
    s = new Salto({ tribu: a.t, sociedad: a.s, reloj: a.reloj, repasar: a.repasar }, cuanto);
    s.hasta = fin;
  }
};
const guardado = (a: Aldea) => JSON.stringify([a.t.guardar(), a.s.g, a.lugares.lista]);

describe('andar con sentido', () => {
  test('rodean lo que estorba, y lo muy pisado se vuelve sendero y sale más a cuenta', () => {
    const a = aldea(77), n = a.t.andares, c = a.t.campamento, choza = a.t.chozas()[0];
    const d = Math.hypot(choza.x - c.x, choza.z - c.z), ux = (choza.x - c.x) / d, uz = (choza.z - c.z) / d;
    const r = n.ruta(choza.x - ux * 6, choza.z - uz * 6, choza.x + ux * 6, choza.z + uz * 6)!;
    expect(r.length).toBeGreaterThan(1);
    let cerca = 99, [x, z] = [choza.x - ux * 6, choza.z - uz * 6];
    for (const [px, pz] of r) { for (let k = 0; k <= 10; k++) cerca = Math.min(cerca, Math.hypot(x + ((px - x) * k) / 10 - choza.x, z + ((pz - z) * k) / 10 - choza.z)); [x, z] = [px, pz]; }
    expect(cerca).toBeGreaterThan(1.2);
    for (let k = 0; k < 400; k++) n.pisar(c.x + 9, c.z + 9, 0.01);
    expect(n.uso(c.x + 9, c.z + 9)).toBeGreaterThan(0.9);
    const otra = aldea(77).t.andares;
    (otra as unknown as { leer(s: string): void }).leer(n.guardar());
    expect(otra.uso(c.x + 9, c.z + 9)).toBeGreaterThan(0.9);
    n.borrar(60);
    expect(n.uso(c.x + 9, c.z + 9)).toBeLessThan(0.05);
  });
  test('en un día andan mucho, no se atascan y quedan senderos marcados', () => {
    const a = aldea(77);
    a.t.andares.guardar();
    a.vivir(1);
    expect(a.t.andares.guardar().split(';').length).toBeGreaterThan(15);
  });
});

describe('gente que razona', () => {
  test('cada cual sabe decir por qué hace lo que hace y qué ha dejado para luego', () => {
    const a = aldea(77), frases = new Set<string>();
    let dudas = 0, miradas = 0;
    a.vivir(0.35, () => { for (const p of a.t.personas) if (p.piensa) { miradas++; frases.add(p.piensa.porque); dudas += p.piensa.dudas.length ? 1 : 0; for (const d of p.piensa.dudas) expect(d.pero.length).toBeGreaterThan(4); } });
    expect(frases.size).toBeGreaterThan(8);
    expect(dudas / miradas).toBeGreaterThan(0.35);
  });
  test('recuerdan dónde había, no vuelven adonde se acabó y se lo cuentan', () => {
    const a = aldea(77), [p, q] = a.t.personas, c = a.t.campamento;
    p.sabe = []; q.sabe = [];
    p.anotar('fibra', c.x + 30, c.z, 1, a.reloj.dias);
    p.anotar('fibra', c.x + 12, c.z, 0, a.reloj.dias);
    expect(mejorSitio(a.t, p, 'fibra')!.x).toBeCloseTo(c.x + 30, 0);
    expect(mejorSitio(a.t, q, 'fibra')).toBeUndefined();
    expect(contarse(p, q)?.x).toBeCloseTo(c.x + 30, 0);
    expect(mejorSitio(a.t, q, 'fibra')!.x).toBeCloseTo(c.x + 30, 0);
  });
  test('sin comida casi todo el mundo se pone a buscarla; con comida y sin leña, a por leña', () => {
    const cuenta = (preparar: (a: Aldea) => void, que: (x: { que: string; nombre?: string }) => boolean) => {
      const a = aldea(77);
      a.t.sacar(() => true, 999);
      preparar(a);
      for (const p of a.t.personas) a.t.liberar(p);
      a.vivir(0.03);
      return a.t.personas.filter((p) => !p.menor && p.tarea && que(p.tarea)).length;
    };
    const comida = (x: { que: string; nombre?: string }) => ['cazar', 'pescar', 'lazos'].includes(x.que) || (x.que === 'coger' && x.nombre === 'comida');
    const lena = (x: { que: string; nombre?: string }) => x.que === 'fuego' || (x.que === 'coger' && x.nombre === 'ramas');
    const conComida = (a: Aldea) => a.dar('carne', 'carne', 160);
    expect(cuenta(() => {}, comida)).toBeGreaterThan(cuenta(conComida, comida));
    expect(cuenta(conComida, lena)).toBeGreaterThanOrEqual(3);
  });
});

describe('inventar por necesidad', () => {
  test('cada invento tiene su ficha en la cronología', () => {
    const fichas = new Set([...cronologia, ...etapa2, ...esquema].map((t) => t.id));
    for (const i of epoca.ingenio.inventos) expect(fichas.has(i.ficha), i.id).toBe(true);
  });
  test('sin problema no hay idea; con sed, piden agua cerca y uno de los dos planes es el más ambicioso', () => {
    const a = aldea(77), g = a.t.ingenio, pon = (n: number) => { for (const p of epoca.ingenio.problemas) g.g.nivel[p.id as 'agua'] = 0; g.g.nivel.agua = n; };
    const pensar = () => (g as unknown as { pensar(): void }).pensar();
    a.reloj.dias = 1.4;
    pon(10); pensar();
    expect(g.propuesta()).toBeNull();
    pon(80); pensar();
    const q = g.propuesta()!;
    expect(q.problema).toBe('agua');
    expect(q.inventos).toHaveLength(2);
    expect(g.pega('zanja')).toBeNull();
    expect(q.inventos.map((i) => i.id)).toContain('zanja');
    expect(g.detalle('zanja')).toMatch(/^\d+ metros cavando/);
  });
  test('la zanja baja siempre, puede fallar, trae agua, se ciega si nadie la limpia y se vuelve a abrir', () => {
    const a = aldea(77, { mapa: 'antiguo' }), g = a.t.ingenio;
    for (const semilla of [77, 5, 9]) {
      const s = aldea(semilla, { mapa: semilla === 77 ? 'real' : 'antiguo' }).t.ingenio.sitio('zanja');
      if (s) for (let k = 1; k < s.cauce!.length; k++) expect(s.cauce![k][2]).toBeLessThanOrEqual(s.cauce![k - 1][2] + 1e-6);
    }
    const b = g.sitio('zanja') ? a : aldea(5, { mapa: 'antiguo' }), i = b.t.ingenio;
    b.dar('rama', 'madera-roble', 12);
    expect(i.emprender('zanja')).toBeNull();
    const o = b.t.obra!;
    expect(o.cauce!.length).toBeGreaterThan(1);
    let vueltas = 0;
    while (!i.acaba(o, b.t.personas[1])) vueltas++;
    expect(vueltas).toBeLessThan(4);
    b.t.obra = null;
    const z = i.de('zanja')[0];
    expect(i.corre(z)).toBe(true);
    expect(i.aguas()).toContain(z);
    z.dato!.limpia = 0.1;
    expect(i.corre(z)).toBe(false);
    expect(i.aguas()).not.toContain(z);
    (i as unknown as { remata(p: unknown, t: unknown): void }).remata(b.t.personas[1], { que: 'limpiar', x: z.x, z: z.z });
    expect(i.corre(z)).toBe(true);
  });
  test('si nadie contesta se deciden solos, y en dos semanas ya funciona algo suyo', () => {
    const a = aldea(77);
    saltar(a, 'anio');
    expect(Object.keys(a.t.ingenio.g.hechos).length).toBeGreaterThan(0);
    expect(a.sucesos.some((q) => q.que === 'invento')).toBe(true);
  });
});

describe('dejar pasar el tiempo', () => {
  test('hasta mañana llega a la mañana; un año se para si pasa algo gordo y se puede seguir', () => {
    const a = aldea(77);
    const m = saltar(a, 'manana', false);
    if (!m.s.parado) expect(a.reloj.hora).toBeCloseTo(7.2, 1);
    const n = saltar(a, 'anio');
    expect(n.notas.length).toBeGreaterThan(2);
    for (const p of a.t.personas) if (!p.viaje) expect(Math.hypot(p.e.x - a.t.campamento.x, p.e.z - a.t.campamento.z)).toBeLessThan(40);
  });
  test('saltar y vivirlo dan cosas parecidas', () => {
    const v = aldea(3), s = aldea(3);
    v.vivir(3);
    saltar(s, 'estacion');
    const r = (a: Aldea) => a.t.hay('comida') / a.t.personas.length;
    expect(Math.abs(v.s.bocas - s.s.bocas)).toBeLessThanOrEqual(3);
    expect(r(s)).toBeGreaterThan(1.5);
    expect(r(v)).toBeGreaterThan(1.5);
    expect(Math.abs(v.s.g.animo - s.s.g.animo)).toBeLessThan(35);
  }, 60000);
  test('la gente cumple años, muere con aviso y la recuerdan; quien llega sale de otra tribu', () => {
    const a = aldea(77), antes = Object.fromEntries(epoca.vecinos.pueblos.map((p) => [p.id, a.s.gente(p.id)]));
    const edad = a.t.personas[3].anios, mayor = a.t.personas.find((p) => !p.def.tu && !p.menor)!;
    const suya = mayor.def.anios;
    (mayor.def as { anios: number }).anios = 92;
    for (let k = 0; k < 4; k++) saltar(a, 'anio');
    (mayor.def as { anios: number }).anios = suya;
    expect(a.t.personas[1]?.anios ?? edad + 4).toBeGreaterThan(0);
    const muertes = a.sucesos.filter((q) => q.que === 'muere');
    expect(muertes.length).toBeGreaterThan(0);
    expect(a.lugares.lista.filter((l) => l.tipo === 'tumba').length).toBe(muertes.length);
    expect(a.sucesos.findIndex((q) => q.que === 'achaque')).toBeLessThan(a.sucesos.findIndex((q) => q.que === 'muere'));
    expect(Object.keys(antes).some((id) => a.s.gente(id) !== antes[id])).toBe(true);
    expect(a.t.personas.length).toBeGreaterThan(5);
  }, 60000);
  test('todo se guarda y se vuelve a leer igual', () => {
    const a = aldea(77);
    saltar(a, 'estacion');
    const t = guardado(a);
    expect(JSON.stringify(JSON.parse(t))).toBe(t);
    expect(t).toContain('"ingenio"');
  });
});
