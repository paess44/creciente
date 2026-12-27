import type { Afan, InventoDef, ProblemaDef } from '../datos/tipos';
import { LUGARES, type Lugar } from '../lugares';
import { limitar } from '../nucleo/mates';
import { destreza, practicar } from './caracter';
import { Parajes, type Cauce } from './parajes';
import type { ObraTribu, Persona, Tarea } from './persona';
import type { Cuenta, Idea } from './razon';
import { COMIDA, type Tribu } from './tribu';

type Punto = { x: number; z: number };
export type Problema = 'agua' | 'riego' | 'comida' | 'pasada' | 'lena' | 'piedra';

export interface IngenioGuardado {
  /** Cuánto aprieta cada problema, de 0 a 100. */
  nivel: Partial<Record<Problema, number>>;
  /** Inventos que ya funcionan y desde qué día. */
  hechos: Record<string, number>;
  /** Ideas que alguien ha tenido: quién, por qué problema y qué día. */
  ideas: Record<string, { quien: string; problema: Problema; dia: number }>;
  /** Lo que se ha decidido hacer y aún no se ha empezado, porque falta material. */
  quiere: { id: string; quien: string; dia: number } | null;
  /** Veces que ha salido mal cada uno, y hasta qué día no se vuelve a hablar de algo. */
  fallos: Record<string, number>;
  pausa: Record<string, number>;
  /** Raciones que se han pasado hace poco. */
  perdida: number;
  /** Dónde viven y cuánto llevan ahí, en días de doce personas. */
  aqui?: { x: number; z: number; dias: number };
  dia: number;
  repaso: number;
}
export const ingenioNuevo = (dias: number): IngenioGuardado => ({ nivel: {}, hechos: {}, ideas: {}, quiere: null, fallos: {}, pausa: {}, perdida: 0, dia: Math.floor(dias), repaso: dias });

/** A cuántos metros del borde se bebe en un pozo o una balsa. */
export const ENTORNO = 1.1;
/** A partir de aquí alguien empieza a darle vueltas. */
const APRIETA = 34;
/** Lo lejos de casa que puede estar algo para que siga siendo de casa. */
const DE_CASA = 125;
/** Días que se espera una respuesta antes de hacerlo por su cuenta. */
const PACIENCIA = 1.3;
const LITROS = 20;
/** Por cuánto se multiplica el trabajo apuntado en los datos. */
const FAENA = 2;

export type SucesoIngenio = { que: 'idea' | 'empieza' | 'falla' | 'logra' | 'aviso'; invento: InventoDef; quien?: Persona; texto: string };

/** De la necesidad al invento: notan qué falta, a alguien se le ocurre algo, lo prueban, falla o sale, y trae otro problema. */
export class Ingenio {
  readonly g: IngenioGuardado;
  alSuceso: (s: SucesoIngenio) => void = () => {};
  private terreno: { casa: Punto; p: Parajes; sitios: Map<string, Sitio | null> } | null = null;

  constructor(private t: Tribu, g?: IngenioGuardado) {
    this.g = g ?? ingenioNuevo(t.w.reloj.dias);
  }
  private get defs() { return this.t.w.epoca.ingenio; }
  private get dia(): number { return this.t.w.reloj.dias; }
  def(id: string): InventoDef { return this.defs.inventos.find((i) => i.id === id)!; }
  problema(id: Problema): ProblemaDef { return this.defs.problemas.find((p) => p.id === id)!; }
  get estacion(): 'primavera' | 'verano' | 'otono' | 'invierno' {
    const n = this.t.w.reloj.def.diasPorAnio;
    return (['primavera', 'verano', 'otono', 'invierno'] as const)[Math.floor(((this.dia % n) / n) * 4)];
  }

