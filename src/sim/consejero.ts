import type { Epoca, GuiaDef, ObjetivoDef, PasoDef, TareaDef, TecnicaDef } from './datos/tipos';
import type { Suceso } from './faena';
import { BRASAS, LUGARES } from './lugares';
import type { Exploracion } from './mapa';
import type { Agua } from './mundo/generador';
import type { Recursos } from './mundo/recursos';
import type { Mochila } from './objetos/mochila';
import type { Taller } from './objetos/taller';
import type { Personaje } from './personaje/personaje';
import type { Reloj } from './tiempo';
import type { Vida } from './vida';

export interface GuiaGuardada {
  /** Si se quieren ver avisos y pasos. */
  activa: boolean;
  /** Si aún se está enseñando el principio. */
  primerDia: boolean;
  /** Avance de cada tarea del primer día. */
  cuenta: Record<string, number>;
  /** Pasos y objetivos ya celebrados. */
  hechos: string[];
  /** Lo que el jugador ha pedido hacer antes que lo que toca. */
  elegidos: string[];
  /** Hoguera lejana que se ve tras la primera noche. */
  humo: { x: number; z: number; visto: boolean } | null;
}
export const guiaNueva = (): GuiaGuardada => ({ activa: true, primerDia: true, cuenta: {}, hechos: [], elegidos: [], humo: null });
/** Para quien ya jugaba: avisos y objetivos, sin volver a enseñar lo básico. */
export const guiaVeterana = (): GuiaGuardada => ({ ...guiaNueva(), primerDia: false });

export interface Punto { x: number; z: number }
export interface Consejo {
  id: string;
  icono: string;
  /** `{d}` es el sitio de la distancia: «a 80 m». */
  texto: string;
  urgente: boolean;
  /** Hacia dónde ir. Solo sitios que ya se han visto. */
  destino?: Punto;
  /** Qué parte de la pantalla hay que tocar. */
  senala?: 'andar' | 'mirar' | 'accion' | 'mochila';
  /** Lo que hay que fabricar, para enseñar lo que falta. */
  tecnica?: string;
  objetivo?: string;
}

export interface Entorno {
  personaje: Personaje; vida: Vida; mochila: Mochila; taller: Taller; reloj: Reloj; recursos: Recursos; mapa: Exploracion;
  gen: { altura(x: number, z: number): number; agua(x: number, z: number, s: Agua): Agua };
  limite: number;
}

export const MAX_ELEGIDOS = 1;
/** Hora del primer amanecer, en días. Hasta entonces nada mata. */
export const PRIMER_ALBA = 1.27;
const CADA = 0.4;
/** Al bajar de aquí se avisa; se deja de avisar al subir de lo segundo. */
const UMBRAL = { calor: [35, 55], agua: [40, 60], comida: [40, 55], salud: [30, 45] } as const;
type Vital = keyof typeof UMBRAL;

/** Dice qué es lo que más falta hace ahora, con una sola voz, y lleva la cuenta de pasos y objetivos. */
export class Consejero {
  consejo: Consejo | null = null;
  private espera = 0;
  private alerta: Partial<Record<Vital, boolean>> = {};
  private previa: Punto | null = null;
  private halladas = new Map<string, { en: Punto | undefined; t: number }>();
  private t = 0;
  private ag: Agua = { nivel: 0, corrienteX: 0, corrienteZ: 0 };

  constructor(readonly def: GuiaDef, private epoca: Epoca, readonly g: GuiaGuardada, private w: Entorno, private emitir: (s: Suceso) => void) {
    // Lo que ya estaba conseguido no se celebra otra vez.
    for (const o of [...def.objetivos, def.principal]) if (this.cumplido(o) && !g.hechos.includes(o.id)) g.hechos.push(o.id);
    w.vida.callado = g.activa;
  }

