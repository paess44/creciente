import type { AnimalDef, BiomaId, Costumbre, Epoca, MetaDef, Objeto, PersonaDef, PuebloDef, TareaMeta } from '../datos/tipos';
import { enUso } from '../datos/hitos';
import type { Exploracion } from '../mapa';
import { Caminos, largo } from '../mundo/caminos';
import { AFUERAS, type MundoGenerado } from '../mundo/generador';
import { crearAzar, hashTexto } from '../nucleo/azar';
import { limitar, normalizarAngulo } from '../nucleo/mates';
import type { Catalogo } from '../objetos/mochila';
import type { Reloj } from '../tiempo';
import { loMejor, SABE } from './caracter';
import type { SucesoIngenio } from './ingenio';
import type { Persona } from './persona';
import { COMIDA, type Tribu } from './tribu';

export type QueSalida = 'explorar' | 'cazar' | 'visitar' | 'mudarse';
/** Un grupo que va lejos. Mientras viaja no usa la física: sigue un camino calculado de antemano. */
export interface Salida {
  id: number;
  que: QueSalida;
  quienes: string[];
  /** Adónde van, dicho en claro: «Las Dunas». */
  nombre: string;
  ruta: [number, number][];
  /** Tramo de la ruta y metros andados en él. */
  tramo: number;
  en: number;
  fase: 'va' | 'alli' | 'vuelve';
  t: number;
  carga: Objeto[];
  /** Lo que contarán al volver. */
  notas: string[];
  animal?: string;
  pueblo?: string;
  /** Lo que ya se ha hecho en este encuentro. */
  hecho?: string[];
  /** Lo que se vuelve a levantar al mudarse. */
  casa?: { chozas: number; cestos: number; hoyos: number };
}
export interface Trato { trato: number; aprendido: boolean; invitado: boolean; ultima: number; llego: number; /** Cuántos son hoy. Si alguien se viene con vosotros, allí hay uno menos. */ gente?: number }
export interface SociedadGuardada {
  animo: number;
  meta: number;
  /** Tareas ya cumplidas de la meta en curso: lo logrado no se pierde por gastarlo. */
  logrado: number[];
  cuenta: Record<string, number>;
  pueblos: Record<string, Trato>;
  salidas: Salida[];
  climas: string[];
  reparto: Record<string, number>;
  diario: { dia: number; texto: string }[];
  bebes: { nombre: string; dia: number }[];
  ultima: { dia: number; fiesta: number; gente: number; hambre: number };
}
export const sociedadNueva = (dias: number): SociedadGuardada => ({
  animo: 55, meta: 0, logrado: [], cuenta: {}, pueblos: {}, salidas: [], climas: [], reparto: {}, diario: [], bebes: [], ultima: { dia: alba(dias), fiesta: -9, gente: dias, hambre: 0 },
});

export interface SucesoSociedad {
  que: 'sale' | 'vuelve' | 'encuentro' | 'meta' | 'gente' | 'triste' | 'descubre' | 'fiesta' | 'aviso' | 'nace' | 'muere' | 'achaque' | 'invento' | 'idea';
  titulo?: string;
  texto: string;
  salida?: Salida;
  /** Tan importante que un salto en el tiempo se para. */
  gran?: boolean;
}
export interface MundoSociedad {
  epoca: Epoca;
  gen: MundoGenerado;
  reloj: Reloj;
  tribu: Tribu;
  mapa: Exploracion;
  catalogo: Catalogo;
  suelo: (x: number, z: number) => number;
  /** Lugares ya descubiertos por la tribu. */
  vistos: () => string[];
  /** Descubre el lugar que haya en un punto y devuelve su nombre si es nuevo. */
  descubre: (x: number, z: number) => string | undefined;
  /** Hacia dónde se mira, para que nadie corra más de la cuenta delante de la cámara. */
  foco: () => { x: number; z: number };
  /** Carga troncos y rocas de un sitio lejano antes de acampar allí. */
  prepara?: (x: number, z: number) => void;
  limite: number;
  azar: () => number;
}

/** Gente que cabe por ahora: más, y los móviles sencillos lo notan. */
export const TOPE = 24;
const alba = (dias: number) => Math.floor(dias - 0.28);
const A_LA_VISTA = 260;
/** Metros por segundo: a la vista andan ligeros; si no se les mira, el camino se acorta. */
const PASO = { cerca: 5.5, lejos: 24 };
export const AMIGOS = 50;
export const comoVa = (t: number): string => (t >= 80 ? 'Como hermanos' : t >= AMIGOS ? 'Amigos' : t >= 25 ? 'Buen trato' : t > 0 ? 'Os conocéis poco' : 'Sin conocer');

export interface AccionEncuentro { id: 'hablar' | 'regalar' | 'cambiar' | 'aprender' | 'gente' | 'fiesta' | 'irse'; nombre: string; detalle: string; falta?: string }
export interface Presa { def: AnimalDef; x: number; z: number; lejos: number; suerte: number }

/** La vida de la tribu como grupo: metas, ánimo, quién llega y quién se va, salidas lejanas y trato con las demás tribus. */
export class Sociedad {
  readonly caminos: Caminos;
  alSuceso: (s: SucesoSociedad) => void = () => {};
  private sitios = new Map<string, { x: number; z: number }>();
  private repaso = 0;

  constructor(private w: MundoSociedad, readonly g: SociedadGuardada) {
    this.caminos = new Caminos(w.gen);
    Object.assign(w.tribu.reparto, g.reparto);
    g.reparto = w.tribu.reparto;
    // Quien ya no está en la tribu no puede seguir de viaje.
    for (const s of g.salidas) {
      s.quienes = s.quienes.filter((id) => this.persona(id));
      for (const p of this.de(s)) p.viaje = this.rumbo(s);
    }
    g.salidas = g.salidas.filter((s) => s.quienes.length);
    this.mejorar();
  }

  private persona(id: string): Persona | undefined {
    return this.w.tribu.personas.find((p) => p.def.id === id);
  }
  de(s: Salida): Persona[] {
    return s.quienes.flatMap((id) => this.persona(id) ?? []);
  }
  private contar(k: string, n = 1): void {
    this.g.cuenta[k] = (this.g.cuenta[k] ?? 0) + n;
  }
  apunta(texto: string): void {
    this.g.diario.unshift({ dia: Math.floor(this.w.reloj.dias), texto });
    this.g.diario.length = Math.min(this.g.diario.length, 40);
  }
  private di(s: SucesoSociedad, diario = true): void {
    if (diario) this.apunta(s.texto);
    this.alSuceso(s);
  }

  get casa(): { x: number; z: number } { return this.w.tribu.campamento; }