  // ── Lo que hay hecho ──
  /** Los de cierto tipo que son de casa. */
  de(tipo: Lugar['tipo']): Lugar[] {
    const c = this.t.campamento;
    return this.t.w.lugares.lista.filter((l) => l.tipo === tipo && Math.hypot(l.x - c.x, l.z - c.z) < DE_CASA);
  }
  tiene(id: string): boolean { return this.de(this.def(id).lugar).length > 0; }
  corre(l: Lugar): boolean { return (l.dato?.limpia ?? 1) > 0.15; }
  /** Sitios donde ahora mismo se puede beber. */
  aguas(): Lugar[] {
    return this.t.w.lugares.lista.filter((l) => l.tipo === 'pozo' || (l.tipo === 'zanja' && this.corre(l)) || (l.tipo === 'balsa' && l.dato!.agua! > 0.08) || (l.tipo === 'odres' && l.dato!.agua! >= 1)).filter((l) => Math.hypot(l.x - this.t.campamento.x, l.z - this.t.campamento.z) < DE_CASA);
  }
  /** El borde donde uno se agacha a beber. */
  donde(l: Lugar): Punto {
    const c = this.t.campamento, d = Math.hypot(c.x - l.x, c.z - l.z) || 1, r = l.tipo === 'balsa' ? 2.7 : l.tipo === 'pozo' ? 1.1 : 0.4;
    return { x: l.x + ((c.x - l.x) / d) * r, z: l.z + ((c.z - l.z) / d) * r };
  }
  bebe(p: Persona): void {
    const l = this.aguas().sort((a, b) => Math.hypot(a.x - p.e.x, a.z - p.e.z) - Math.hypot(b.x - p.e.x, b.z - p.e.z))[0];
    if (!l || Math.hypot(l.x - p.e.x, l.z - p.e.z) > 5) return;
    if (l.tipo === 'odres') l.dato!.agua!--;
    if (l.tipo === 'balsa') l.dato!.agua = Math.max(0, l.dato!.agua! - 0.004);
  }
  llena(p: Persona): void {
    const l = this.de('odres')[0];
    if (l) l.dato!.agua = Math.min(LITROS, l.dato!.agua! + 10);
    p.cuerpo.agua = 100;
  }
  /** Lo que ahora mismo alivia un invento, de 0 a 1. Todo pierde fuerza con el uso. */
  private alivia(i: InventoDef): number {
    const l = this.de(i.lugar);
    if (!l.length) return 0;
    if (i.id === 'zanja') return l.some((q) => this.corre(q)) ? i.alivio : 0;
    if (i.id === 'balsa') return l.some((q) => q.dato!.agua! > 0.1) ? i.alivio : 0;
    // Cargar agua a diario cansa: con los días apetece otra cosa.
    if (i.id === 'odres') return i.alivio * limitar(1 - (this.dia - (this.g.hechos.odres ?? this.dia)) / 16, 0.45, 1);
    return i.alivio;
  }

  // ── Notar lo que falta ──
  /** De 0 a 1: lo gastados que están los alrededores. Cuanto más tiempo y más gente en un sitio, más lejos hay que ir. */
  get cansada(): number { return 1 - Math.exp(-(this.g.aqui?.dias ?? 0) / 12); }
  /** Lo que mide cada problema ahora mismo, sin contar lo inventado. */
  private mide(p: Problema): number {
    const { t } = this, c = t.campamento;
    if (p === 'agua') {
      const o = t.charca();
      if (!o) return 100;
      return limitar(((t.andares.desdeCasa(o.x, o.z) ?? Math.hypot(o.x - c.x, o.z - c.z)) - 20) * 1.15, 0, 100);
    }
    if (p === 'riego') return this.de('huerto').some((h) => !this.regado(h)) ? 60 : 0;
    if (p === 'comida') { const d = t.hay('comida') / (t.personas.length * COMIDA); return limitar(100 - d * (this.estacion === 'otono' || this.estacion === 'invierno' ? 17 : 26) + 32 * this.cansada, 0, 100); }
    if (p === 'pasada') {
      // En otoño hay de todo y se sabe que no llegará al invierno.
      const teme = this.estacion === 'otono' ? 60 * limitar(t.hay('comida') / (t.personas.length * COMIDA * 4), 0, 1) * (0.4 + this.cansada) : 0;
      return limitar(Math.max(teme, (this.g.perdida / Math.max(8, t.personas.length * COMIDA)) * 90), 0, 100);
    }
    if (p === 'lena') return limitar(105 * (1 - t.hay('rama') / t.reserva('rama')) + 58 * this.cansada, 0, 100);
    return limitar(92 * (1 - t.hay('piedra') / t.reserva('piedra')) + 52 * this.cansada, 0, 100);
  }
  private medir(dias: number): void {
    const c = this.t.campamento, a = this.g.aqui;
    if (!a || Math.hypot(a.x - c.x, a.z - c.z) > 120) this.g.aqui = { x: Math.round(c.x), z: Math.round(c.z), dias: 0 };
    else a.dias = Math.round((a.dias + (dias * this.t.personas.length) / 12) * 100) / 100;
    const k = 1 - Math.exp(-dias * 2.4);
    for (const { id } of this.defs.problemas) {
      let m = this.mide(id as Problema);
      for (const i of this.defs.inventos) if (i.problemas.includes(id)) m *= 1 - this.alivia(i);
      const n = this.g.nivel[id as Problema] ?? 0;
      this.g.nivel[id as Problema] = Math.round((n + (m - n) * k) * 10) / 10;
    }
    // Lo que ya no aprieta se olvida, y la misma idea puede volver por otra razón.
    for (const [id, i] of Object.entries(this.g.ideas)) if ((this.g.nivel[i.problema] ?? 0) < 12) delete this.g.ideas[id];
    this.g.perdida *= Math.exp(-dias * 0.55);
  }
  /** Se ha echado a perder comida guardada. */
  pierde(raciones: number): void { this.g.perdida += raciones; }
  /** Los problemas, del que más aprieta al que menos. */
  problemas(): { def: ProblemaDef; n: number }[] {
    return this.defs.problemas.map((def) => ({ def, n: this.g.nivel[def.id as Problema] ?? 0 })).sort((a, b) => b.n - a.n);
  }

