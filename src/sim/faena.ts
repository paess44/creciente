import type { Aprovechamiento, Objeto, TipoLugar, Uso } from './datos/tipos';
import type { Animal } from './fauna';
import type { Lugar } from './lugares';
import { desvio, type Blanco, type Recursos } from './mundo/recursos';
import { acercarAngulo } from './nucleo/mates';
import { claveDe, type Mochila } from './objetos/mochila';
import type { Taller } from './objetos/taller';
import type { AccionMovimiento, Personaje } from './personaje/personaje';

/** Algo que ofrece el mundo vivo: un animal, el fuego, el agua. */
export interface Accion {
  tipo: 'accion';
  verbo: string;
  icono: 'golpear' | 'lanzar' | 'cortar' | 'agua' | 'fuego' | 'dormir' | 'pesca' | 'guardar';
  gesto: GestoTipo;
  punto?: { x: number; y: number; z: number };
  /** Va en el botón grande en vez de en el de usar. */
  grande?: boolean;
  /** Cuanto más baja, antes se ofrece. */
  nota: number;
  /** Por qué todavía no se puede. */
  falta?: string;
  hacer: () => void;
}

/** Algo que está suelto por el suelo. */
export interface Suelto { x: number; y: number; z: number; giro: number; o: Objeto }

export type Opcion =
  | { tipo: 'mundo'; verbo: string; blanco: Blanco; ap: Aprovechamiento; falta?: Uso }
  | { tipo: 'suelto'; verbo: string; blanco: Suelto }
  | { tipo: 'comer'; verbo: string }
  | Accion
  | { tipo: 'soltar'; verbo: string }
  | { tipo: 'cuerpo'; verbo: string; accion: AccionMovimiento };

export type Suceso =
  | { tipo: 'golpe'; x: number; y: number; z: number; color: string; blanco: Blanco }
  | { tipo: 'cae'; blanco: Blanco; rumbo: number }
  | { tipo: 'gana'; objetos: Objeto[] }
  | { tipo: 'come'; objeto: Objeto }
  | { tipo: 'fabrica' | 'bebe' | 'lanza' | 'duerme' | 'cae-personaje' }
  | { tipo: 'monta'; lugar: TipoLugar }
  /** Un golpe, un tirón o una pasada mientras se fabrica. */
  | { tipo: 'labor'; labor: Labor; x: number; y: number; z: number }
  | { tipo: 'abre'; lugar: Lugar }
  | { tipo: 'quema'; x: number; y: number; z: number }
  | { tipo: 'pesca'; que: 'echa' | 'pica' | 'escapa' | 'falla' | 'saca'; x: number; y: number; z: number; nombre?: string }
  | { tipo: 'pasada'; objetos: Objeto[] }
  | { tipo: 'descubre'; texto: string }
  | { tipo: 'apunta'; nombre: string }
  | { tipo: 'falla'; x: number; y: number; z: number }
  | { tipo: 'animal'; animal: Animal; que: 'avisa' | 'hiere' | 'herido' | 'muere'; x?: number; y?: number; z?: number }
  | { tipo: 'guia'; que: 'paso' | 'fin' | 'objetivo' | 'humo' | 'encuentro'; texto: string }
  | { tipo: 'rompe'; objeto: Objeto }
  | { tipo: 'aviso'; texto: string };

export type GestoTipo = 'golpe' | 'coger' | 'comer' | 'fabricar' | 'lanzar';
/** Cómo se mueven las manos al fabricar. */
export type Labor = 'picar' | 'atar' | 'frotar' | 'raspar' | 'montar' | 'asar';
export interface Gesto { tipo: GestoTipo; t: number; dura: number; labor?: Labor; compas?: number }

const ALCANCE = 1.9;
/** Por debajo de esto una herramienta no sirve para el trabajo. */
const MINIMO = 0.5;
const DURA: Record<GestoTipo, number> = { golpe: 0.62, coger: 0.46, comer: 0.8, fabricar: 1.5, lanzar: 0.55 };
/** Segundos entre golpe y golpe al fabricar. */
export const COMPAS = 0.55;
const IMPACTO: Record<GestoTipo, number> = { golpe: 0.52, coger: 0.5, comer: 0.6, fabricar: 1, lanzar: 0.42 };
const FALTA: Record<Uso, string> = {
  cortar: 'Con las manos no hay manera. Hace falta algo que corte.',
  picar: 'Con las manos no hay manera. Empuña una piedra dura y golpea.',
  clavar: 'Hace falta algo que pinche.',
};