  // ── Lo que hace el jugador ──
  anotar(s: Suceso): void {
    if (s.tipo === 'gana') for (const o of s.objetos) this.sumar('coger', 1, (t) => t.objeto === o.def);
    else if (s.tipo === 'bebe') this.sumar('beber');
    else if (s.tipo === 'come') this.sumar('comer');
  }
  hizo(tecnica: string): void {
    this.sumar('tecnica', 1, (t) => t.tecnica === tecnica);
  }
  durmio(): void {
    this.sumar('dormir');
  }
  private sumar(tipo: TareaDef['tipo'], n = 1, si: (t: TareaDef) => boolean = () => true): void {
    if (!this.g.primerDia) return;
    for (const p of this.def.pasos) p.tareas.forEach((t, i) => {
      if (t.tipo !== tipo || !si(t)) return;
      const k = `${p.id}.${i}`;
      this.g.cuenta[k] = Math.min(t.n, (this.g.cuenta[k] ?? 0) + n);
    });
  }

  // ── Avance ──
  /** Cuánto se lleva de una tarea. En las del primer día, `k` es su clave. */
  lleva(t: TareaDef, k?: string): number {
    const { taller, reloj, mochila } = this.w;
    if (t.tipo === 'humo') return this.g.humo?.visto ? 1 : 0;
    if (t.tipo === 'sabe') return taller.saber.hechas.includes(t.tecnica!) ? 1 : 0;
    if (t.tipo === 'vistos') { const c = t.clave!.split('|'); return Math.min(t.n, taller.saber.vistos.filter((v) => c.some((q) => v.startsWith(q))).length); }
    if (t.tipo === 'dias') return Math.min(t.n, Math.floor(reloj.dias));
    if (t.tipo === 'comida') return Math.min(t.n, [...mochila.inv.carga, ...this.w.vida.lugares.lista.flatMap((l) => l.guarda ?? [])].filter((o) => this.buena(o.def)).length);
    if (t.tipo === 'gente') return 1;
    const n = Math.floor(this.g.cuenta[k!] ?? 0);
    // Lo que ya se lleva encima también vale.
    return t.tipo === 'coger' ? Math.min(t.n, Math.max(n, mochila.inv.carga.filter((o) => o.def === t.objeto).length)) : n;
  }
  tareasDe(p: PasoDef): { t: TareaDef; lleva: number; hecha: boolean }[] {
    return p.tareas.map((t, i) => { const lleva = this.lleva(t, `${p.id}.${i}`); return { t, lleva, hecha: lleva >= t.n }; });
  }
  pasoHecho(p: PasoDef): boolean {
    return this.tareasDe(p).every((x) => x.hecha);
  }
  private cumplido(o: ObjetivoDef | GuiaDef['principal']): boolean {
    return 'tarea' in o ? this.lleva(o.tarea) >= o.tarea.n : o.tareas.every((t) => this.lleva(t) >= t.n);
  }
  objetivoHecho(id: string): boolean {
    return this.g.hechos.includes(id);
  }

  elegir(id: string): boolean {
    const e = this.g.elegidos;
    const i = e.indexOf(id);
    if (i >= 0) e.splice(i, 1);
    else if (!this.objetivoHecho(id)) e.splice(0, e.length, id);
    else return false;
    this.espera = 0;
    return true;
  }
  activar(si: boolean): void {
    this.g.activa = this.w.vida.callado = si;
    this.consejo = null;
    this.espera = 0;
  }
  saltar(): void {
    this.g.primerDia = false;
    this.espera = 0;
  }
  repetir(): void {
    Object.assign(this.g, { primerDia: true, cuenta: {}, hechos: this.g.hechos.filter((h) => !this.def.pasos.some((p) => p.id === h)) });
    this.previa = null;
    this.activar(true);
  }

  /** Lo que falta para una técnica, pieza a pieza. */
  piezas(t: TecnicaDef): { objeto: string; hay: number; hacen: number; con?: TecnicaDef }[] {
    const hacen = new Map<string, number>();
    for (const p of t.piezas) hacen.set(p.objeto, (hacen.get(p.objeto) ?? 0) + p.cuantos);
    return [...hacen].map(([objeto, n]) => ({
      objeto, hacen: n, hay: this.w.mochila.disponible.filter((o) => o.def === objeto).length, con: this.epoca.tecnicas.find((q) => q.resultado.objeto === objeto),
    }));
  }
  tecnica(id: string): TecnicaDef {
    return this.epoca.tecnicas.find((t) => t.id === id)!;
  }