  // ── Dónde y con qué ──
  /** Ya se ha mirado bien el terreno. */
  private listos = false;
  private get suelos() {
    const { t } = this, c = t.campamento;
    if (!this.terreno || Math.hypot(this.terreno.casa.x - c.x, this.terreno.casa.z - c.z) > 3) {
      this.trazando = null;
      this.terreno = { casa: { ...c }, sitios: new Map(), p: new Parajes({
        alto: (x, z) => t.suelo(x, z), agua: (x, z, s) => t.w.entorno.agua(x, z, s),
        libre: (x, z, r) => { const q = { x, z }; t.w.entorno.separar(q, r); return Math.hypot(q.x - x, q.z - z) < 0.05 && !t.w.lugares.lista.some((l) => Math.hypot(l.x - x, l.z - z) < r + (l.tipo === 'choza' ? 2.4 : l.tipo === 'huerto' ? 0 : 1.2)); },
      }, { ...c }) };
    }
    return this.terreno;
  }
  private regado(h: Lugar): boolean {
    return this.de('zanja').some((z) => this.corre(z) && Math.hypot(z.x - h.x, z.z - h.z) < 11) || (this.suelos.p.ribera(h.x, h.z)?.d ?? 99) < 9;
  }
  private sediento(): Lugar | undefined { return this.de('huerto').find((q) => !this.regado(q)); }
  private trazando: Generator<void, { cauce: Cauce; cavar: number } | null> | null = null;
  private trazado: { cauce: Cauce; cavar: number } | null | undefined;
  mirar(): void { this.listos = this.estudiar(); }
  /** Estudia el terreno en ratos perdidos. Devuelve si ya se sabe todo. */
  estudiar(): boolean {
    const { sitios, p } = this.suelos;
    if (!sitios.has('zanja')) {
      this.trazando ??= p.zanjear(this.sediento());
      const r = this.trazando.next();
      if (!r.done) return false;
      this.trazado = r.value;
      this.sitio('zanja');
      this.trazado = undefined;
      this.trazando = null;
      return false;
    }
    const i = this.defs.inventos.find((q) => !sitios.has(q.id));
    if (i) this.sitio(i.id);
    return !i;
  }
  /** Un sitio para cada invento, o null si aquí no se puede. Mirar el terreno cuesta: se recuerda. */
  sitio(id: string): Sitio | null {
    const { sitios, p } = this.suelos;
    if (sitios.has(id)) return sitios.get(id)!;
    const { t } = this, c = t.campamento;
    let r: Sitio | null = null;
    if (id === 'zanja') {
      const q = this.trazado === undefined ? p.zanja(this.sediento()) : this.trazado;
      if (q) { const [x, z] = q.cauce[q.cauce.length - 1]; r = { x, z, giro: 0, cauce: q.cauce, metros: q.cauce.slice(1).reduce((s, a, i) => s + Math.hypot(a[0] - q.cauce[i][0], a[1] - q.cauce[i][1]), 0) }; }
    } else if (id === 'pozo') { const q = p.pozo(); if (q) r = { ...q, giro: 0, metros: q.hondo }; }
    else if (id === 'balsa') { const q = p.hondonada(); if (q) r = { ...q, giro: 0 }; }
    else if (id === 'huerto') { const z = this.de('zanja')[0], q = p.huerto(z); if (q) r = { x: q.x, z: q.z, giro: Math.atan2(c.x - q.x, c.z - q.z) }; }
    else if (id === 'trampas') { for (let k = 0; k < 20 && !r; k++) { const q = t.alrededor(34, 62); if (t.seLlega(c, q) && p.desnivel(q.x, q.z, 1.5) < 1.2) r = { ...q, giro: k }; } }
    else if (id === 'cantera') { let q: Punto | undefined;
      // Lejos del fuego: ahí se pican piedras todo el día.
      for (let k = 0; k < 10 && !q; k++) { const g = k * 2.4, o = t.fuente(c.x + Math.sin(g) * 34, c.z + Math.cos(g) * 34, 18, t.queSirve('piedra'), c); if (o && Math.hypot(o.x - c.x, o.z - c.z) > 15) q = o; }
      if (q) r = { ...q, giro: Math.atan2(c.x - q.x, c.z - q.z) }; }
    else { const q = t.sitioEnCasa(this.def(id).lugar); if (q) r = q; }
    // En la zanja y el sembrado cuenta lo que se haya puesto después.
    sitios.set(id, r);
    return r;
  }
  /** Por qué no se puede ni intentar aquí, o null. */
  pega(id: string): string | null {
    const i = this.def(id), { t } = this;
    if (this.tiene(id)) return 'Ya lo tenéis';
    if (i.objeto) {
      const n = t.almacenes.reduce((s, l) => s + l.guarda!.filter((o) => o.def === i.objeto!.id).length, 0);
      if (n < i.objeto.n) return `Hace falta ${t.w.catalogo.objetos.get(i.objeto.id)!.nombre.toLowerCase()} (${n} de ${i.objeto.n})`;
    }
    if (id === 'granero' && t.hay('comida') < t.personas.length * 3) return 'Aún no hay tanto que guardar';
    if (t.personas.filter((p) => !p.menor && !p.viaje).length < i.gente) return `Hacen falta ${i.gente} personas en casa`;
    if (!this.sitio(id)) return id === 'zanja' ? 'El agua no sube cuestas: aquí el río queda más bajo' : id === 'pozo' ? 'El agua está demasiado honda' : 'No hay un buen sitio cerca';
    return null;
  }
  trabajo(id: string): number { const i = this.def(id); return FAENA * (i.trabajo + (i.porMetro ?? 0) * (this.sitio(id)?.metros ?? 0)); }
  private falta(id: string): string {
    const m = this.def(id).material, r: string[] = [];
    for (const [a, n] of Object.entries(m) as [Afan, number][]) { const f = n - this.t.hay(a); if (f > 0) r.push(`${a === 'rama' ? 'leña' : a} (${f})`); }
    return r.join(' y ');
  }
  /** Lo que cuesta, en una línea. */
  detalle(id: string): string {
    const i = this.def(id), f = this.falta(id), s = this.sitio(id);
    const d = i.detalle.replace('{metros}', String(Math.max(1, Math.round(s?.metros ?? 0))));
    return f ? `${d}. Falta ${f}` : d;
  }
  /** Lo que un material tiene que estar de más en casa por lo que se quiere hacer. */
  pide(a: Afan): number { const q = this.g.quiere; return q ? (this.def(q.id).material[a] ?? 0) + 2 : 0; }