  // ── Cómo va la tribu ──
  get bocas(): number { return this.w.tribu.personas.length + this.g.bebes.length; }
  get diasComida(): number { return this.w.tribu.raciones() / (COMIDA * this.bocas); }
  sabe(c: Costumbre): boolean {
    return this.w.epoca.vecinos.pueblos.some((p) => p.ensena.id === c && this.g.pueblos[p.id]?.aprendido);
  }
  /** Lo aprendido de otros cambia cómo se vive. */
  private mejorar(): void {
    this.w.tribu.porChoza = this.sabe('abrigo') ? 4 : 3;
    this.w.tribu.rinde = this.sabe('fuego') ? 2 : 1;
  }
  /** Lo que sube y baja el ánimo ahora mismo. */
  factores(): { texto: string; n: number }[] {
    const { tribu, reloj } = this.w, r: { texto: string; n: number }[] = [];
    const c = this.diasComida;
    r.push(c >= 2 ? { texto: 'Hay comida guardada', n: 14 } : c >= 0.7 ? { texto: 'Comida para poco más de hoy', n: 0 } : { texto: 'Apenas queda comida', n: -26 });
    r.push(tribu.plazas >= this.bocas ? { texto: 'Hay techo para todos', n: 10 } : { texto: `Sin techo: ${this.bocas - tribu.plazas}`, n: -5 - 3 * Math.min(4, this.bocas - tribu.plazas) });
    if (!tribu.hoguera || tribu.hoguera.hasta < reloj.dias) r.push({ texto: 'El fuego está apagado', n: -10 });
    const f = reloj.dias - this.g.ultima.fiesta;
    if (f < 4) r.push({ texto: 'Aún se habla de la fiesta', n: Math.round(24 * (1 - f / 4)) });
    const a = this.amigos;
    if (a) r.push({ texto: a > 1 ? `${a} tribus amigas` : 'Una tribu amiga', n: 4 * a });
    const i = Object.keys(tribu.ingenio.g.hechos).length;
    if (i) r.push({ texto: 'Lo que han inventado', n: Math.min(10, 2 * i) });
    if (this.g.meta) r.push({ texto: 'Lo conseguido hasta ahora', n: 2 * this.g.meta });
    return r;
  }
  private get haciaDonde(): number {
    return limitar(50 + this.factores().reduce((s, f) => s + f.n, 0), 0, 100);
  }
  /** Por qué no viene más gente, o null si puede venir. */
  frena(): string | null {
    if (this.bocas >= TOPE) return 'Ya sois todos los que caben';
    if (this.w.tribu.plazas <= this.bocas) return 'Falta techo: levanta otra choza';
    if (this.diasComida < 1.2) return 'Falta comida guardada';
    if (this.g.animo < 52) return 'El ánimo está bajo';
    return null;
  }

  // ── Metas ──
  get meta(): MetaDef | undefined { return this.w.epoca.vecinos.metas[this.g.meta]; }
  valor(que: TareaMeta): number {
    const { tribu } = this.w, { cuenta } = this.g;
    switch (que) {
      case 'comida': return this.diasComida;
      case 'lena': return tribu.hay('rama');
      case 'chozas': return tribu.chozas().length;
      case 'hoyos': return tribu.almacenes.filter((l) => l.tipo === 'hoyo').length;
      case 'gente': return this.bocas;
      case 'parajes': return this.w.vistos().length;
      case 'conocidos': return Object.values(this.g.pueblos).filter((p) => p.trato > 0).length;
      case 'amigos': return this.amigos;
      case 'sabe': return Object.values(this.g.pueblos).filter((p) => p.aprendido).length;
      case 'climas': return this.g.climas.length;
      default: return cuenta[que] ?? 0;
    }
  }
  get amigos(): number { return Object.values(this.g.pueblos).filter((p) => p.trato >= AMIGOS).length; }
  tareas(): { texto: string; hay: number; n: number; hecha: boolean }[] {
    return this.meta?.tareas.map((t, i) => ({ texto: t.texto, n: t.n, hay: Math.min(t.n, this.valor(t.que)), hecha: this.g.logrado.includes(i) })) ?? [];
  }
  private revisarMeta(): void {
    const m = this.meta;
    if (!m) return;
    m.tareas.forEach((t, i) => { if (!this.g.logrado.includes(i) && this.valor(t.que) >= t.n) this.g.logrado.push(i); });
    if (this.g.logrado.length < m.tareas.length) return;
    this.g.meta++;
    this.g.logrado = [];
    this.g.animo = Math.min(100, this.g.animo + (m.premio.animo ?? 0));
    const llegan = m.premio.gente ? this.llegar(m.premio.gente) : [];
    this.di({ que: 'meta', titulo: m.nombre, gran: true, texto: m.premio.texto + (llegan.length ? ` Se ${llegan.length > 1 ? 'unen' : 'une'} ${lista(llegan.map((p) => p.def.nombre))}, ${this.venidos}.` : '') });
  }

  // ── Quién llega y quién se va ──
  private nombreLibre(): string {
    const usados = new Set([...this.w.tribu.personas.map((p) => p.def.nombre), ...this.g.bebes.map((b) => b.nombre)]);
    const libres = this.w.epoca.vecinos.nombres.filter((n) => !usados.has(n));
    return libres[Math.floor(this.w.azar() * libres.length)] ?? `Otro ${this.g.cuenta.nuevos ?? 1}`;
  }
  private inventar(anios: number, nombre = this.nombreLibre(), de?: string): PersonaDef {
    this.contar('nuevos');
    return { ...inventarPersona(this.w.epoca, `n${this.g.cuenta.nuevos}`, nombre, anios, this.w.azar), ...(de ? { de } : {}) };
  }
  /** Cuántos son hoy en otra tribu. */
  gente(id: string): number { return this.g.pueblos[id]?.gente ?? this.pueblo(id).cuantos; }
  private mover(id: string, n: number): void { const t = this.trato(id); t.gente = Math.max(0, this.gente(id) + n); }
  /** De qué tribu podría venir alguien o adónde se iría: primero los amigos, después los más cercanos. Nadie sale de la nada. */
  private vecina(viene: boolean): PuebloDef | undefined {
    const c = this.casa;
    return this.w.epoca.vecinos.pueblos.filter((p) => !viene || this.gente(p.id) > 7).map((p) => ({ p, n: Math.hypot(p.x - c.x, p.z - c.z) / 1000 - (this.g.pueblos[p.id]?.trato ?? 0) / 14 + this.w.azar() * 2 })).sort((a, b) => a.n - b.n)[0]?.p;
  }
  private deDonde(p: PuebloDef): string { return this.conoce(p.id) ? `de ${p.nombre.charAt(0).toLowerCase()}${p.nombre.slice(1)}` : `de una tribu que no conocéis, hacia ${this.w.tribu.haciaDe(p)}`; }
  private venidos = '';
  private llegar(n: number): Persona[] {
    this.venidos = '';
    const { tribu, azar } = this.w, r: Persona[] = [];
    const g = azar() * 6.28;
    for (let i = 0; i < n && this.bocas < TOPE; i++) {
      const c = tribu.campamento, v = this.vecina(true);
      if (!v) break;
      this.mover(v.id, -1);
      this.venidos = this.deDonde(v);
      const d = 34 - i * 2;
      r.push(tribu.sumar(this.inventar(16 + Math.floor(azar() * 30), undefined, v.id), c.x + Math.sin(g + i * 0.05) * d, c.z + Math.cos(g + i * 0.05) * d));
    }
    if (r.length) this.g.ultima.gente = this.w.reloj.dias;
    return r;
  }