  // ── Paso a paso ──
  /** `giro`: radianes que el jugador ha girado la vista con el dedo desde la última vez. */
  paso(dt: number, giro: number): void {
    const e = this.w.personaje.e;
    this.t += dt;
    if (this.previa) {
      const d = Math.hypot(e.x - this.previa.x, e.z - this.previa.z);
      if (d < 5) this.sumar('andar', d);
      if (giro) this.sumar('girar', giro * 57.3);
    }
    this.previa = { x: e.x, z: e.z };
    this.espera -= dt;
    if (this.espera > 0) return;
    this.espera = CADA;
    this.humear();
    this.celebrar();
    this.consejo = this.g.activa ? this.urgencia() ?? this.siguiente() : null;
  }

  private celebrar(): void {
    const { g, def } = this;
    if (g.primerDia) {
      for (const p of def.pasos) if (!g.hechos.includes(p.id) && this.pasoHecho(p)) {
        g.hechos.push(p.id);
        if (g.activa) this.emitir({ tipo: 'guia', que: 'paso', texto: p.nombre });
      }
      if (def.pasos.every((p) => g.hechos.includes(p.id))) {
        g.primerDia = false;
        if (g.activa) this.emitir({ tipo: 'guia', que: 'fin', texto: 'Ya sabes lo básico. A partir de aquí, a tu aire: la guía te propone qué sigue.' });
      }
    }
    for (const o of [...def.objetivos, def.principal]) if (!g.hechos.includes(o.id) && this.cumplido(o)) {
      g.hechos.push(o.id);
      const i = g.elegidos.indexOf(o.id);
      if (i >= 0) g.elegidos.splice(i, 1);
      if (g.activa && (i >= 0 || o === def.principal)) this.emitir({ tipo: 'guia', que: 'objetivo', texto: o.nombre });
    }
  }

  /** Tras la primera noche se ve humo: alguien más vive aquí. */
  private humear(): void {
    const { g, w } = this;
    const e = w.personaje.e;
    if (!g.humo) {
      if (!g.primerDia || w.reloj.dias < PRIMER_ALBA - 0.03) return;
      const s = this.sitioHumo();
      g.humo = { ...s, visto: false };
      // Si se ha pasado la noche en vela, ese paso ya no toca: amanece y se sigue.
      this.sumar('dormir');
      const l = w.vida.lugares.poner('hoguera', s.x, w.gen.altura(s.x, s.z), s.z, 0);
      l.hasta = w.reloj.dias + 3;
      this.emitir({ tipo: 'guia', que: 'humo', texto: 'Humo a lo lejos. Alguien ha encendido un fuego.' });
    } else if (!g.humo.visto) {
      // Alguien lo mantiene encendido hasta que se llega.
      const l = w.vida.lugares.cerca('hoguera', g.humo.x, g.humo.z, 1);
      if (l) l.hasta = Math.max(l.hasta, w.reloj.dias + 0.5);
      if (Math.hypot(g.humo.x - e.x, g.humo.z - e.z) > 22) return;
      g.humo.visto = true;
      this.emitir({ tipo: 'guia', que: 'encuentro', texto: this.def.encuentro });
    }
  }
  private sitioHumo(): Punto {
    const e = this.w.personaje.e;
    let mejor = { x: e.x, z: e.z }, nota = Infinity;
    const L = this.w.limite - 60;
    for (let i = 0; i < 48; i++) {
      const g = i * 2.4, r = 380 + (i % 6) * 50;
      const x = e.x + Math.sin(g) * r, z = e.z + Math.cos(g) * r;
      if (Math.max(Math.abs(x), Math.abs(z)) > L) continue;
      const h = this.w.gen.altura(x, z);
      const pend = Math.hypot(this.w.gen.altura(x + 2, z) - h, this.w.gen.altura(x, z + 2) - h) / 2;
      let n = pend * 40 + Math.abs(h - e.y) * 0.25 + (this.moja(x, z) ? 1e4 : 0);
      // Mejor que no haya que cruzar el río para llegar.
      for (let k = 20; k < r; k += 12) if (this.moja(e.x + Math.sin(g) * k, e.z + Math.cos(g) * k)) n += 25;
      if (n < nota) { nota = n; mejor = { x, z }; }
    }
    return mejor;
  }

  // ── Lo urgente ──
  private mal(k: Vital): boolean {
    const v = this.w.vida.cuerpo.e[k];
    return (this.alerta[k] = v < UMBRAL[k][0] || (!!this.alerta[k] && v < UMBRAL[k][1]));
  }