  // ── Tener ideas ──
  /** Lo que alguien ha pensado para lo que más aprieta y todavía no se ha contestado. */
  propuesta(): { quien: Persona; problema: Problema; inventos: InventoDef[] } | null {
    if (this.g.quiere || this.t.obra) return null;
    const l = Object.entries(this.g.ideas).filter(([id]) => (this.g.pausa[id] ?? -1) < this.dia && (this.g.nivel[this.g.ideas[id].problema] ?? 0) > APRIETA * 0.75 && !this.pega(id)).sort((a, b) => (this.g.nivel[b[1].problema] ?? 0) - (this.g.nivel[a[1].problema] ?? 0));
    if (!l.length) return null;
    const [, k] = l[0], quien = this.t.personas.find((p) => p.def.id === k.quien && !p.viaje && !p.dormida) ?? this.listo(k.problema);
    if (!quien) return null;
    return { quien, problema: k.problema, inventos: this.dos(l.filter((q) => q[1].problema === k.problema).map(([id]) => this.def(id))) };
  }
  /** Lo que sale más a cuenta y, al lado, lo más ambicioso. */
  private dos(l: InventoDef[]): InventoDef[] {
    const [a, ...resto] = l.sort((p, q) => this.vale(q) - this.vale(p));
    return a ? [a, ...resto.sort((p, q) => q.alivio - p.alivio).slice(0, 1)] : [];
  }
  private vale(i: InventoDef): number { return i.alivio * 100 + i.prueba * 20 - this.trabajo(i.id) / 14 / FAENA - (this.falta(i.id) ? 8 : 0); }
  /** A quién se le ocurre: quien mejor se apaña con las manos y más ha sufrido el problema. */
  private listo(p: Problema): Persona | undefined {
    const m = p === 'comida' ? 'rastrear' : p === 'piedra' ? 'piedra' : 'manos';
    // A cada cual le da por unas cosas: no es siempre la misma persona quien discurre.
    const k = this.defs.problemas.findIndex((q) => q.id === p), nota = (q: Persona) => destreza(q, m) + ((q.propio * 7 + k * 0.37) % 1) * 0.4;
    return this.t.personas.filter((q) => !q.menor && !q.viaje && !q.dormida && !q.achaque && q !== this.t.dentro).sort((a, b) => nota(b) - nota(a))[0];
  }
  /** Una idea de la que ya se dijo que no ahora: deja sitio a otras. */
  private dormida(i: { problema: Problema; dia: number }): boolean { return this.dia - i.dia > 5; }
  private pensar(): void {
    if (this.g.quiere || this.t.obra || this.dia < 0.75) return;
    const p = this.problemas().find((q) => q.n >= APRIETA && !Object.values(this.g.ideas).some((i) => i.problema === q.def.id && !this.dormida(i)) && this.defs.inventos.some((i) => i.problemas.includes(q.def.id) && !this.g.ideas[i.id] && !this.pega(i.id)));
    if (!p) return;
    const quien = this.listo(p.def.id as Problema);
    if (!quien) return;
    const l = this.dos(this.defs.inventos.filter((i) => i.problemas.includes(p.def.id) && !this.g.ideas[i.id] && !this.pega(i.id)));
    for (const i of l) this.g.ideas[i.id] = { quien: quien.def.id, problema: p.def.id as Problema, dia: Math.round(this.dia * 100) / 100 };
    quien.piensa = { porque: `${p.def.nombre}. Le está dando vueltas a algo`, dudas: [] };
    quien.decir('¿Y si…?', 4);
    this.alSuceso({ que: 'idea', invento: l[0], quien, texto: `${quien.def.nombre} le da vueltas a algo: ${p.def.nombre.charAt(0).toLowerCase()}${p.def.nombre.slice(1)}.` });
  }
  /** Se decide probarlo. Si falta material, primero se junta. Devuelve por qué no, o null. */
  emprender(id: string, quien?: Persona): string | null {
    const no = this.t.obra ? `Primero hay que acabar ${this.t.nombreObra(this.t.obra)}.` : this.pega(id);
    if (no) return no;
    const q = quien ?? this.listo((this.g.ideas[id]?.problema ?? this.def(id).problemas[0]) as Problema);
    this.g.quiere = { id, quien: q?.def.id ?? this.t.tu.def.id, dia: this.dia };
    this.arrancar();
    return null;
  }
  olvidar(): void { this.g.quiere = null; }
  aplazar(ids: string[], dias = 3.5): void { for (const id of ids) this.g.pausa[id] = this.dia + dias; }
  /** Con el material en casa, se marca el sitio y se empieza. */
  arrancar(): boolean {
    const q = this.g.quiere, { t } = this;
    if (!q || t.obra) return false;
    if (this.pega(q.id)) { if (this.dia - q.dia > 4) this.g.quiere = null; return false; }
    if (this.falta(q.id)) return false;
    const i = this.def(q.id), s = this.sitio(q.id)!;
    for (const [a, n] of Object.entries(i.material) as [Afan, number][]) t.tomar(a, n);
    if (i.objeto && i.id !== 'huerto') t.sacar((o) => o.def === i.objeto!.id, i.objeto.n);
    t.obra = { tipo: i.lugar, x: s.x, z: s.z, y: t.suelo(s.x, s.z), giro: s.giro, hecho: 0, total: Math.round(this.trabajo(i.id)), ingenio: i.id, cauce: s.cauce, fallos: this.g.fallos[i.id] ?? 0, quien: q.quien, ...(i.id === 'pozo' ? { hondo: s.metros } : {}) };
    this.g.quiere = null;
    const p = t.personas.find((o) => o.def.id === q.quien);
    this.alSuceso({ que: 'empieza', invento: i, quien: p, texto: `Empiezan ${i.un}. ${p ? `La idea es de ${p.def.nombre}.` : ''}`.trim() });
    let n = 0;
    for (const o of [...t.personas].sort((a, b) => (a === p ? -1 : b === p ? 1 : 0) || a.cansancio - b.cansancio)) if (n < (s.cauce ? 5 : 3) && t.disponible(o) && !o.menor && !t.esNoche && !o.brazos.length) { t.aLaObra(o); n++; }
    return true;
  }
  /** Un trozo de día sin mirar: lo que dan y lo que cuestan los inventos. Lo hace alguien, sin contar quién. */
  aLoLejos(dias: number, manos: number): void {
    const { t } = this;
    for (const l of this.de('zanja')) if (l.dato!.limpia! < 0.4 && manos > 1) l.dato!.limpia = 1;
    for (const l of this.de('odres')) l.dato!.agua = 14;
    for (const l of this.de('trampas')) if (l.dato!.n! > 0 && manos > 0) { t.dejar(Array.from({ length: l.dato!.n! * 3 }, () => t.w.catalogo.simple('carne', 'carne'))); l.dato!.n = 0; }
    for (const l of this.de('huerto')) {
      const p = t.personas.find((q) => !q.menor && !q.viaje && !q.achaque);
      if (!p || t.w.azar() > dias * 5) continue;
      if (this.toca(l)) { this.remata(p, { que: 'sembrar', x: l.x, z: l.z } as Tarea); p.queda = 0; }
      else if (l.dato!.fase === 'maduro') { this.remata(p, { que: 'segar', x: l.x, z: l.z } as Tarea); t.dejar(p.brazos.splice(0)); t.liberar(p); }
    }
  }
  /** Se da por acabada una obra: a la primera puede salir mal. Devuelve si ya funciona. */
  acaba(o: ObraTribu, p: Persona): boolean {
    const i = this.def(o.ingenio!), { t } = this, fallos = o.fallos ?? 0;
    const autor = t.personas.find((q) => q.def.id === o.quien) ?? p;
    const suerte = limitar(i.prueba + fallos * 0.38 + (destreza(autor, 'manos') - 0.5) * 0.4, 0.15, 1);
    if (t.w.azar() > suerte) {
      o.fallos = this.g.fallos[i.id] = fallos + 1;
      o.hecho = o.total * 0.62;
      practicar(autor, 'manos', 4);
      autor.decir('Así no era…', 5);
      this.alSuceso({ que: 'falla', invento: i, quien: autor, texto: `${i.nombre}: no ha salido. ${i.fallo}` });
      return false;
    }
    const l = t.w.lugares.poner(o.tipo, o.x, o.y, o.z, o.giro);
    if (LUGARES[o.tipo].guarda) l.guarda = [];
    l.dato = { quien: autor.def.nombre, ...(o.cauce ? { cauce: o.cauce, limpia: 1 } : {}), ...(o.tipo === 'odres' ? { agua: LITROS / 2 } : {}), ...(o.tipo === 'balsa' ? { agua: this.estacion === 'verano' ? 0.05 : 0.35 } : {}), ...(o.tipo === 'huerto' ? { fase: 'tierra', crece: 0 } : {}), ...(o.tipo === 'trampas' ? { n: 0, crece: 0 } : {}), ...(o.hondo ? { hondo: Math.round(o.hondo * 10) / 10 } : {}) };
    this.g.hechos[i.id] = Math.round(this.dia * 10) / 10;
    delete this.g.ideas[i.id];
    this.terreno?.sitios.clear();
    this.trazando = null;
    autor.fiarse(3);
    practicar(autor, 'manos', 8);
    autor.acordarse(Math.floor(this.dia) + 1, `${autor.def.nombre} discurrió ${i.un}, y funciona.`, 1);
    // Lo que alivia se nota enseguida.
    for (const k of i.problemas) this.g.nivel[k as Problema] = (this.g.nivel[k as Problema] ?? 0) * (1 - i.alivio);
    this.alSuceso({ que: 'logra', invento: i, quien: autor, texto: `${i.logrado} ${i.efecto} ${i.trae}` });
    return true;
  }