  /** Lo que pasa una vez al día, al clarear. */
  private amanece(): void {
    const { tribu, azar, reloj, epoca, catalogo } = this.w, { g } = this;
    const c = tribu.campamento;
    const anio = reloj.def.diasPorAnio;
    // Las criaturas van a cuestas hasta los dos años.
    for (const b of g.bebes.filter((q) => reloj.dias - q.dia > anio * 2)) {
      g.bebes.splice(g.bebes.indexOf(b), 1);
      const p = tribu.sumar(this.inventar(2, b.nombre), c.x + 2, c.z + 2);
      this.di({ que: 'gente', texto: `${p.def.nombre} ya anda y no hay quien le siga.` });
    }
    for (const p of tribu.personas) if (p.cumplir(reloj.dias, anio) && p.anios === 13) this.di({ que: 'gente', texto: `${p.def.nombre} ya tiene edad de trabajar con los mayores.` });
    this.fuerzas();
    for (const p of epoca.vecinos.pueblos) {
      // Las demás tribus también tienen criaturas y también entierran a su gente.
      const n = this.gente(p.id);
      if (n > 3 && n < p.cuantos * 1.25 && azar() < n * 0.0032) this.mover(p.id, 1);
      else if (n > 3 && azar() < n * 0.002) this.mover(p.id, -1);
    }
    if (this.sabe('pesca') && tribu.orilla(c.x, c.z)) {
      const n = 4 + Math.floor(azar() * 4);
      const cabe = n - tribu.dejar(Array.from({ length: n }, () => catalogo.simple('pescado', 'pescado'))).length;
      if (cabe) this.di({ que: 'aviso', texto: `Las nasas traen ${cabe} peces.` }, false);
    }
    for (const p of epoca.vecinos.pueblos) if ((g.pueblos[p.id]?.trato ?? 0) >= AMIGOS && azar() < 0.18) {
      const s = p.sobra[Math.floor(azar() * p.sobra.length)];
      tribu.dejar(Array.from({ length: 4 }, () => catalogo.simple(s.objeto, s.material)));
      this.di({ que: 'gente', texto: `${p.nombre} os manda un regalo: ${catalogo.objetos.get(s.objeto)!.nombre.toLowerCase()}.` });
      break;
    }
    // Si nadie lo manda y no caben, a los tres días levantan otra choza por su cuenta.
    const { cuenta } = g;
    cuenta.sinTecho = tribu.plazas <= this.bocas && this.bocas < TOPE ? (cuenta.sinTecho ?? 0) + 1 : 0;
    if (cuenta.sinTecho >= 3 && !tribu.obra && !tribu.ingenio.g.quiere && !tribu.levantar('choza')) { cuenta.sinTecho = 0; this.di({ que: 'aviso', texto: 'No cabían bien y se han puesto a levantar otra choza.' }); }
    // Con hambre o sin ánimo durante dos días, alguien se va.
    if (this.diasComida < 0.3 || g.animo < 24) g.ultima.hambre++; else g.ultima.hambre = 0;
    if (g.ultima.hambre >= 2 && tribu.personas.length > 8) {
      const p = [...tribu.personas].reverse().find((q) => !q.def.tu && !q.menor && tribu.disponible(q));
      if (p) {
        g.ultima.hambre = 0;
        const v = this.vecina(false);
        if (v) this.mover(v.id, 1);
        tribu.quitar(p);
        this.di({ que: 'triste', gran: true, titulo: `${p.def.nombre} se va`, texto: `Se marcha con ${v ? (this.conoce(v.id) ? `${v.nombre.charAt(0).toLowerCase()}${v.nombre.slice(1)}` : `otra gente, hacia ${tribu.haciaDe(v)}`) : 'otra gente'}. ${this.diasComida < 0.5 ? 'Aquí no había qué comer.' : 'Aquí ya no estaba a gusto.'}` });
      }
      return;
    }
    if (this.frena()) return;
    const espera = Math.min(6, reloj.dias - g.ultima.gente);
    const quien = tribu.personas.filter((p) => p.anios > 17 && p.anios < 44 && !p.viaje && !p.achaque);
    if (g.bebes.length < 3 && quien.length > 1 && azar() < 0.01 * quien.length * (0.4 + espera * 0.3)) {
      const nombre = this.nombreLibre(), de = quien[Math.floor(azar() * quien.length)];
      g.bebes.push({ nombre, dia: reloj.dias });
      g.ultima.gente = reloj.dias;
      this.di({ que: 'nace', gran: true, titulo: `Ha nacido ${nombre}`, texto: `Ha nacido ${nombre}, de la familia de ${de.def.nombre}. Durante un tiempo irá a cuestas.` });
    } else if (azar() < 0.07 + espera * 0.035) {
      const r = this.llegar(tribu.plazas - this.bocas > 1 && azar() < 0.4 ? 2 : 1);
      if (r.length) this.di({ que: 'gente', titulo: r.length > 1 ? 'Llega gente' : `Llega ${r[0].def.nombre}`, texto: `${lista(r.map((p) => p.def.nombre))} ${r.length > 1 ? 'vienen' : 'viene'} ${this.venidos}. ${r.length > 1 ? 'Piden' : 'Pide'} quedarse: aquí hay sitio y hay comida.` });
    }
  }
  /** A quien le pesan los años le fallan las fuerzas unos días antes. Nadie se va sin aviso. */
  private fuerzas(): void {
    const { tribu, azar, reloj } = this.w;
    for (const p of [...tribu.personas]) {
      if (p.def.tu || p === tribu.dentro) continue;
      if (!p.achaque) {
        const a = Math.max(0, p.anios - 50) / 26;
        if (a && azar() < a * a * 0.045) {
          p.achaque = { de: 'edad', dia: reloj.dias, fin: reloj.dias + 2 + azar() * 3 };
          if (!p.viaje) tribu.liberar(p);
          this.di({ que: 'achaque', gran: true, titulo: `A ${p.def.nombre} le faltan fuerzas`, texto: `Tiene ${p.anios} años y le cuesta levantarse. Pasa el día junto al fuego, contando cosas. Puede que no le quede mucho.` });
        }
      } else if (reloj.dias >= p.achaque.fin && !p.viaje) {
        if (p.achaque.de === 'fiebre' && azar() > 0.4) { p.achaque = null; p.cuerpo.salud = 60; this.di({ que: 'gente', titulo: `${p.def.nombre} se levanta`, texto: 'La fiebre ha pasado. Pide algo de comer.' }); continue; }
        this.despedir(p);
      }
    }
  }
  /** Muere alguien: la tribu se junta, le entierra y le recuerda. */
  private despedir(p: Persona): void {
    const { tribu, reloj } = this.w, dia = Math.floor(reloj.dias) + 1, m = loMejor(p), n = p.def.nombre;
    const recuerdo = p.recuerdos.filter((q) => q.gusto > 0).pop()?.texto;
    tribu.quitar(p);
    tribu.enterrar(p);
    for (const q of tribu.personas) { q.acordarse(dia, `Murió ${n}.`, -1); if (!q.viaje && tribu.disponible(q)) q.decir(n + '…', 4); }
    this.g.animo = Math.max(0, this.g.animo - 12);
    this.contar('muertes');
    this.di({ que: 'muere', gran: true, titulo: `Ha muerto ${n}`, texto: `Tenía ${p.anios} años. Le entierran cerca de casa, con las piernas encogidas, y se quedan un rato en silencio. Nadie ${SABE[m].replace(/^la /, '')} como ${n}.${recuerdo ? ` Aún se cuenta: «${recuerdo}»` : ''}` });
  }
  /** Lo que se le ocurre a alguien, lo que sale mal y lo que funciona, contado a todos. */
  invento(s: SucesoIngenio): void {
    if (s.que === 'idea') { this.alSuceso({ que: 'idea', texto: s.texto }); return; }
    if (s.que === 'aviso') { this.di({ que: 'aviso', texto: s.texto }); return; }
    if (s.que === 'logra') { this.contar('inventos'); this.g.animo = Math.min(100, this.g.animo + 6); }
    this.di({ que: 'invento', gran: s.que === 'logra', titulo: s.que === 'logra' ? `Lo han conseguido: ${s.invento.nombre.toLowerCase()}` : s.que === 'falla' ? 'No ha salido' : undefined, texto: s.texto });
  }