  private urgencia(): Consejo | null {
    const { vida, personaje, mochila, taller } = this.w;
    const e = personaje.e;
    const cat = mochila.cat;
    const p = this.def.pistas;
    const fuego = () => this.cerca('fuego', () => this.masCerca(vida.lugares.lista.filter((l) => vida.lugares.arde(l))));
    const fiera = vida.fauna.vivos.filter((a) => (a.estado === 'avisa' || a.estado === 'embiste' || a.estado === 'acecha') && Math.hypot(a.x - e.x, a.z - e.z) < 32)
      .sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z))[0];
    const junto = vida.lugares.protege(e.x, e.z);
    if (fiera && !(fiera.def.caracter === 'caza' && junto) && e.modo !== 'nadar' && e.modo !== 'trepar') {
      return fiera.def.caracter === 'caza'
        ? { id: 'peligro', icono: 'peligro', urgente: true, texto: `¡${fiera.def.nombre}! Ponte junto a un fuego`, destino: fuego() }
        : { id: 'peligro', icono: 'peligro', urgente: true, texto: `¡${fiera.def.nombre}! Apártate a un lado` };
    }
    if (this.mal('salud')) return { id: 'salud', icono: 'salud', urgente: true, texto: 'Estás malherido. Come, bebe y descansa junto al fuego', destino: junto ? undefined : fuego() };
    const encender = (id: string, porque: string, pista: string): Consejo => {
      const base = { id, icono: id === 'sueno' ? 'dormir' : 'calor', urgente: true };
      // Mejor reavivar el de antes que montar otro.
      const tiene = (que: 'combustible' | 'prende') => mochila.inv.carga.some((o) => cat.objetos.get(o.def)![que]);
      const viejo = tiene('combustible') && this.masCerca(vida.lugares.lista.filter((l) => l.tipo === 'hoguera' && (tiene('prende') || l.hasta + BRASAS > this.w.reloj.dias)), 80);
      if (viejo) return { ...base, texto: `${porque} Reaviva tu fuego`, ...this.hasta(viejo) };
      return this.haciendo(base, `${porque} ${pista}`, this.epoca.tecnicas.find((q) => q.resultado.lugar === 'hoguera')!);
    };
    if (this.mal('calor')) {
      const f = fuego();
      if (junto) return { id: 'frio', icono: 'calor', urgente: true, texto: 'Quédate junto al fuego hasta entrar en calor' };
      return f ? { id: 'frio', icono: 'calor', urgente: true, texto: 'Tienes frío. Ve al fuego', destino: f } : encender('frio', 'Tienes frío.', p.fuego);
    }
    if (this.mal('agua')) {
      const odre = mochila.inv.carga.some((o) => cat.objetos.get(o.def)!.bebida && o.desgaste < 0.99);
      return odre ? { id: 'sed', icono: 'agua', urgente: true, texto: 'Tienes sed. Bebe del odre', senala: 'mochila' } : this.irAlAgua('sed', true);
    }
    if (this.mal('comida')) return this.irAComer('hambre', true);
    if (vida.esNoche) {
      if (vida.puedeDormir()) return { id: 'sueno', icono: 'dormir', urgente: true, texto: 'Es de noche. Aquí puedes dormir', senala: 'accion' };
      const s = this.cerca('dormir', () => this.masCerca([
        ...vida.lugares.lista.filter((l) => l.tipo === 'cama' || l.tipo === 'choza' || (l.tipo === 'hoguera' && vida.lugares.arde(l))),
        ...this.epoca.mundo.hitos.filter((h) => h.tipo === 'cueva' && taller.saber.vistos.includes(`hito:${h.id}`)),
      ], 260));
      return s ? { id: 'sueno', icono: 'dormir', urgente: true, texto: 'Es de noche. Ve a dormir a cubierto', destino: s } : encender('sueno', 'Es de noche.', p.dormir);
    }
    return null;
  }

  /** Lo primero que hay que fabricar para llegar a una técnica. */
  private primera(t: TecnicaDef): TecnicaDef {
    for (const q of this.piezas(t)) if (q.hay < q.hacen && q.con) return this.primera(q.con);
    return t;
  }

  private buena(def: string, min = 2): boolean {
    const c = this.w.mochila.cat.objetos.get(def)?.comestible;
    return !!c && c.comida >= min && (c.salud ?? 0) >= 0;
  }

  private llena(def: string): number {
    return this.w.mochila.cat.objetos.get(def)!.comestible!.comida;
  }

  private irAlAgua(id: string, urgente: boolean): Consejo {
    const a = this.cerca('agua', () => this.agua());
    const texto = urgente ? 'Tienes sed' : 'Bebe agua';
    if (!a) return { id, icono: 'agua', urgente, texto: `${texto}. ${this.def.pistas.agua}` };
    const llega = this.w.personaje.profundidad > 0.06 || Math.hypot(a.x - this.w.personaje.e.x, a.z - this.w.personaje.e.z) < 2.5;
    return { id, icono: 'agua', urgente, texto: llega ? `${texto}: ya estás en la orilla` : `${texto}. Hay agua {d}`, destino: a, senala: llega ? 'accion' : undefined };
  }
  private irAComer(id: string, urgente: boolean): Consejo {
    const texto = urgente ? 'Tienes hambre' : 'Come algo';
    const lleva = this.w.mochila.inv.carga.filter((o) => this.buena(o.def, 3)).sort((a, b) => this.llena(b.def) - this.llena(a.def))[0];
    if (lleva) return { id, icono: 'comida', urgente, texto: `${texto}: llevas ${this.w.mochila.cat.objetos.get(lleva.def)!.nombre.toLowerCase()}`, senala: 'mochila' };
    const c = this.cerca('comida', () => this.fuente((o) => this.buena(o, 8)) ?? this.fuente((o) => this.buena(o, 3)));
    return c ? { id, icono: 'comida', urgente, texto: `${texto}. Hay comida {d}`, ...this.hasta(c) } : { id, icono: 'comida', urgente, texto: `${texto}. ${this.def.pistas.comida}` };
  }
  private hasta(p: Punto): Pick<Consejo, 'destino' | 'senala'> {
    const e = this.w.personaje.e;
    return { destino: p, senala: Math.hypot(p.x - e.x, p.z - e.z) < 2.4 ? 'accion' : undefined };
  }

  // ── Lo siguiente ──
  /** Lo que toca ahora después del primer día: lo pedido o, si no, lo primero sin hacer del primer capítulo abierto. */
  get objetivo(): ObjetivoDef | undefined {
    const { g, def } = this;
    return def.objetivos.find((o) => g.elegidos.includes(o.id)) ?? def.capitulos.flatMap((c) => def.objetivos.filter((o) => o.capitulo === c.id)).find((o) => !this.objetivoHecho(o.id));
  }
  /** El primer día, con todo hecho y horas de luz por delante, se sigue con lo de después. */
  get libre(): boolean {
    const { g, def, w } = this;
    return g.primerDia && w.reloj.fraccion > 0.25 && w.reloj.hora < 16.5 && def.pasos.every((p) => this.pasoHecho(p) || p.tareas[0].tipo === 'dormir' || p.tareas[0].tipo === 'humo');
  }

  private siguiente(): Consejo | null {
    const { g, def } = this;
    const { reloj } = this.w;
    if (g.primerDia) {
      const quedan = def.pasos.filter((p) => !this.pasoHecho(p) && !(p.tareas[0].tipo === 'humo' && !g.humo));
      // Si cae la tarde, lo primero es el fuego.
      const tarde = reloj.hora > 15.5 && reloj.dias < 1;
      const p = (tarde && quedan.find((q) => q.tareas.some((t) => t.tipo === 'tecnica' && this.tecnica(t.tecnica!).resultado.lugar))) || quedan[0];
      if (p && !(this.libre && p.tareas[0].tipo === 'dormir')) return this.dePaso(p);
      if (!p) return null;
    }
    const o = this.objetivo;
    if (!o) return null;
    const { tarea: t } = o;
    const base = { id: `objetivo:${o.id}`, icono: o.icono, urgente: false, objetivo: o.id };
    if (t.tipo === 'sabe') return this.haciendo(base, o.haz, this.tecnica(t.tecnica!));
    const texto = t.n > 1 ? `${o.haz} (${this.lleva(t)} de ${t.n})` : o.haz;
    if (t.donde === 'agua') {
      const a = this.cerca('agua', () => this.agua());
      return { ...base, texto, destino: a && Math.hypot(a.x - this.w.personaje.e.x, a.z - this.w.personaje.e.z) > 6 ? a : undefined };
    }
    return { ...base, texto };
  }

  private dePaso(p: PasoDef): Consejo {
    const q = this.tareasDe(p).find((x) => !x.hecha)!;
    const { t } = q;
    const base = { id: `paso:${p.id}`, icono: t.icono ?? p.icono, urgente: false };
    if (t.tipo === 'beber') return this.irAlAgua(base.id, false);
    if (t.tipo === 'comer') return this.irAComer(base.id, false);
    if (t.tipo === 'dormir') {
      const f = this.masCerca(this.w.vida.lugares.lista.filter((l) => l.tipo === 'hoguera'));
      const lejos = f && Math.hypot(f.x - this.w.personaje.e.x, f.z - this.w.personaje.e.z) > 8;
      return { ...base, texto: lejos ? 'Vuelve a tu fuego, que cae la noche' : t.texto!, destino: lejos ? f : undefined };
    }
    if (t.tipo === 'humo') return { ...base, texto: t.texto!, destino: this.g.humo! };
    if (t.tipo === 'coger') {
      const c = this.cerca(`objeto:${t.objeto}`, () => this.fuente((o) => o === t.objeto));
      return { ...base, texto: `${t.texto} (${q.lleva} de ${t.n})${c ? '' : `. ${this.def.pistas.objeto}`}`, ...(c ? this.hasta(c) : {}) };
    }
    if (t.tipo === 'tecnica') return this.haciendo(base, t.texto!, this.tecnica(t.tecnica!));
    return { ...base, texto: t.texto!, senala: t.senala };
  }

  /** Manda a fabricar algo o, si se ha gastado lo recogido, dice qué falta y dónde hay. */
  private haciendo(base: Pick<Consejo, 'id' | 'icono' | 'urgente' | 'objetivo'>, texto: string, t: TecnicaDef): Consejo {
    const { taller } = this.w;
    const que = this.primera(t);
    // Un intento fallido enseña que no vale cualquier material: se busca otro.
    const nombreDe = (o: string) => this.w.mochila.cat.objetos.get(o)!.nombre.toLowerCase();
    const x = que.exige && taller.saber.ensayos.includes(que.id) && que.piezas.find((p) => p.rol === que.exige!.rol);
    if (x && !this.w.mochila.inv.carga.some((o) => o.def === x.objeto && taller.cumple(que, o))) {
      const c = this.cerca(`otra:${x.objeto}`, () => this.fuente((o, m) => o === x.objeto && taller.cumple(que, this.w.mochila.cat.simple(o, m))));
      return { ...base, texto: `Esa ${nombreDe(x.objeto)} no servía. Prueba con otra distinta${c ? '' : `. ${this.def.pistas.objeto}`}`, tecnica: que.id, ...(c ? this.hasta(c) : {}) };
    }
    if (que.cerca && taller.alcanza(que, taller.sugerir(que)) && this.w.vida.faltaLugar(que)) {
      const l = this.masCerca(this.w.vida.lugares.lista.filter((q) => q.tipo === que.cerca && (q.tipo !== 'hoguera' || this.w.vida.lugares.arde(q))));
      return l ? { ...base, texto: `${texto}. Acércate al fuego`, tecnica: que.id, destino: l } : this.haciendo(base, `${texto}. ${this.def.pistas.fuego}`, this.epoca.tecnicas.find((q) => q.resultado.lugar === que.cerca)!);
    }
    if (taller.alcanza(que, taller.sugerir(que))) return { ...base, texto, tecnica: que.id, senala: 'mochila' };
    const falta = this.piezas(que).find((x) => x.hay < x.hacen);
    if (!falta) return { ...base, texto, tecnica: que.id };
    const base2 = { ...base, tecnica: que.id };
    const dice = `${texto}. Falta ${nombreDe(falta.objeto)}: ${falta.hay} de ${falta.hacen}`;
    // Quizá ya se tiene, pero en el campamento.
    const caja = this.w.vida.lugares.lista.find((l) => l.guarda?.some((o) => o.def === falta.objeto) && !this.w.mochila.aMano.includes(l.guarda));
    if (caja) return { ...base2, texto: `${dice}. Tienes en el ${LUGARES[caja.tipo].nombre.toLowerCase()}`, destino: caja };
    const c = this.cerca(`objeto:${falta.objeto}`, () => this.fuente((o) => o === falta.objeto));
    return { ...base2, texto: c ? dice : dice + this.comoSale(falta.objeto), ...(c ? this.hasta(c) : {}) };
  }

  /** Cuando no hay ninguno a la vista, de dónde se saca. */
  private comoSale(objeto: string): string {
    const e = this.epoca;
    if (e.animales.some((a) => a.da.some((d) => d.objeto === objeto))) return '. Sale de cazar';
    const x = [...e.sueltos, ...e.flora, ...e.rocas].find((q) => q.aprovechar?.some((a) => !a.uso && a.da.some((d) => d.objeto === objeto)))
      ?? [...e.flora, ...e.rocas].find((q) => q.aprovechar?.some((a) => a.da.some((d) => d.objeto === objeto)));
    return x ? `. ${this.def.pistas.objeto}` : '';
  }

  // ── Dónde está lo que hace falta ──
  /** Recuerda un rato lo encontrado: buscar cuesta y nada se mueve. */
  private cerca(clave: string, buscar: () => Punto | undefined): Punto | undefined {
    const h = this.halladas.get(clave);
    if (h && this.t - h.t < 1.2) return h.en;
    const en = buscar();
    this.halladas.set(clave, { en, t: this.t });
    return en;
  }
  private masCerca(l: Punto[], r = 400): Punto | undefined {
    const e = this.w.personaje.e;
    let mejor: Punto | undefined;
    for (const p of l) {
      const d = Math.hypot(p.x - e.x, p.z - e.z);
      if (d < r && (this.w.mapa.visto(p.x, p.z) || d < 30)) { r = d; mejor = p; }
    }
    return mejor;
  }
  /** Planta, roca o cosa suelta que da algo, a mano y ya vista. */
  private fuente(da: (objeto: string, material: string) => boolean): Punto | undefined {
    const e = this.w.personaje.e;
    return this.w.recursos.masCercano(e.x, e.z, 110, (a) => !a.uso && a.da.some((d) => da(d.objeto, d.material)), (x, z) => this.w.mapa.visto(x, z));
  }
  private moja(x: number, z: number): boolean {
    return this.w.gen.agua(x, z, this.ag).nivel > this.w.gen.altura(x, z) + 0.12;
  }
  /** Agua más cercana entre lo ya visto: a la vista alrededor, y en línea recta hacia cada río. */
  private agua(): Punto | undefined {
    const e = this.w.personaje.e;
    const m = this.epoca.mundo;
    let mejor: Punto | undefined, r = 650;
    const tantear = (g: number, hasta: number) => {
      for (let k = 0; k < Math.min(hasta, r); k += k < 30 ? 2 : 6) {
        const x = e.x + Math.sin(g) * k, z = e.z + Math.cos(g) * k;
        if (!this.w.mapa.visto(x, z)) return;
        if (this.moja(x, z) && !this.ag.salada) { r = k; mejor = { x, z }; return; }
      }
    };
    for (let i = 0; i < 12; i++) tantear((i / 12) * 2 * Math.PI, 40);
    const metas: Punto[] = m.marisma.radio ? [m.marisma] : [];
    for (const { puntos: q } of m.rios) {
      let d0 = Infinity, c: Punto | undefined;
      for (let i = 1; i < q.length; i++) {
        const [ax, az] = q[i - 1], [bx, bz] = q[i];
        const u = Math.max(0, Math.min(1, ((e.x - ax) * (bx - ax) + (e.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
        const x = ax + (bx - ax) * u, z = az + (bz - az) * u, d = Math.hypot(x - e.x, z - e.z);
        if (d < d0) { d0 = d; c = { x, z }; }
      }
      if (c) metas.push(c);
    }
    for (const c of metas) tantear(Math.atan2(c.x - e.x, c.z - e.z), Math.hypot(c.x - e.x, c.z - e.z) + 60);
    return mejor;
  }
}