  // ── Paso a paso ──
  /** Una vez por segundo o así. */
  paso(rapido = false): void {
    const { g, t } = this;
    if (rapido) { while (!this.estudiar()); this.listos = true; }
    // De mudanza o de viaje nadie está para inventos.
    if (t.personas.every((p) => p.viaje)) return;
    if (this.dia - g.repaso > 0.12 || this.dia < g.repaso) { this.medir(Math.min(2, Math.max(0, this.dia - g.repaso))); g.repaso = this.dia; if (!t.esNoche && this.listos) { this.pensar(); this.solos(); } }
    if (g.quiere && !t.esNoche && this.listos) this.arrancar();
    while (Math.floor(this.dia - 0.25) > g.dia) { g.dia++; this.amanece(); }
  }
  /** Si nadie les contesta, se deciden ellos. */
  private solos(): void {
    const q = this.propuesta();
    if (!q) return;
    const i = q.inventos[this.t.w.azar() < 0.68 ? 0 : q.inventos.length - 1], k = this.g.ideas[i.id];
    if (this.dia - Math.max(k.dia, this.g.pausa[i.id] ?? 0) > PACIENCIA) this.emprender(i.id, q.quien);
  }
  /** Lo que cambia de un día para otro. */
  private amanece(): void {
    const { t } = this, az = t.w.azar, est = this.estacion;
    for (const l of t.w.lugares.lista) {
      const d = l.dato;
      if (!d) continue;
      if (l.tipo === 'zanja') d.limpia = Math.max(0, d.limpia! - (est === 'invierno' ? 0.1 : 0.06));
      if (l.tipo === 'balsa') { d.agua = limitar(d.agua! + { invierno: 0.35, primavera: 0.12, otono: 0.12, verano: -0.24 }[est], 0, 1); if (d.agua < 0.08 && est === 'verano' && az() < 0.3) this.avisa('balsa', 'La balsa se ha secado con el calor. Volverá con las lluvias.'); }
      if (l.tipo === 'trampas') { d.crece = Math.max(0, d.crece! - 0.04); if (d.n! < 3 && az() < 0.66 - d.crece * 0.5) { d.n!++; d.crece = Math.min(1, d.crece + 0.09); } }
      if (l.tipo === 'huerto' && d.fase === 'sembrado') {
        d.crece = Math.min(1, d.crece! + 0.14);
        d.riego = Math.min(1, (d.riego ?? 0) + (this.regado(l) ? 0.16 : 0));
        if (est === 'primavera' && d.crece > 0.4) { d.fase = 'maduro'; d.crece = 1; this.avisa('huerto', 'El sembrado está dorado. Hay que segar antes de que se lo coman los pájaros.'); }
      } else if (l.tipo === 'huerto' && d.fase === 'maduro' && est === 'verano') { d.fase = 'tierra'; d.crece = 0; this.avisa('huerto', 'Nadie ha segado a tiempo y el grano se ha caído.'); }
    }
  }
  private avisa(id: string, texto: string): void { this.alSuceso({ que: 'aviso', invento: this.def(id), texto }); }
  /** Granos que se echan a la tierra. */
  get semilla(): number { return 8; }
  private granos(): number { return this.t.almacenes.reduce((s, l) => s + l.guarda!.filter((o) => o.def === 'grano').length, 0); }
  cosecha(l: Lugar): number { return Math.round(46 * (1 + 0.8 * (l.dato!.riego ?? 0)) * (0.85 + this.t.w.azar() * 0.3)); }
  /** Se siembra ya, si toca y hay con qué. */
  toca(l: Lugar): boolean { return l.dato!.fase === 'tierra' && (this.estacion === 'otono' || this.estacion === 'invierno') && this.granos() >= this.semilla; }