  // ── Otras tribus ──
  pueblo(id: string): PuebloDef { return this.w.epoca.vecinos.pueblos.find((p) => p.id === id)!; }
  trato(id: string): Trato {
    return (this.g.pueblos[id] ??= { trato: 0, aprendido: false, invitado: false, ultima: -9, llego: -9 });
  }
  conoce(id: string): boolean { return (this.g.pueblos[id]?.trato ?? 0) > 0; }
  /** Dónde acampan: el sitio más llano y seco cerca de su punto en el mapa. */
  sitio(id: string): { x: number; z: number } {
    let s = this.sitios.get(id);
    if (s) return s;
    const p = this.pueblo(id), { gen, suelo } = this.w, ag = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
    let nota = Infinity;
    s = { x: p.x, z: p.z };
    for (let a = -160; a <= 160; a += 40) for (let b = -160; b <= 160; b += 40) {
      const x = p.x + a, z = p.z + b;
      let min = Infinity, max = -Infinity;
      for (let k = 0; k < 8; k++) {
        const px = x + Math.sin(k * 0.785) * 11, pz = z + Math.cos(k * 0.785) * 11, h = suelo(px, pz);
        min = Math.min(min, h);
        max = Math.max(max, gen.agua(px, pz, ag).nivel > h - 0.4 ? 1e6 : h);
      }
      const n = max - min + Math.hypot(a, b) * 0.01;
      if (n < nota) { nota = n; s = { x, z }; }
    }
    this.sitios.set(id, s);
    return s;
  }
  private subir(id: string, n: number): void {
    const t = this.trato(id), antes = t.trato;
    t.trato = Math.min(100, t.trato + n);
    if (antes < AMIGOS && t.trato >= AMIGOS) this.di({ que: 'gente', titulo: 'Ya sois amigos', texto: `${this.pueblo(id).nombre} os llama amigos. Si no os falta sitio, alguien querrá venirse.` });
  }
  /** Lo que vale algo para una tribu: lo que les falta, el doble; lo raro, más. */
  valorDe(o: Objeto, id: string): number {
    const raro = o.piezas[0].material === 'obsidiana' || o.def === 'concha' || o.def === 'betun' || o.def === 'piel';
    return (raro ? 3 : o.def === 'lena' || o.def === 'carne-asada' || o.def === 'torta' ? 2 : 1) * (this.pueblo(id).falta.includes(o.def) ? 2 : 1);
  }
  /** Lo que se llevaría a una visita: primero lo que allí falta, y solo lo que aquí sobra. */
  presentes(id: string, personas: number): Objeto[] {
    const { tribu } = this.w, todo = tribu.almacenes.flatMap((l) => l.guarda!);
    const quedan = new Map<string, number>();
    for (const o of todo) quedan.set(o.def, (quedan.get(o.def) ?? 0) + 1);
    const minimo = (def: string) => (def === 'rama' || def === 'lena' ? 14 : def === 'fibra' ? 4 : def === 'piedra' ? 2 : 0);
    const comida = tribu.raciones() - COMIDA * this.bocas;
    let come = 0;
    return [...todo].sort((a, b) => this.valorDe(b, id) - this.valorDe(a, id)).filter((o) => {
      const r = tribu.racion(o);
      if (quedan.get(o.def)! <= minimo(o.def) || (r && (come + r > comida)) || o.def === 'carne' || o.def === 'pescado') return false;
      quedan.set(o.def, quedan.get(o.def)! - 1);
      come += r;
      return true;
    }).slice(0, Math.min(16, personas * 4));
  }

  acciones(s: Salida): AccionEncuentro[] {
    const p = this.pueblo(s.pueblo!), t = this.trato(p.id), h = s.hecho ?? [], r: AccionEncuentro[] = [];
    const nombres = (l: Objeto[]) => resumen(l, this.w.catalogo);
    if (!h.includes('hablar')) r.push({ id: 'hablar', nombre: 'Sentarse a hablar', detalle: 'Señas, risas y paciencia' });
    if (!h.includes('regalar')) r.push({ id: 'regalar', nombre: 'Hacer un regalo', detalle: s.carga.length ? `La mitad de lo que lleváis: ${nombres(this.mitad(s))}` : 'Algo que les falte', falta: s.carga.length ? undefined : 'Habéis venido con las manos vacías' });
    if (!h.includes('cambiar')) r.push({ id: 'cambiar', nombre: 'Cambiar cosas', detalle: s.carga.length ? `Dais ${nombres(s.carga)}` : `Tienen ${p.sobra.map((q) => this.w.catalogo.objetos.get(q.objeto)!.nombre.toLowerCase()).join(' y ')}`, falta: s.carga.length ? undefined : 'No queda nada que ofrecer' });
    if (!t.aprendido) r.push({ id: 'aprender', nombre: `Aprender: ${p.ensena.nombre}`, detalle: p.ensena.efecto, falta: t.trato < 30 ? 'Aún no hay confianza para eso' : undefined });
    if (t.trato >= 30 && !t.invitado) r.push({ id: 'fiesta', nombre: 'Invitar a vuestra fiesta', detalle: 'Vendrán la próxima vez que celebréis algo', falta: t.trato < 40 ? 'Con algo más de confianza vendrían' : undefined });
    if (t.trato >= AMIGOS && !h.includes('gente')) {
      const no = this.bocas >= TOPE ? 'Ya sois todos los que caben' : this.w.tribu.plazas <= this.bocas ? 'No hay techo para nadie más' : this.gente(p.id) < 8 ? 'Allí también son pocos' : this.w.reloj.dias - t.llego < 4 ? 'Hace poco que se vino alguien' : undefined;
      r.push({ id: 'gente', nombre: 'Que alguien se venga', detalle: 'Unir familias une tribus', falta: no });
    }
    r.push({ id: 'irse', nombre: 'Despedirse', detalle: 'Volver a casa' });
    return r;
  }
  private mitad(s: Salida): Objeto[] { return s.carga.slice(0, Math.ceil(s.carga.length / 2)); }