/** Lo que el personaje hace con las manos: recoger, golpear, comer y soltar. */
export class Faena {
  opciones: Opcion[] = [];
  gesto: Gesto | null = null;
  private actual: { hacer: () => void; hecho: boolean; repetir?: Opcion & { tipo: 'mundo' }; hacia?: { x: number; z: number } } | null = null;
  private dano = new Map<string, number>();
  private espera = 0;
  /** Acciones que aportan los animales, el fuego y el agua. */
  extras: () => Accion[] = () => [];

  constructor(
    private p: Personaje, private recursos: Recursos, private mochila: Mochila, private taller: Taller,
    readonly sueltos: Suelto[], private suelo: (x: number, z: number, y: number) => number,
    private azar: () => number, private emitir: (s: Suceso) => void,
  ) {}

  get ocupado(): boolean {
    return !!this.actual;
  }

  paso(dt: number, mueve: boolean): void {
    this.espera -= dt;
    if (this.espera <= 0) {
      this.espera = 0.12;
      this.opciones = this.buscar();
    }
    const a = this.actual;
    if (!a || !this.gesto) return;
    // Echar a andar cancela: nunca se queda uno atrapado en una animación.
    if ((mueve && this.gesto.tipo !== 'lanzar') || (this.p.e.modo !== 'suelo' && this.p.e.modo !== 'nadar')) { this.parar(); return; }
    if (a.hacia) this.p.e.rumbo = acercarAngulo(this.p.e.rumbo, Math.atan2(a.hacia.x - this.p.e.x, a.hacia.z - this.p.e.z), 14, dt);
    const g = this.gesto;
    g.t += dt / g.dura;
    if (g.labor) {
      const n = Math.floor((g.t * g.dura) / COMPAS);
      if (n !== g.compas && g.t < 1) {
        g.compas = n;
        const e = this.p.e, d = g.labor === 'montar' || g.labor === 'asar' ? 1 : 0.42;
        this.emitir({ tipo: 'labor', labor: g.labor, x: e.x + Math.sin(e.rumbo) * d, y: e.y + (d === 1 ? 0.15 : 0.62), z: e.z + Math.cos(e.rumbo) * d });
      }
    }
    if (!a.hecho && g.t >= IMPACTO[g.tipo]) {
      a.hecho = true;
      a.hacer();
    }
    if (g.t < 1 || this.actual !== a) return;
    if (a.repetir && this.p.e.energia > 4) this.golpear(a.repetir);
    else this.parar();
  }

  parar(): void {
    this.actual = null;
    this.gesto = null;
  }

  private empezar(tipo: GestoTipo, hacer: () => void, extra: { repetir?: Opcion & { tipo: 'mundo' }; hacia?: { x: number; z: number } } = {}): void {
    if (this.p.e.modo === 'descansar') this.p.hacer('levantarse');
    this.actual = { hacer, hecho: false, ...extra };
    this.gesto = { tipo, t: 0, dura: DURA[tipo] };
  }

  /** La mejor herramienta para algo: la empuñada si vale, y si no, la mejor de la carga. */
  herramienta(uso: Uso): Objeto | null {
    const { cat } = this.mochila;
    const m = this.mochila.enMano;
    if (m && cat.eficacia(m, uso) >= MINIMO) return m;
    let mejor: Objeto | null = null;
    for (const o of this.mochila.inv.carga) {
      if (cat.eficacia(o, uso) >= MINIMO && (!mejor || cat.eficacia(o, uso) > cat.eficacia(mejor, uso))) mejor = o;
    }
    return mejor;
  }