  // ── Trabajo que dan ──
  /** Lo que hay que hacer con lo ya inventado, como una idea más de cada cual. */
  faenas(p: Persona, c: Cuenta): Idea[] {
    if (p.menor && !this.de('odres').length) return [];
    const { t } = this, r: Idea[] = [];
    const otros = (que: Tarea['que']) => t.personas.some((o) => o !== p && o.tarea?.que === que);
    const va = (que: Tarea['que'], l: Punto, dura: number, porque: string, mas: Partial<Tarea> = {}) => () => t.empezar(p, { que, x: l.x, z: l.z, cerca: 1.2, dura, prisa: false, porque, ...mas });
    for (const l of this.de('odres')) if (!otros('acarrear') && l.dato!.agua! < 9 && c.luz > 1) {
      const o = t.charca();
      if (o) r.push({ texto: 'traer agua en los odres', n: 40 + (9 - l.dato!.agua!) * 4, hacer: va('acarrear', o, 1.4, 'Los odres están casi vacíos', { cerca: 0.9 }) });
    }
    if (p.menor || c.luz < 1.5) return r;
    for (const l of this.de('zanja')) if (l.dato!.limpia! < 0.5 && !otros('limpiar')) {
      const k = l.dato!.cauce![Math.floor(l.dato!.cauce!.length * (0.3 + t.w.azar() * 0.6))];
      r.push({ texto: 'limpiar la zanja', n: 52 + (0.5 - l.dato!.limpia!) * 60, hacer: va('limpiar', { x: k[0], z: k[1] }, 20, this.corre(l) ? 'El barro está cegando la zanja' : 'La zanja se ha cegado y no llega agua') });
    }
    for (const l of this.de('huerto')) {
      if (this.toca(l) && !otros('sembrar')) r.push({ texto: 'sembrar', n: 70, hacer: va('sembrar', l, 26, 'Es el momento: con las lluvias brotará') });
      if (l.dato!.fase === 'maduro') r.push({ texto: 'segar', n: otros('segar') ? 40 : 84, hacer: va('segar', l, 24, 'El grano está maduro y no espera') });
    }
    for (const l of this.de('trampas')) if (l.dato!.n! > 0 && !otros('revisar')) r.push({ texto: 'mirar los lazos', n: 44 + l.dato!.n! * 9 + destreza(p, 'cazar') * 14, hacer: va('revisar', l, 6, 'Si hay algo en los lazos, un zorro puede llegar antes') });
    for (const l of this.de('cantera')) if (c.falta.piedra > 0.15) r.push({ texto: 'sacar piedra de la cantera', n: 26 + c.falta.piedra * 34 + destreza(p, 'piedra') * 14 - (otros('sacar') ? 16 : 0), hacer: va('sacar', l, 16, 'En la cantera la hay buena y sin buscarla') });
    return r;
  }
  /** Ha acabado de trabajar en algo de esto. Devuelve si era asunto suyo. */
  remata(p: Persona, t: Tarea): boolean {
    const { t: tribu } = this, cat = tribu.w.catalogo;
    const aqui = (tipo: Lugar['tipo']) => this.de(tipo).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0];
    const trae = (def: string, material: string, n: number) => { for (let i = 0; i < n; i++) p.brazos.push(cat.simple(def, material)); };
    switch (t.que) {
      case 'acarrear': {
        const l = aqui('odres');
        if (!l) { tribu.terminar(p); return true; }
        p.cuerpo.agua = 100;
        Object.assign(t, { x: l.x, z: l.z, cerca: 1.2, fase: 'vuelve', t: 0 });
        return true;
      }
      case 'limpiar': { const l = aqui('zanja'); if (l) l.dato!.limpia = Math.min(1, l.dato!.limpia! + 0.6); practicar(p, 'manos'); tribu.terminar(p); return true; }
      case 'sembrar': {
        const l = aqui('huerto');
        if (l && this.toca(l)) { tribu.sacar((o) => o.def === 'grano', this.semilla); Object.assign(l.dato!, { fase: 'sembrado', crece: 0.05, riego: 0 }); p.decir('Ahora, a esperar.', 4); this.avisa('huerto', `${p.def.nombre} ha sembrado el grano. Se recogerá en primavera.`); }
        tribu.terminar(p);
        return true;
      }
      case 'segar': {
        const l = aqui('huerto');
        if (l?.dato!.fase !== 'maduro') { tribu.terminar(p); return true; }
        const n = this.cosecha(l), sobra = tribu.dejar(Array.from({ length: Math.max(0, n - 12) }, () => cat.simple('grano', 'cereal-silvestre')));
        Object.assign(l.dato!, { fase: 'tierra', crece: 0, riego: 0 });
        practicar(p, 'recoger', 4);
        this.avisa('huerto', `La cosecha: ${n - sobra.length} puñados de grano.${sobra.length ? ' No cabía todo.' : ''}${this.tiene('granero') ? '' : ' Harán falta más sitios donde guardarlo.'}`);
        trae('grano', 'cereal-silvestre', 12);
        tribu.volverCon(p, t, '');
        return true;
      }
      case 'revisar': {
        const l = aqui('trampas'), n = l?.dato!.n ?? 0;
        if (l) l.dato!.n = 0;
        practicar(p, 'cazar', 0.6);
        trae('carne', 'carne', n * 3);
        tribu.volverCon(p, t, 'hoy no ha caído nada.');
        return true;
      }
      case 'sacar': {
        trae('piedra', tribu.w.azar() < 0.6 ? 'silex' : 'caliza', 4);
        practicar(p, 'piedra');
        tribu.volverCon(p, t, '');
        return true;
      }
    }
    return false;
  }
}
export interface Sitio { x: number; z: number; giro: number; cauce?: Cauce; metros?: number }