  /** Hace algo en un encuentro. Devuelve lo que pasa, contado en una frase. */
  hacer(s: Salida, id: AccionEncuentro['id']): string {
    const a = this.acciones(s).find((q) => q.id === id);
    if (!a || a.falta) return a?.falta ?? '';
    const p = this.pueblo(s.pueblo!), t = this.trato(p.id), { catalogo, azar } = this.w;
    (s.hecho ??= []).push(id);
    s.t = 0;
    if (id === 'hablar') {
      this.subir(p.id, 9);
      return ['Os contáis de dónde venís dibujando en el suelo.', 'Alguien imita a un uro y os reís todos.', 'Habláis distinto, pero el hambre y el frío se dicen igual.'][Math.floor(azar() * 3)];
    }
    if (id === 'regalar') {
      const da = s.carga.splice(0, Math.ceil(s.carga.length / 2));
      const v = da.reduce((n, o) => n + this.valorDe(o, p.id), 0);
      this.subir(p.id, 8 + Math.min(18, v));
      this.contar('trueques');
      return `Les dais ${resumen(da, catalogo)}. ${da.some((o) => p.falta.includes(o.def)) ? 'Justo lo que les hacía falta.' : 'Lo agradecen, aunque buscaban otra cosa.'}`;
    }
    if (id === 'cambiar') {
      const da = s.carga.splice(0);
      let v = da.reduce((n, o) => n + this.valorDe(o, p.id), 0);
      const recibe: Objeto[] = [];
      const deja = p.sobra.map((q) => ({ ...q }));
      for (let i = 0; v > 0 && deja.some((q) => q.cuantos > 0) && recibe.length < 20; i++) {
        const q = deja[i % deja.length];
        if (q.cuantos-- <= 0) continue;
        const o = catalogo.simple(q.objeto, q.material);
        recibe.push(o);
        v -= o.piezas[0].material === 'obsidiana' || ['concha', 'betun', 'piel'].includes(o.def) ? 3 : ['lena', 'carne-asada'].includes(o.def) ? 2 : 1;
      }
      s.carga.push(...recibe);
      this.subir(p.id, 7);
      this.contar('trueques');
      return `Dais ${resumen(da, catalogo)} y os lleváis ${resumen(recibe, catalogo)}.`;
    }
    if (id === 'aprender') {
      t.aprendido = true;
      this.mejorar();
      this.subir(p.id, 4);
      s.notas.push(`Han aprendido algo nuevo: ${p.ensena.nombre.toLowerCase()}. ${p.ensena.efecto}`);
      return `${p.ensena.texto} ${p.ensena.efecto}`;
    }
    if (id === 'fiesta') {
      t.invitado = true;
      return 'Dicen que sí. Cuando vean dos humos juntos, irán.';
    }
    if (id === 'gente') {
      t.llego = this.w.reloj.dias;
      const n = this.w.tribu.plazas - this.bocas > 1 && azar() < 0.4 ? 2 : 1, q: string[] = [];
      for (let i = 0; i < n && this.bocas < TOPE; i++) {
        const def = this.inventar(17 + Math.floor(azar() * 18), undefined, p.id);
        this.mover(p.id, -1);
        const c = this.w.tribu.campamento;
        // Sale ya con el grupo y llega con él.
        const nueva = this.w.tribu.sumar(def, c.x, c.z);
        const d = this.donde(s);
        Object.assign(nueva.e, { x: d.x, z: d.z, y: this.w.suelo(d.x, d.z) });
        nueva.recordar();
        nueva.tarea = null;
        nueva.viaje = this.rumbo(s);
        s.quienes.push(def.id);
        q.push(def.nombre);
      }
      this.g.ultima.gente = this.w.reloj.dias;
      s.notas.push(`${lista(q)} se ${q.length > 1 ? 'vienen' : 'viene'} a vivir con vosotros.`);
      return `${lista(q)} ${q.length > 1 ? 'recogen' : 'recoge'} sus cosas y se ${q.length > 1 ? 'ponen' : 'pone'} a vuestro lado.`;
    }
    this.volver(s);
    return 'Os acompañan un trecho y se quedan mirando hasta que no se os ve.';
  }

  /** Por qué no se puede celebrar nada ahora. */
  pegaFiesta(): string | null {
    const { tribu, reloj } = this.w;
    if (tribu.fiesta > reloj.dias) return 'Ya estáis de fiesta';
    if (reloj.dias - this.g.ultima.fiesta < 2) return 'La última está muy reciente';
    if (!tribu.hoguera || !(tribu.hoguera.hasta > reloj.dias)) return 'El fuego está apagado';
    const r = Math.ceil(this.bocas * 1.5) - tribu.raciones();
    return r > 0 ? `Falta comida: ${r} raciones` : null;
  }
  get invitados(): PuebloDef[] {
    return this.w.epoca.vecinos.pueblos.filter((p) => this.g.pueblos[p.id]?.invitado);
  }
  /** Tribus que están ahora de visita. */
  visitas: string[] = [];
  celebrar(): string | null {
    const no = this.pegaFiesta();
    if (no) return no;
    const { tribu, reloj } = this.w, v = this.invitados;
    tribu.gastar(this.bocas);
    for (const p of tribu.personas) if (!p.viaje) p.cuerpo.comida = 100;
    tribu.festejar(0.1);
    this.visitas = v.map((p) => p.id);
    this.g.ultima.fiesta = reloj.dias;
    this.g.animo = Math.min(100, this.g.animo + 12);
    this.contar('fiestas');
    this.g.cuenta.encuentro = Math.max(this.g.cuenta.encuentro ?? 0, v.length);
    for (const p of v) { this.trato(p.id).invitado = false; this.subir(p.id, 14); }
    this.di({ que: 'fiesta', titulo: v.length ? 'Fiesta con invitados' : 'Noche de fiesta', texto: v.length ? `${v.length > 1 ? 'Han' : 'Ha'} venido ${lista(v.map((p) => `la ${p.nombre.slice(3)}`))}. Hay comida, golpes de palo contra palo y mucho que contar.` : 'Se come de lo mejor que hay y se baila alrededor del fuego.' });
    return null;
  }