  private buscar(): Opcion[] {
    const e = this.p.e;
    const r: Opcion[] = [];
    if (e.modo === 'trepar') return [{ tipo: 'cuerpo', verbo: 'Soltarse', accion: 'soltarse' }];
    if (e.modo === 'aire' || e.modo === 'resbalar') return r;
    const mano = this.mochila.enMano;
    const def = mano && this.mochila.cat.objetos.get(mano.def);
    if (e.modo !== 'nadar') {
      const s = this.sueltos.filter((x) => Math.hypot(x.x - e.x, x.z - e.z) < ALCANCE && Math.abs(x.y - e.y) < 2)
        .sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z))[0];
      if (s) r.push({ tipo: 'suelto', verbo: `Coger ${this.mochila.cat.objetos.get(s.o.def)!.nombre.toLowerCase()}`, blanco: s });
    }
    if (def?.comestible) r.push({ tipo: 'comer', verbo: 'Comer' });
    const mundo: { o: Opcion & { tipo: 'mundo' }; nota: number }[] = [];
    const extras = this.extras().sort((a, b) => a.nota - b.nota);
    r.push(...extras.filter((x) => x.nota < 0));
    for (const b of this.recursos.alAlcance(e.x, e.y, e.z, ALCANCE)) for (const ap of b.elemento.aprovechar!) {
      if (!this.recursos.disponible(b.clave, ap)) continue;
      const falta = ap.uso && !this.herramienta(ap.uso) ? ap.uso : undefined;
      // Mejor lo cercano y lo que se tiene delante; la hierba, al final, que hay en todas partes.
      let nota = b.distancia + desvio(e.x, e.z, e.rumbo, b.x, b.z) * 0.55 + (falta ? 4 : 0);
      if (b.elemento.modelo === 'hierba') nota += 1.6;
      // Con la herramienta en la mano, está claro a lo que se viene.
      if (ap.uso && mano && this.mochila.cat.eficacia(mano, ap.uso) >= MINIMO) nota -= 1.4;
      mundo.push({ o: { tipo: 'mundo', verbo: ap.verbo, blanco: b, ap, falta }, nota });
    }
    mundo.sort((a, b) => a.nota - b.nota);
    const verbos = new Set<string>();
    let golpe = false;
    for (const m of mundo) {
      // Un solo blanco para golpear, aunque falte la herramienta (despierta la curiosidad), y hasta tres cosas para la mano.
      if (m.o.ap.uso) {
        if (golpe) continue;
        golpe = true;
      } else {
        if (verbos.has(m.o.verbo) || verbos.size >= 3) continue;
        verbos.add(m.o.verbo);
      }
      r.push(m.o);
    }
    // Lo menos urgente, detrás de lo que se tiene a mano pero antes que la hierba.
    const k = r.findIndex((o) => o.tipo === 'mundo' && o.blanco.elemento.modelo === 'hierba');
    r.splice(k < 0 ? r.length : k, 0, ...extras.filter((x) => x.nota >= 0));
    if (e.modo !== 'nadar') {
      for (const a of this.p.acciones()) r.push({ tipo: 'cuerpo', verbo: a === 'otear' ? 'Otear' : a === 'descansar' ? 'Descansar' : 'Levantarse', accion: a });
      if (mano) r.push({ tipo: 'soltar', verbo: `Soltar ${def!.nombre.toLowerCase()}` });
    }
    return r;
  }

  /** Lo que hace el botón grande: usar lo empuñado contra lo que se tiene delante. */
  get conLaHerramienta(): Opcion | undefined {
    const o = this.opciones;
    const grande = o.find((x): x is Accion => x.tipo === 'accion' && !!x.grande);
    if (grande && grande.nota < 0) return grande;
    const mundo = o.find((x): x is Opcion & { tipo: 'mundo' } => x.tipo === 'mundo' && !!x.ap.uso);
    return o.find((x) => x.tipo === 'comer') ?? (mundo && !mundo.falta ? mundo : grande ?? mundo);
  }

  /** Lo que hace el botón de usar: coger, recoger, descansar… */
  get conLaMano(): Opcion[] {
    return this.opciones.filter((o) => o.tipo !== 'comer' && !(o.tipo === 'accion' && o.grande) && !(o.tipo === 'mundo' && o.ap.uso));
  }

  /** Un golpe al aire: sin blanco también responde. */
  alAire(): void {
    if (!this.actual && (this.p.e.modo === 'suelo' || this.p.e.modo === 'descansar')) this.empezar('golpe', () => {});
  }

  /** Vuelve a mirar alrededor en el próximo paso. */
  revisar(): void {
    this.espera = 0;
  }

  hacer(o: Opcion): void {
    if (this.actual) {
      // Un segundo toque mientras se golpea en serie, para.
      if (this.actual.repetir) this.actual.repetir = undefined;
      return;
    }
    if (o.tipo === 'cuerpo') this.p.hacer(o.accion);
    else if (o.tipo === 'comer') this.comer();
    else if (o.tipo === 'accion') {
      if (o.falta) this.emitir({ tipo: 'aviso', texto: o.falta });
      else this.empezar(o.gesto, () => { o.hacer(); this.revisar(); }, { hacia: o.punto });
    }
    else if (o.tipo === 'soltar') this.soltar(this.mochila.inv.mano!, 1);
    else if (o.tipo === 'suelto') this.empezar('coger', () => this.recogerSueltos(o.blanco), { hacia: o.blanco });
    else if (o.falta) this.emitir({ tipo: 'aviso', texto: FALTA[o.falta] });
    else if (o.ap.uso) this.golpear(o);
    else this.empezar('coger', () => this.sacar(o.blanco, o.ap), { hacia: o.blanco });
  }

  comer(): void {
    const k = this.mochila.inv.mano;
    const o = this.mochila.enMano;
    const c = o && this.mochila.cat.objetos.get(o.def)!.comestible;
    if (!k || !c) return;
    this.empezar('comer', () => {
      this.mochila.sacar(k);
      const e = this.p.e;
      e.energia = Math.max(0, Math.min(100, e.energia + c.energia));
      this.emitir({ tipo: 'come', objeto: o });
      this.emitir({ tipo: 'aviso', texto: c.texto });
      this.revisar();
    });
  }

  soltar(clave: string, n: number): void {
    for (const o of this.mochila.sacar(clave, n)) this.dejar(o, 0.8, this.p.e.x, this.p.e.z);
    this.revisar();
  }

  /** Deja algo en el suelo, cerca de un punto. */
  dejar(o: Objeto, radio: number, x: number, z: number): void {
    const a = this.p.e.rumbo + (this.azar() - 0.5) * (radio > 1 ? 6 : 1.6);
    const px = x + Math.sin(a) * radio * (0.6 + this.azar() * 0.5);
    const pz = z + Math.cos(a) * radio * (0.6 + this.azar() * 0.5);
    this.dejarEn(o, px, pz);
  }
  dejarEn(o: Objeto, px: number, pz: number): void {
    this.sueltos.push({ x: px, z: pz, y: this.suelo(px, pz, this.p.e.y), giro: this.azar() * 6.28, o });
    if (this.sueltos.length > 200) this.sueltos.shift();
  }

  /** De una vez, todo lo que haya alrededor y quepa. */
  private recogerSueltos(s: Suelto): void {
    const gana: Objeto[] = [];
    let lleno = false;
    for (const x of [...this.sueltos].filter((q) => Math.hypot(q.x - s.x, q.z - s.z) < 1.8)) {
      if (!this.mochila.meter(x.o)) { lleno = true; continue; }
      this.sueltos.splice(this.sueltos.indexOf(x), 1);
      this.taller.visto(x.o.def);
      gana.push(x.o);
    }
    if (gana.length) this.emitir({ tipo: 'gana', objetos: gana });
    if (lleno) this.emitir({ tipo: 'aviso', texto: 'No puedes con más. Guarda algo en el campamento o suéltalo.' });
    this.revisar();
  }

  /** Mete lo conseguido; lo que no cabe queda a los pies. */
  recibir(objetos: Objeto[]): void {
    const gana: Objeto[] = [];
    let lleno = false;
    for (const o of objetos) {
      this.taller.visto(o.def);
      if (this.mochila.meter(o)) gana.push(o);
      else { this.dejar(o, 0.8, this.p.e.x, this.p.e.z); lleno = true; }
    }
    if (gana.length) this.emitir({ tipo: 'gana', objetos: gana });
    if (lleno) this.emitir({ tipo: 'aviso', texto: 'No te cabe todo: lo que sobra queda en el suelo.' });
    this.revisar();
  }

  private fruto(ap: Aprovechamiento, escala: number): Objeto[] {
    const r: Objeto[] = [];
    for (const d of ap.da) {
      const n = Math.round(d.min + (d.max - d.min) * this.azar());
      // Un árbol joven da menos leña.
      const k = ap.quita && ap.uso ? Math.min(1.4, Math.max(0.5, escala)) : 1;
      for (let i = 0; i < Math.max(1, Math.round(n * k)); i++) r.push(this.mochila.cat.simple(d.objeto, d.material));
    }
    return r;
  }

  private sacar(b: Blanco, ap: Aprovechamiento): void {
    if (!this.recursos.disponible(b.clave, ap)) return;
    this.recursos.aprovechar(b, ap);
    this.recibir(this.fruto(ap, b.escala));
  }

  private golpear(o: Opcion & { tipo: 'mundo' }): void {
    const { ap, blanco: b } = o;
    const h = this.herramienta(ap.uso!);
    if (!h || !this.recursos.disponible(b.clave, ap)) { this.parar(); return; }
    if (this.p.e.energia <= 4) {
      this.parar();
      this.emitir({ tipo: 'aviso', texto: 'Estás sin aliento. Descansa un poco.' });
      return;
    }
    this.mochila.inv.mano = claveDe(h);
    this.empezar('golpe', () => {
      const dano = this.mochila.cat.eficacia(this.mochila.enMano, ap.uso!);
      this.p.e.energia = Math.max(0, this.p.e.energia - 1.3);
      const mat = this.mochila.cat.materiales.get(ap.da[0].material)!;
      const d = Math.hypot(b.x - this.p.e.x, b.z - this.p.e.z) || 1;
      const k = Math.max(0, d - b.distancia) / d;
      this.emitir({ tipo: 'golpe', x: b.x + (this.p.e.x - b.x) * k, y: this.p.e.y + 0.7, z: b.z + (this.p.e.z - b.z) * k, color: mat.color, blanco: b });
      const kd = `${b.clave}/${ap.id}`;
      const total = (this.dano.get(kd) ?? 0) + dano;
      const aguante = ap.aguante! * (ap.quita ? Math.max(0.6, b.escala) : 1);
      if (total >= aguante) {
        this.dano.delete(kd);
        if (this.actual) this.actual.repetir = undefined;
        const fuera = this.recursos.aprovechar(b, ap);
        const saca = this.fruto(ap, b.escala);
        if (fuera) {
          const rumbo = Math.atan2(b.x - this.p.e.x, b.z - this.p.e.z);
          this.emitir({ tipo: 'cae', blanco: b, rumbo });
          for (const x of saca) this.dejar(x, 1.5, b.x, b.z);
        } else {
          this.recibir(saca);
          // En una roca se sigue sacando mientras quede.
          if (this.actual && this.recursos.disponible(b.clave, ap)) this.actual.repetir = o;
        }
      } else this.dano.set(kd, total);
      const roto = this.mochila.gastar();
      if (roto) {
        this.emitir({ tipo: 'rompe', objeto: roto });
        if (this.actual) this.actual.repetir = undefined;
      }
      this.revisar();
    }, { repetir: o, hacia: b });
  }

  /** Deja puesta la animación de fabricar; el resultado llega al acabar. */
  fabricar(hacer: () => void, como: { dura?: number; labor?: Labor; hacia?: { x: number; z: number } } = {}): void {
    this.parar();
    this.empezar('fabricar', () => { hacer(); this.emitir({ tipo: 'fabrica' }); }, { hacia: como.hacia });
    this.gesto!.dura = como.dura ?? DURA.fabricar;
    if (como.labor) Object.assign(this.gesto!, { labor: como.labor, compas: 0 });
  }

  /** Un gesto con su efecto, para lo que se manda desde la mochila. */
  gesticular(tipo: GestoTipo, hacer: () => void): void {
    if (!this.actual) this.empezar(tipo, () => { hacer(); this.revisar(); });
  }

  /** Avance del trabajo sobre un blanco, de 0 a 1. */
  avance(o: Opcion | undefined): number {
    if (o?.tipo !== 'mundo' || !o.ap.aguante) return 0;
    const t = o.ap.aguante * (o.ap.quita ? Math.max(0.6, o.blanco.escala) : 1);
    return Math.min(1, (this.dano.get(`${o.blanco.clave}/${o.ap.id}`) ?? 0) / t);
  }
}