  // ── Salidas ──
  /** Lo que se cuenta de los sitios que nadie ha visto todavía, primero lo más cercano. */
  rumores(): { id: string; texto: string; x: number; z: number; lejos: number; pueblo?: string }[] {
    const c = this.w.tribu.campamento, v = this.w.epoca.vecinos;
    const r: { id: string; texto: string; x: number; z: number; pueblo?: string }[] = this.w.epoca.mundo.hitos.filter((h) => !this.w.vistos().includes(h.id) && enUso(h, this.w.epoca, this.w.reloj)).map((h) => ({ id: h.id, texto: v.rumores[h.id], x: h.x, z: h.z }));
    for (const p of v.pueblos) if (!this.conoce(p.id)) r.push({ id: p.id, texto: p.rumor, ...this.sitio(p.id), pueblo: p.id });
    return r.map((q) => ({ ...q, lejos: Math.hypot(q.x - c.x, q.z - c.z) })).sort((a, b) => a.lejos - b.lejos);
  }
  /** Quién podría ir, primero quien esté más fresco. */
  candidatos(): Persona[] {
    return this.w.tribu.personas.filter((p) => !p.menor && this.w.tribu.disponible(p)).sort((a, b) => a.cansancio - b.cansancio);
  }
  /** Animales que se podrían cazar en grupo cerca de casa, y con qué suerte. */
  presas(personas: number): Presa[] {
    const { epoca, gen, tribu } = this.w, c = tribu.campamento, r: Presa[] = [], ag = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
    const sitios: { x: number; z: number; d: number; b: BiomaId }[] = [];
    for (let d = 260; d <= 1500; d += 310) for (let k = 0; k < 10; k++) {
      const g = k * 0.628 + d, x = c.x + Math.sin(g) * d, z = c.z + Math.cos(g) * d;
      if (Math.max(Math.abs(x), Math.abs(z)) < this.w.limite - 100 && gen.agua(x, z, ag).nivel < gen.altura(x, z) - 0.4) sitios.push({ x, z, d, b: gen.biomaDominante(x, z) });
    }
    for (const def of epoca.animales) {
      if (def.caracter === 'caza' || def.forma.alto < 0.5) continue;
      const s = sitios.filter((q) => (def.densidad[q.b] ?? 0) > 0.6).sort((a, b) => a.d - b.d)[0];
      if (s) r.push({ def, x: s.x, z: s.z, lejos: s.d, suerte: this.suerte(def, personas) });
    }
    return r.sort((a, b) => b.suerte - a.suerte).slice(0, 5);
  }
  private suerte(def: AnimalDef, n: number): number {
    const lanzas = this.w.tribu.almacenes.reduce((k, l) => k + l.guarda!.filter((o) => o.def === 'lanza').length, 0) + this.w.tribu.personas.reduce((k, p) => k + (p.inv.carga.some((o) => o.def === 'lanza') ? 1 : 0), 0);
    return limitar(0.36 + 0.09 * n + 0.05 * Math.min(lanzas, n) + (this.sabe('caza') ? 0.18 : 0) - (def.vida > 120 ? 0.3 : def.caracter === 'embiste' ? 0.2 : def.correr > 12 ? 0.12 : 0.04), 0.08, 0.95);
  }

  /** Manda a un grupo. Devuelve por qué no, o la salida. */
  salir(que: QueSalida, ids: string[], a: { x: number; z: number; nombre: string; animal?: string; pueblo?: string }): Salida | string {
    const { tribu, limite } = this.w, c = tribu.campamento;
    const van = ids.flatMap((id) => this.persona(id) ?? []);
    if (que === 'mudarse') {
      if (tribu.personas.some((p) => p.viaje)) return 'Espera a que vuelva todo el mundo.';
      if (Math.hypot(a.x - c.x, a.z - c.z) < 200) return 'Eso está aquí al lado.';
      if (tribu.esNoche) return 'De noche no se levanta un campamento.';
    } else {
      if (!van.length) return 'Elige quién va.';
      const no = van.find((p) => !tribu.disponible(p));
      if (no) return `${no.def.nombre} no puede ir ahora.`;
      if (tribu.personas.filter((p) => !p.viaje && !p.menor).length - van.length < 3) return 'Alguien tiene que cuidar del fuego: deja al menos a tres.';
      if (this.g.salidas.length >= 3) return 'Ya hay tres grupos fuera.';
    }
    if (Math.max(Math.abs(a.x), Math.abs(a.z)) > limite - 40) return 'Más allá no conocemos nada.';
    const ruta = this.caminos.buscar(c.x, c.z, a.x, a.z);
    if (!ruta) return 'No hay por dónde llegar andando.';
    const s: Salida = { id: 1 + Math.max(0, ...this.g.salidas.map((q) => q.id), this.g.cuenta.sale ?? 0), que, quienes: van.map((p) => p.def.id), nombre: a.nombre, ruta, tramo: 0, en: 0, fase: 'va', t: 0, carga: [], notas: [], animal: a.animal, pueblo: a.pueblo };
    this.g.cuenta.sale = s.id;
    if (que === 'visitar') {
      const lleva = new Set(this.presentes(a.pueblo!, van.length));
      s.carga = tribu.sacar((o) => lleva.has(o), 99);
    }
    if (que === 'mudarse') { const d = tribu.desmontar(); s.carga = d.carga; s.casa = d; }
    for (const p of van) {
      tribu.liberar(p);
      if (p.brazos.length) tribu.dejar(p.brazos.splice(0));
      p.viaje = this.rumbo(s);
      p.dormida = false;
    }
    this.g.salidas.push(s);
    this.di({ que: 'sale', texto: que === 'mudarse' ? 'La tribu levanta el campamento.' : `${lista(van.map((p) => p.def.nombre))} ${van.length > 1 ? 'salen' : 'sale'} ${que === 'cazar' ? 'de caza' : que === 'visitar' ? 'a ver a otra gente' : 'a explorar'}.`, salida: s });
    return s;
  }
  private rumbo(s: Salida): string {
    if (s.fase === 'vuelve') return 'De vuelta a casa';
    return s.que === 'cazar' ? `De caza: ${s.nombre}` : s.que === 'visitar' ? `A ver a ${s.nombre.charAt(0).toLowerCase()}${s.nombre.slice(1)}` : s.que === 'mudarse' ? 'Camino del campamento nuevo' : `De camino: ${s.nombre}`;
  }
  /** Segundos que faltan para llegar, a ojo. */
  falta(s: Salida): number {
    return (largo(s.ruta) - s.ruta.slice(1, s.tramo + 1).reduce((n, p, i) => n + Math.hypot(p[0] - s.ruta[i][0], p[1] - s.ruta[i][1]), 0) - s.en) / PASO.lejos;
  }
  donde(s: Salida): { x: number; z: number; rumbo: number } {
    const a = s.ruta[Math.min(s.tramo, s.ruta.length - 1)], b = s.ruta[Math.min(s.tramo + 1, s.ruta.length - 1)];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = Math.min(1, s.en / d);
    return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, rumbo: Math.atan2(b[0] - a[0], b[1] - a[1]) };
  }
  private cambiarRuta(s: Salida, ruta: [number, number][]): void {
    Object.assign(s, { ruta, tramo: 0, en: 0 });
  }
  volver(s: Salida): void {
    const d = this.donde(s), c = this.w.tribu.campamento;
    s.fase = 'vuelve';
    s.t = 0;
    this.cambiarRuta(s, this.caminos.buscar(d.x, d.z, c.x, c.z) ?? [...s.ruta].reverse());
    for (const p of this.de(s)) p.viaje = this.rumbo(s);
  }
  /** Alguien deja el grupo porque se le pasa a manejar. */
  soltar(p: Persona): void {
    p.viaje = null;
    p.dormida = false;
    for (const s of [...this.g.salidas]) {
      s.quienes = s.quienes.filter((id) => id !== p.def.id);
      if (!s.quienes.length) this.acabar(s);
    }
  }

  /** Alguien ha entrado a pie en el campamento de otra tribu. */
  saludar(x: number, z: number): void {
    for (const p of this.w.epoca.vecinos.pueblos) {
      const q = this.sitio(p.id), t = this.trato(p.id);
      if (Math.hypot(q.x - x, q.z - z) > 15 || this.w.reloj.dias - t.ultima < 1) continue;
      const nuevo = t.trato === 0;
      t.ultima = this.w.reloj.dias;
      this.subir(p.id, nuevo ? 14 : 5);
      this.di({ que: 'gente', titulo: p.nombre, texto: nuevo ? `${p.saludo} ${p.texto}` : 'Te hacen sitio junto al fuego.' });
    }
  }
  /** Quien se ha quedado lejos y sin nada que hacer vuelve a casa por su camino. */
  private recoger(): void {
    const c = this.w.tribu.campamento;
    const sueltos = this.w.tribu.personas.filter((p) => p !== this.w.tribu.dentro && !p.viaje && !p.tarea?.pedida && Math.hypot(p.e.x - c.x, p.e.z - c.z) > 300);
    for (const p of sueltos) {
      const ruta = this.caminos.buscar(p.e.x, p.e.z, c.x, c.z);
      if (!ruta) continue;
      const s: Salida = { id: (this.g.cuenta.sale = (this.g.cuenta.sale ?? 0) + 1), que: 'explorar', quienes: [p.def.id], nombre: 'de vuelta', ruta, tramo: 0, en: 0, fase: 'vuelve', t: 0, carga: p.brazos.splice(0), notas: [] };
      this.w.tribu.liberar(p);
      p.viaje = this.rumbo(s);
      this.g.salidas.push(s);
    }
  }

  /** En un salto nadie mira: los grupos van por el camino corto. */
  sinMirar = false;
  paso(dt: number): void {
    const { reloj, tribu } = this.w, { g } = this;
    for (const s of [...g.salidas]) this.avanzar(s, dt);
    if (this.visitas.length && tribu.fiesta < reloj.dias) this.visitas = [];
    g.animo += (this.haciaDonde - g.animo) * (1 - Math.exp(-(dt * 1200) / this.w.reloj.def.segundosPorDia / 700));
    if (alba(reloj.dias) !== g.ultima.dia) { g.ultima.dia = alba(reloj.dias); this.amanece(); }
    if ((this.repaso -= dt) < 0) { this.repaso = 1; this.revisarMeta(); this.recoger(); }
  }

  private avanzar(s: Salida, dt: number): void {
    const { tribu, foco, mapa, suelo } = this.w, van = this.de(s);
    for (const p of van) p.recordar();
    s.t += dt;
    const d = this.donde(s), f = foco(), visto = !this.sinMirar && Math.hypot(f.x - d.x, f.z - d.z) < A_LA_VISTA;
    if (s.fase === 'alli') {
      this.formar(s, van, dt, visto, 0);
      this.alli(s);
      return;
    }
    const acampa = tribu.esNoche && this.falta(s) * PASO.lejos > 500;
    if (acampa) {
      for (const p of van) p.dormida = true;
      this.formar(s, van, dt, visto, 0);
      return;
    }
    for (const p of van) p.dormida = false;
    const v = (visto ? PASO.cerca : PASO.lejos) * (s.que === 'mudarse' ? 0.8 : 1);
    s.en += v * dt;
    for (;;) {
      const a = s.ruta[s.tramo], b = s.ruta[s.tramo + 1];
      if (!b) break;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (s.en < l) break;
      s.en -= l;
      s.tramo++;
      const h = suelo(b[0], b[1]);
      mapa.ver(b[0], b[1], 190 + limitar(h, 0, 300) * 0.8);
      this.pisa(b[0], b[1]);
      const nuevo = this.w.descubre(b[0], b[1]);
      if (nuevo) {
        s.notas.push(`Han descubierto ${nuevo}.`);
        this.di({ que: 'descubre', texto: `Lugar nuevo: ${nuevo}.` });
      }
      if (s.fase === 'va' && s.que !== 'mudarse' && s.que !== 'visitar') for (const p of this.w.epoca.vecinos.pueblos) {
        const q = this.sitio(p.id);
        if (this.conoce(p.id) || Math.hypot(q.x - b[0], q.z - b[1]) > 430) continue;
        const r = this.caminos.buscar(b[0], b[1], q.x, q.z);
        if (!r) continue;
        // Han visto humo: se desvían a saludar.
        Object.assign(s, { que: 'visitar', pueblo: p.id, nombre: p.nombre });
        this.cambiarRuta(s, r);
        for (const x of van) x.viaje = 'Se acerca a unos desconocidos';
        return;
      }
    }
    this.formar(s, van, dt, visto, v);
    // Con otra tribu se paran antes de meterse en su fuego.
    const corta = s.pueblo && s.fase === 'va' ? 5 : 0;
    if (s.tramo >= s.ruta.length - 1 || (corta && s.tramo === s.ruta.length - 2 && Math.hypot(this.donde(s).x - s.ruta[s.ruta.length - 1][0], this.donde(s).z - s.ruta[s.ruta.length - 1][1]) < corta)) {
      if (s.fase === 'vuelve') this.enCasa(s, van);
      else { s.fase = 'alli'; s.t = 0; this.llega(s, van); }
    }
  }
  /** Qué paisajes lejanos se han pisado. */
  pisa(x: number, z: number): void {
    const b = this.w.gen.biomaDominante(x, z);
    if ((AFUERAS as readonly string[]).includes(b) && !this.g.climas.includes(b)) this.g.climas.push(b);
  }

  /** Coloca al grupo detrás de su punto del camino, cada cual a su paso. */
  private formar(s: Salida, van: Persona[], dt: number, visto: boolean, v: number): void {
    const c = this.donde(s), { suelo, gen } = this.w, ag = AG;
    const sx = Math.sin(c.rumbo), cz = Math.cos(c.rumbo);
    van.forEach((p, i) => {
      const e = p.e;
      let x: number, z: number;
      if (v || p.dormida) {
        const atras = 0.4 + Math.floor(i / 2) * 1.5 + (i % 2) * 0.6, lado = (i % 2 ? 0.75 : -0.75) + Math.sin(i * 2.1) * 0.25;
        x = c.x - sx * atras + cz * lado;
        z = c.z - cz * atras - sx * lado;
      } else {
        const g = c.rumbo + Math.PI + (i - (van.length - 1) / 2) * 0.55;
        x = c.x + Math.sin(g) * 1.9;
        z = c.z + Math.cos(g) * 1.9;
      }
      const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz);
      const m = visto && d < 140 ? Math.min(d, Math.max(2.4, v * (d > 2 ? 1.5 : 1.05)) * dt) : d;
      if (d > 1e-4) { e.x += (dx / d) * m; e.z += (dz / d) * m; }
      const va = Math.min(m / dt, 8);
      e.vx = d > 1e-4 ? (dx / d) * va : 0;
      e.vz = d > 1e-4 ? (dz / d) * va : 0;
      const quiere = va > 0.3 ? Math.atan2(e.vx, e.vz) : Math.atan2(c.x - e.x + sx * 6, c.z - e.z + cz * 6);
      e.rumbo += normalizarAngulo(quiere - e.rumbo) * Math.min(1, dt * 7);
      const h = suelo(e.x, e.z), n = gen.agua(e.x, e.z, ag).nivel;
      e.modo = n - h > 1.15 ? 'nadar' : 'suelo';
      e.y = e.modo === 'nadar' ? n - 1.05 : h;
      e.vy = 0;
      // Lo que lleva el grupo se reparte a la vista.
      const lleva = s.carga[i];
      if (p.brazos[0] !== lleva) p.brazos.splice(0, 9, ...(lleva ? [lleva] : []));
      p.cansancio = limitar(p.cansancio + dt * (p.dormida ? -0.3 : 0.02), 0, 80);
      p.queda = Math.max(0, p.queda - dt);
      if (!visto || m === d) { if (d > 12) p.recordar(); }
    });
  }

  private llega(s: Salida, van: Persona[]): void {
    const c = this.donde(s);
    if (s.que === 'mudarse') {
      this.w.prepara?.(c.x, c.z);
      const sobra = this.w.tribu.montar(c.x, c.z, { carga: s.carga, ...s.casa! });
      s.carga = [];
      this.contar('mudanzas');
      this.acabar(s);
      this.di({ que: 'gente', titulo: 'Campamento nuevo', texto: `Aquí se queda la tribu. ${sobra.length ? `No ha cabido todo: se pierden ${sobra.length} cosas.` : 'Se levantan las chozas y se enciende el fuego.'}` });
      return;
    }
    if (s.pueblo) {
      s.hecho = [];
      const p = this.pueblo(s.pueblo), nuevo = !this.conoce(p.id);
      if (nuevo) this.subir(p.id, 10);
      this.trato(p.id).ultima = this.w.reloj.dias;
      this.di({ que: 'encuentro', gran: true, titulo: p.nombre, texto: nuevo ? p.saludo : 'Os reconocen de lejos y salen a recibiros.', salida: s }, nuevo);
      return;
    }
    this.w.mapa.ver(c.x, c.z, 520);
    this.pisa(c.x, c.z);
    for (const p of van) p.viaje = s.que === 'cazar' ? 'Al acecho' : 'Mira alrededor';
  }
  /** Lo que pasa mientras están en el sitio. */
  private alli(s: Salida): void {
    if (s.pueblo) {
      // Si nadie decide por ellos, saben apañarse.
      if (s.t < 45) return;
      const a = this.acciones(s);
      const q = (['hablar', 'aprender', 'cambiar', 'irse'] as const).find((id) => a.some((x) => x.id === id && !x.falta))!;
      this.hacer(s, q);
      return;
    }
    if (s.t < (s.que === 'cazar' ? 16 : 10)) return;
    if (s.que === 'cazar') this.cazar(s); else this.explorar(s);
    this.volver(s);
  }
  private explorar(s: Salida): void {
    const { epoca, gen, catalogo, azar } = this.w, c = this.donde(s), h = epoca.vecinos.hallazgos[gen.biomaDominante(c.x, c.z)];
    s.notas.push(h.texto);
    for (let i = 0; i < s.quienes.length * 3; i++) s.carga.push(catalogo.simple(h.objeto, h.material));
    if (this.bocas < TOPE && this.w.tribu.plazas > this.bocas && azar() < 0.16 && this.vecina(true)) {
      const v = this.vecina(true)!, def = this.inventar(18 + Math.floor(azar() * 25), undefined, v.id), a = this.w.tribu.campamento;
      const p = this.w.tribu.sumar(def, a.x, a.z);
      Object.assign(p.e, { x: c.x + 6, z: c.z + 6, y: this.w.suelo(c.x + 6, c.z + 6) });
      p.recordar();
      p.tarea = null;
      p.viaje = 'Se va con el grupo';
      s.quienes.push(def.id);
      this.mover(v.id, -1);
      this.g.ultima.gente = this.w.reloj.dias;
      this.di({ que: 'gente', titulo: `Se une ${def.nombre}`, texto: `El grupo ha encontrado a ${def.nombre}, que se había perdido. Viene ${this.deDonde(v)}, y se queda con vosotros.` });
    }
  }
  private cazar(s: Salida): void {
    const { epoca, catalogo, azar } = this.w, def = epoca.animales.find((a) => a.id === s.animal)!, n = s.quienes.length, van = this.de(s);
    this.contar('cacerias');
    if (azar() < this.suerte(def, n)) {
      const k = def.manada[1] > 2 && azar() < 0.25 + 0.06 * n + (this.sabe('caza') ? 0.25 : 0) ? 2 : 1;
      for (let i = 0; i < k; i++) for (const d of def.da) for (let j = 0; j < d.max; j++) s.carga.push(catalogo.simple(d.objeto, d.material));
      s.carga.length = Math.min(s.carga.length, n * 10);
      this.contar('piezas', k);
      s.notas.push(k > 1 ? `Dos piezas: ${def.nombre.toLowerCase()}.` : `Buena caza: ${def.nombre.toLowerCase()}.`);
      return;
    }
    if (def.caracter === 'embiste' && azar() < 0.4) {
      const p = van[Math.floor(azar() * van.length)];
      p.cuerpo.salud = Math.min(p.cuerpo.salud, 38);
      s.notas.push(`No ha salido bien: ${def.nombre.toLowerCase()} ha herido a ${p.def.nombre}.`);
    } else s.notas.push('Se les ha escapado. Con más gente o con lanzas sería otra cosa.');
  }

  private enCasa(s: Salida, van: Persona[]): void {
    const carga = s.carga.splice(0), sobra = this.w.tribu.dejar(carga);
    this.acabar(s);
    // Volver por su cuenta no es una expedición.
    if (s.nombre === 'de vuelta') return;
    this.contar('salidas');
    const trae = carga.length - sobra.length;
    this.di({ que: 'vuelve', titulo: `Vuelta: ${s.nombre}`, texto: `${s.notas.join(' ')}${trae ? ` Traen ${resumen(carga.filter((o) => !sobra.includes(o)), this.w.catalogo)}.` : ''}${sobra.length ? ' No cabía todo: hace falta otro cesto o un hoyo.' : ''}`.trim() || `${lista(van.map((p) => p.def.nombre))} ya están en casa.` });
  }
  private acabar(s: Salida): void {
    for (const p of this.de(s)) {
      p.viaje = null;
      p.dormida = false;
      p.brazos.length = 0;
      p.e.vx = p.e.vz = 0;
    }
    this.g.salidas = this.g.salidas.filter((q) => q !== s);
  }
}
const AG = { nivel: 0, corrienteX: 0, corrienteZ: 0 };

export const lista = (n: string[]): string => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}`);
/** «6 pistachos y 2 pieles», contado con los nombres del juego. */
export function resumen(l: Objeto[], cat: Catalogo): string {
  const n = new Map<string, number>();
  for (const o of l) { const k = cat.nombre(o).toLowerCase(); n.set(k, (n.get(k) ?? 0) + 1); }
  return lista([...n].map(([k, q]) => `${k} (${q})`));
}

/** Alguien nuevo con aspecto propio, dentro de los colores que ya tiene la época. */
export function inventarPersona(epoca: Epoca, id: string, nombre: string, anios: number, azar: () => number): PersonaDef {
  const de = epoca.tribu.personas;
  const una = () => de[Math.floor(azar() * de.length)].aspecto;
  const barba = anios > 18 && azar() < 0.45, crio = anios < 13;
  return {
    id, nombre, anios, suele: (['rama', 'comida', 'fibra', 'piedra'] as const)[Math.floor(azar() * 4)],
    aspecto: {
      piel: una().piel, pelo: anios > 46 ? '#9b9186' : una().pelo, ropa: una().ropa, ribete: una().ribete, peinado: (['corto', 'moño', 'largo'] as const)[Math.floor(azar() * 3)],
      barba, panza: Math.round(azar() * 70) / 100, talla: crio ? 0.45 + anios * 0.027 : 0.9 + Math.round(azar() * 16) / 100,
    },
  };
}
export const azarDe = (texto: string) => crearAzar(hashTexto(texto));
