import { cuerpoSano, type EstadoCuerpo } from '../cuerpo';
import { inventarioVacio } from '../datos/inventario';
import type { Afan, Aprovechamiento, Epoca, Inventario, Objeto, PersonaDef, TecnicaDef, Uso } from '../datos/tipos';
import type { Animal, Intruso } from '../fauna';
import type { GestoTipo, Labor } from '../faena';
import { FUEGO_MAX, LUGARES, type Lugar, type Lugares } from '../lugares';
import type { Agua } from '../mundo/generador';
import { Andares, ESTORBO } from '../mundo/andares';
import type { Entorno } from '../mundo/obstaculos';
import type { Blanco, Recursos } from '../mundo/recursos';
import { acercarAngulo, limitar } from '../nucleo/mates';
import { claveDe, masaDe, Mochila, type Catalogo } from '../objetos/mochila';
import { laborDe, Taller } from '../objetos/taller';
import { estadoInicial, Personaje, SIN_ORDENES, type EstadoPersonaje } from '../personaje/personaje';
import type { Reloj } from '../tiempo';
import { caracterDe, destreza, ganasDeNegarse, practicar } from './caracter';
import { cosaEn } from './cosas';
import { ENTORNO, Ingenio } from './ingenio';
import { Pedidos } from './pedidos';
import { agotado, contarse, echarCuentas, escoger, mejorSitio, pensar, type Cuenta } from './razon';
import { haciendo, Persona, type Mana, type ObraTribu, type PersonaGuardada, type Tarea, type TribuGuardada } from './persona';

type Punto = { x: number; z: number };

export interface SucesoTribu {
  que: 'hecho' | 'no' | 'noLlega' | 'herida' | 'peligro' | 'obra' | 'manera' | 'rompe' | 'pedido' | 'sinPedido' | 'nuevo';
  persona: Persona;
  texto: string;
  /** Lo que se le había pedido, si ha dicho que no y vale la pena insistir. */
  insistir?: Destino;
  /** Lo que se ha terminado, si era un encargo. */
  objeto?: string;
}
/** Lo que se ve y se oye al trabajar con herramientas. */
export type Faenando = { que: 'golpe'; x: number; y: number; z: number; color: string; blanco: Blanco } | { que: 'cae'; blanco: Blanco; rumbo: number } | { que: 'da'; animal: Animal };

/** Algo que se le puede encargar a alguien al tocar el mundo. */
/** Lo que dan que hacer los inventos, y los segundos que lleva cada cosa. */
const FAENAS = { acarrear: 1.4, limpiar: 20, sembrar: 26, segar: 24, revisar: 6, sacar: 16 };
type Faena = keyof typeof FAENAS;

export interface Destino {
  que: 'ir' | 'coger' | 'agua' | 'fuego' | 'guardar' | 'descansar' | 'mirar' | 'util' | 'cazar' | 'pescar' | Faena;
  x: number; z: number;
  /** Lo que se lee al tocar: «Coger bellotas». */
  verbo: string;
  nombre?: string;
  objetos?: string[];
  /** Por qué ahora no puede hacerlo nadie. */
  falta?: string;
  /** La herramienta que arreglaría esa falta. */
  pide?: string;
  peligro?: string;
  /** Qué hay que saber hacer para esto. */
  mana?: Mana;
  /** De 0 a 1. */
  riesgo?: number;
  /** Ejemplar y manera de aprovecharlo. */
  clave?: string;
  accion?: string;
  /** Metros que hay del centro a su borde. */
  radio?: number;
  animal?: number;
  material?: string;
}

export interface MundoTribu {
  epoca: Epoca;
  entorno: Entorno;
  reloj: Reloj;
  lugares: Lugares;
  recursos: Recursos;
  catalogo: Catalogo;
  limite: number;
  /** Los animales que hay cerca, para no meterse donde no conviene. */
  animales: () => Animal[];
  /** Le dan un golpe a un animal. Devuelve si ha muerto. */
  golpear?: (a: Animal, dano: number, desde: Punto) => boolean;
  /** Se llevan lo que queda de un animal. */
  retirar?: (a: Animal) => void;
  espantar?: (a: Animal, desde: Punto) => void;
  azar: () => number;
  /** Si no crece nada a esa distancia. Solo hace falta al fundar el campamento. */
  libre?: (x: number, z: number, r: number) => boolean;
}

/** Radio del campamento y hasta dónde se sale a buscar cosas sin que nadie lo pida. */
const CASA = 15;
const SALIDA = 105;
/** Lo que se procura tener guardado para doce personas. */
const RESERVA: Record<Afan, number> = { rama: 40, comida: 60, fibra: 22, piedra: 9 };
/** Raciones que hacen una comida. Se come una vez al día. */
export const COMIDA = 2;
/** Lo que cuesta levantar algo entre varios. */
export const COSTE = {
  choza: { rama: 16, fibra: 6, total: 100, nombre: 'una choza' },
  cesto: { rama: 2, fibra: 10, total: 45, nombre: 'un cesto grande' },
  hoyo: { rama: 0, fibra: 0, total: 90, nombre: 'un hoyo para guardar' },
} as const;
export type Levantable = keyof typeof COSTE;
export const NOMBRE = { rama: 'ramas', comida: 'comida', fibra: 'fibra', piedra: 'piedras' } as const;
const ANSIAS = Object.keys(RESERVA) as Afan[];

/** Gente que vive en un campamento, hace lo que ve que falta y atiende encargos. */
export class Tribu {
  readonly personas: Persona[] = [];
  campamento: Punto;
  /** A quien se maneja directamente: no decide por su cuenta. */
  dentro: Persona | null = null;
  alSuceso: (s: SucesoTribu) => void = () => {};
  alFaenar: (f: Faenando) => void = () => {};
  readonly pedidos: Pedidos;
  readonly andares: Andares;
  /** Lo que inventan cuando algo falta. */
  readonly ingenio: Ingenio;
  private cuenta: { c: Cuenta; hasta: number } | null = null;
  private charco: { casa: Punto; a?: Punto } | null = null;
  /** Caminos que se pueden buscar todavía en este paso. */
  private trazar = 1;
  /** Materiales y cosas que alguna vez han entrado en casa, y técnicas que ya han salido bien. */
  readonly vistos: Set<string>;
  readonly hechas: Set<string>;
  private ag: Agua = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
  private turno = 0;
  private ultimoDia = -1;
  /** Personas que duermen a cubierto en cada choza. */
  porChoza = 3;
  /** Lo que alimenta el fuego cada leño: más, si se sabe tapar las brasas. */
  rinde = 1;
  /** A qué se le da más (1) o menos (−1) importancia. */
  reparto: Record<Afan, number> = { rama: 0, comida: 0, fibra: 0, piedra: 0 };
  obra: ObraTribu | null = null;
  /** Día en que acaba la fiesta, si la hay. */
  fiesta = 0;
  private nuevas: PersonaDef[];
  private idas: string[];

  constructor(readonly w: MundoTribu, d: { yo: { e: EstadoPersonaje; inv: Inventario; cuerpo: EstadoCuerpo }; guardada?: TribuGuardada | null; centro: Punto }) {
    const { epoca, entorno, limite } = w;
    const g = d.guardada;
    this.campamento = g ? { ...g.campamento } : this.fundar(d.centro);
    this.andares = new Andares(entorno, () => w.lugares.lista, limite, g?.senderos);
    const a0 = w.azar() * 6.28;
    this.nuevas = [...(g?.nuevas ?? [])];
    this.idas = [...(g?.idas ?? [])];
    this.obra = g?.obra ?? null;
    const todas = [...epoca.tribu.personas.filter((q) => q.tu || !this.idas.includes(q.id)), ...this.nuevas];
    todas.forEach((def, i) => {
      const s: PersonaGuardada | undefined = g?.personas.find((q) => q.id === def.id);
      const a = a0 + (i / todas.length) * 6.28, r = 3.2 + (i % 3) * 1.6;
      const c = this.campamento;
      const nueva = () => {
        const x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
        return estadoInicial(x, entorno.apoyo(x, z, 1e4), z, a + Math.PI);
      };
      const e = def.tu ? d.yo.e : s?.e ?? nueva();
      const p = new Persona(def, new Personaje(e, entorno, limite), def.tu ? d.yo.inv : s?.inv ?? inventarioVacio(),
        def.tu ? d.yo.cuerpo : s?.cuerpo ?? { ...cuerpoSano(), agua: 60 + w.azar() * 35, comida: 60 + w.azar() * 35 }, s?.cansancio ?? w.azar() * 25, s?.brazos ?? [], caracterDe(def, epoca));
      Object.assign(p, { fe: s?.fe ?? 50, practica: s?.practica ?? {}, recuerdos: s?.recuerdos ?? [], mano: s?.mano ?? null, mayor: !!s?.mayor, sabe: s?.sabe ?? [], desde: s?.desde ?? w.reloj.dias, achaque: s?.achaque ?? null });
      p.cumplir(w.reloj.dias, w.reloj.def.diasPorAnio);
      p.tarea = s?.encargo ?? null;
      p.lado = i % 2 ? 1 : -1;
      this.personas.push(p);
    });
    this.vistos = new Set(g?.vistos ?? epoca.tribu.oficios.flatMap((id) => epoca.tecnicas.find((t) => t.id === id)!.piezas.map((p) => p.objeto)));
    this.hechas = new Set(g?.hechas ?? epoca.tribu.oficios);
    this.pedidos = new Pedidos(this, g?.pedidos ?? []);
    this.ingenio = new Ingenio(this, g?.ingenio);
    if (!g) this.mantener();
    for (const l of this.almacenes) for (const o of l.guarda!) this.ver(o);
    this.ultimoDia = Math.floor(w.reloj.dias);
  }

  guardar(): TribuGuardada {
    return { campamento: this.campamento, personas: this.personas.map((p) => p.guardar()), senderos: this.andares.guardar(), nuevas: this.nuevas, idas: this.idas, obra: this.obra, ingenio: this.ingenio.g, pedidos: this.pedidos.lista, vistos: [...this.vistos], hechas: [...this.hechas] };
  }
  get tu(): Persona {
    return this.personas.find((p) => p.def.tu)!;
  }

  /** Alguien se une. Aparece donde se le diga y se acerca al fuego. */
  sumar(def: PersonaDef, x: number, z: number): Persona {
    const c = this.campamento;
    const e = estadoInicial(x, this.suelo(x, z), z, Math.atan2(c.x - x, c.z - z));
    const p = new Persona(def, new Personaje(e, this.w.entorno, this.w.limite), inventarioVacio(), { ...cuerpoSano(), agua: 70, comida: 60 }, 20, [], caracterDe(def, this.w.epoca));
    p.desde = this.w.reloj.dias;
    p.lado = this.personas.length % 2 ? 1 : -1;
    this.nuevas.push(def);
    this.personas.push(p);
    this.empezar(p, { que: 'descansar', ...this.asiento(p), cerca: 0.8, dura: 25, prisa: false, porque: 'Acaba de llegar' });
    return p;
  }
  /** Alguien se marcha para siempre. Lo que llevaba se queda en el campamento. */
  quitar(p: Persona): void {
    const i = this.personas.indexOf(p);
    if (i < 0 || p.def.tu || p === this.dentro) return;
    this.dejar([...p.inv.carga, ...p.brazos, ...(p.mano ? [p.mano] : [])]);
    this.personas.splice(i, 1);
    const k = this.nuevas.indexOf(p.def);
    if (k >= 0) this.nuevas.splice(k, 1); else this.idas.push(p.def.id);
  }

  // ── El campamento ──
  suelo(x: number, z: number): number {
    return this.w.entorno.apoyo(x, z, 1e4);
  }
  hondo(x: number, z: number): number {
    return this.w.entorno.agua(x, z, this.ag).nivel - this.suelo(x, z);
  }
  /** Lo que cambia la altura en un círculo; infinito si hay agua. */
  desnivel(x: number, z: number, r: number): number {
    let a = Infinity, b = -Infinity;
    for (let k = 0; k < 9; k++) {
      const q = k ? r : 0, g = (k / 8) * 6.28;
      const px = x + Math.sin(g) * q, pz = z + Math.cos(g) * q, h = this.suelo(px, pz);
      if (this.hondo(px, pz) > -0.15) return Infinity;
      a = Math.min(a, h);
      b = Math.max(b, h);
    }
    return b - a;
  }
  /** Un sitio llano y seco, lo más cerca posible. */
  private fundar(c: Punto): Punto {
    let mejor = c, nota = Infinity;
    for (let r = 0; r <= 72; r += 6) for (let k = 0; k < (r ? 14 : 1); k++) {
      const x = c.x + Math.sin(k * 0.449) * r, z = c.z + Math.cos(k * 0.449) * r;
      const llano = this.desnivel(x, z, 9) + r * 0.035;
      if (llano > nota) continue;
      // Un claro es mejor que un sitio lleno de troncos.
      let estorba = 0;
      for (let i = 0; i < 24; i++) {
        const q = { x: x + Math.sin(i * 0.785) * (3 + (i % 3) * 3), z: z + Math.cos(i * 0.785) * (3 + (i % 3) * 3) };
        const { x: qx, z: qz } = q;
        this.w.entorno.separar(q, 0.9);
        if (Math.hypot(q.x - qx, q.z - qz) > 0.02 || this.w.libre?.(qx, qz, 1.8) === false) estorba++;
      }
      const n = llano + estorba * 0.3;
      if (n < nota) { nota = n; mejor = { x, z }; }
    }
    return mejor;
  }

  /** Repasa lo del campamento: nunca quita ni mueve nada de lo que haya puesto quien juega. */
  private mantener(): void {
    const { lugares, reloj } = this.w;
    const c = this.campamento;
    this.ultimoDia = Math.floor(reloj.dias);
    // De mudanza no hay campamento que cuidar.
    if (this.personas.length && this.personas.every((p) => p.viaje)) return;
    const poner = (tipo: Lugar['tipo'], g: number, r: number): void => {
      if (lugares.lista.filter((l) => l.tipo === tipo).length >= LUGARES[tipo].max) return;
      for (const o of [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1]) {
        const x = c.x + Math.sin(g + o) * r, z = c.z + Math.cos(g + o) * r;
        const hueco = tipo === 'choza' ? 3.6 : 1.6;
        if (this.desnivel(x, z, tipo === 'choza' ? 1.6 : 0.7) > 1.1 || lugares.lista.some((l) => Math.hypot(l.x - x, l.z - z) < hueco)) continue;
        if (this.w.libre?.(x, z, tipo === 'choza' ? 3 : 1.3) === false) continue;
        const p = { x, z };
        this.w.entorno.separar(p, tipo === 'choza' ? 1.7 : 0.6);
        if (Math.hypot(p.x - x, p.z - z) > 0.05) continue;
        const l = lugares.poner(tipo, x, this.suelo(x, z), z, Math.atan2(c.x - x, c.z - z));
        if (LUGARES[tipo].guarda) l.guarda = [];
        return;
      }
    };
    const aqui = (tipo: Lugar['tipo']) => lugares.lista.filter((l) => l.tipo === tipo && Math.hypot(l.x - c.x, l.z - c.z) < CASA);
    if (!aqui('hoguera').length) poner('hoguera', 0, 0);
    for (let k = aqui('choza').length; k < 3; k++) poner('choza', 0.6 + k * 2.1, 7.4);
    for (let k = aqui('cesto').length + aqui('hoyo').length; k < 2; k++) poner('cesto', 1.75 + k * 2.1, 4.6);
    // Lo que se usa se va reparando.
    for (const l of aqui('choza')) l.hasta = Math.max(l.hasta, reloj.dias + 20);
  }

  chozas(): Lugar[] {
    const c = this.campamento;
    return this.w.lugares.lista.filter((l) => l.tipo === 'choza' && Math.hypot(l.x - c.x, l.z - c.z) < CASA);
  }
  get plazas(): number { return this.chozas().length * this.porChoza; }
  /** Un hueco llano y libre para levantar algo cerca del fuego. */
  sitioEnCasa(tipo: Lugar['tipo']): { x: number; z: number; giro: number } | null {
    const c = this.campamento, choza = tipo === 'choza' || tipo === 'granero';
    for (const r of tipo === 'choza' ? [7.4, 10.6, 13.4] : choza ? [10.6, 12.6, 13.8] : [4.6, 6, 9.2, 12]) for (let k = 0; k < 22; k++) {
      const g = 0.6 + k * 0.571;
      const x = c.x + Math.sin(g) * r, z = c.z + Math.cos(g) * r;
      if (this.desnivel(x, z, choza ? 1.6 : 0.7) > 1.3) continue;
      if (this.w.lugares.lista.some((l) => Math.hypot(l.x - x, l.z - z) < (choza && l.tipo === 'choza' ? 3.7 : choza || l.tipo === 'choza' ? 2.7 : 1.5))) continue;
      const p = { x, z };
      this.w.entorno.separar(p, choza ? 1.7 : 0.6);
      if (Math.hypot(p.x - x, p.z - z) < 0.05) return { x, z, giro: Math.atan2(c.x - x, c.z - z) };
    }
    return null;
  }
  /** Por qué no se puede levantar algo ahora, o null si se puede. */
  pegaObra(tipo: Levantable): string | null {
    const q = COSTE[tipo];
    if (this.obra) return `Primero hay que acabar ${this.nombreObra(this.obra)}.`;
    if (this.w.lugares.lista.filter((l) => l.tipo === tipo).length >= LUGARES[tipo].max) return 'Ya hay de sobra.';
    const r = q.rama - this.hay('rama'), f = q.fibra - this.hay('fibra');
    if (r > 0 || f > 0) return `Falta${r > 0 ? ` leña (${r})` : ''}${r > 0 && f > 0 ? ' y' : ''}${f > 0 ? ` fibra (${f})` : ''}.`;
    return null;
  }
  /** Empieza una obra: gasta el material del almacén y deja que quien pueda se ponga a ello. */
  levantar(tipo: Levantable): string | null {
    const no = this.pegaObra(tipo);
    if (no) return no;
    const s = this.sitioEnCasa(tipo);
    if (!s) return 'No queda sitio llano junto al fuego.';
    const q = COSTE[tipo];
    this.tomar('rama', q.rama);
    this.tomar('fibra', q.fibra);
    this.obra = { tipo, ...s, y: this.suelo(s.x, s.z), hecho: 0, total: q.total };
    let n = 0;
    for (const p of [...this.personas].sort((a, b) => a.cansancio - b.cansancio)) if (n < 4 && this.disponible(p) && !p.menor) { this.aLaObra(p); n++; }
    return null;
  }
  aLaObra(p: Persona): Tarea {
    const o = this.obra!, i = this.personas.filter((q) => q !== p && q.tarea?.que === 'obra').length;
    return this.empezar(p, { que: 'obra', ...this.puesto(o, i), cerca: 0.7, dura: 1e9, prisa: false, nombre: this.nombreObra(o), porque: 'Entre varios se acaba antes' });
  }
  nombreObra(o: ObraTribu): string { return o.ingenio ? this.ingenio.def(o.ingenio).un : COSTE[o.tipo as Levantable].nombre; }
  /** Dónde se pone cada cual en una obra. En una zanja, junto a lo que se está cavando. */
  private puesto(o: ObraTribu, i: number): Punto {
    if (o.cauce) {
      const k = Math.max(0, Math.min(o.cauce.length - 1, Math.floor((o.hecho / o.total) * o.cauce.length) - (i >> 1))), [x, z] = o.cauce[k], [nx, nz] = o.cauce[Math.min(o.cauce.length - 1, k + 1)], [ax, az] = o.cauce[Math.max(0, k - 1)];
      const l = Math.hypot(nx - ax, nz - az) || 1, s = i % 2 ? -0.95 : 0.95;
      return { x: x - ((nz - az) / l) * s, z: z + ((nx - ax) / l) * s };
    }
    const g = o.giro + 1.1 + i * 1.3, r = (ESTORBO[o.tipo] ?? 0.9) + 0.3;
    return { x: o.x + Math.sin(g) * r, z: o.z + Math.cos(g) * r };
  }
  /** Si se puede contar con alguien sin quitarle un encargo. */
  disponible(p: Persona): boolean {
    return p !== this.dentro && !p.viaje && !p.tarea?.pedida && p.tarea?.que !== 'huir' && p.cuerpo.salud >= 35 && !p.achaque;
  }
  /** Mete cosas en los sitios de guardar. Devuelve lo que no ha cabido. */
  dejar(cosas: Objeto[]): Objeto[] {
    return cosas.filter((o) => {
      const l = this.almacenes.find((q) => this.cabe(q, o));
      l?.guarda!.push(o);
      if (l) this.ver(o);
      return !l;
    });
  }
  /** Apunta que algo ya se conoce. Avisa de lo que se puede hacer desde ahora. */
  ver(o: Objeto): void {
    for (const q of o.piezas) this.vistos.add(`material:${q.material}`);
    if (this.vistos.has(o.def)) return;
    const antes = this.pedidos?.descubiertas().length ?? 0;
    this.vistos.add(o.def);
    const ahora = this.pedidos?.descubiertas() ?? [];
    if (ahora.length > antes && this.personas.length) this.alSuceso({ que: 'nuevo', persona: this.tu, texto: `Ya sabéis de qué se hace: ${ahora[ahora.length - 1].un}.` });
  }
  /** Lo que alguien llevaba encima pasa a los cestos: ahora las cosas son de todos. */
  vaciarBolsas(): void {
    for (const p of this.personas) {
      if (p === this.dentro || !p.inv.carga.length) continue;
      const puesto = p.inv.puesto, mio = (o: Objeto) => !!puesto && claveDe(o) === puesto;
      const fuera = p.inv.carga.filter((o) => !mio(o));
      const quedan = [...p.inv.carga.filter(mio), ...this.dejar(fuera)];
      p.inv.carga.splice(0, p.inv.carga.length, ...quedan);
      if (!quedan.some((o) => claveDe(o) === p.inv.mano)) p.inv.mano = null;
      p.inv.barra = p.inv.barra.map((k) => (k && quedan.some((o) => claveDe(o) === k) ? k : null));
    }
  }
  /** Lo mejor que hay guardado para un trabajo, y dónde está. */
  util(nota: (o: Objeto) => number): { l: Lugar; o: Objeto } | undefined {
    let mejor: { l: Lugar; o: Objeto; n: number } | undefined;
    for (const l of this.almacenes) for (const o of l.guarda!) {
      const n = nota(o);
      if (n > 0 && (!mejor || n > mejor.n)) mejor = { l, o, n };
    }
    return mejor;
  }
  /** Para tumbar un árbol no basta el filo: hace falta algo que también pegue fuerte. */
  notaDe(a: { uso?: Uso; quita?: boolean; aguante?: number }): (o: Objeto) => number {
    const { catalogo: c } = this.w;
    return (o) => {
      const n = c.eficacia(o, a.uso!);
      return n < 0.5 || (a.uso === 'cortar' && a.quita && a.aguante! >= 8 && c.eficacia(o, 'picar') < 0.8) ? 0 : n;
    };
  }
  /** Cuánto se trae de una vez: las cestas se notan. */
  private get carga(): number {
    const n = this.almacenes.reduce((s, l) => s + l.guarda!.filter((o) => this.w.catalogo.objetos.get(o.def)?.contenedor).length, 0);
    return n > this.personas.filter((p) => p.tarea?.que === 'coger').length ? 1.6 : 1;
  }
  /** Saca del almacén hasta `n` cosas que cumplan algo. */
  sacar(vale: (o: Objeto) => boolean, n: number): Objeto[] {
    const r: Objeto[] = [];
    for (const l of this.almacenes) for (let i = l.guarda!.length - 1; i >= 0 && r.length < n; i--) if (vale(l.guarda![i])) r.push(...l.guarda!.splice(i, 1));
    return r;
  }
  /** Echa al fuego leña de los cestos. */
  avivar(n: number): void { this.arder(this.tomar('rama', n).reduce((s, o) => s + (this.w.catalogo.objetos.get(o.def)!.combustible ?? 0), 0) * this.prende); }
  /** Lo que da cada leño con lo que se sabe y con lo seca que esté la leña. */
  get prende(): number { return this.rinde * (this.ingenio.tiene('lenera') ? 1.5 : 1); }
  arder(dias: number): void {
    const f = this.hoguera, hoy = this.w.reloj.dias;
    if (f) f.hasta = Math.min(hoy + FUEGO_MAX, Math.max(f.hasta, hoy) + dias);
  }
  /** Raciones que da algo de comer. Lo crudo se asa al momento si hay fuego. */
  racion(o: Objeto): number {
    const c = this.w.catalogo.objetos.get(o.def)?.comestible;
    if (!c || c.comida <= 0) return 0;
    if (o.def === 'carne' || o.def === 'pescado') return this.hoguera && this.w.lugares.arde(this.hoguera) ? 3 : 0;
    if (c.salud! < 0) return 0;
    return Math.max(1, Math.round(c.comida / 10));
  }
  raciones(): number {
    return this.almacenes.reduce((n, l) => n + l.guarda!.reduce((s, o) => s + this.racion(o), 0), 0);
  }
  /** Gasta raciones, primero lo que antes se pasa. Devuelve cuántas ha habido. */
  gastar(n: number): number {
    let r = 0, siembra = this.ingenio.tiene('huerto') ? this.ingenio.semilla : 0;
    // Lo que se va a sembrar no se come.
    const cosas = this.almacenes.flatMap((l) => l.guarda!.filter((o) => this.racion(o) > 0 && !(o.def === 'grano' && siembra-- > 0)).map((o) => ({ l, o }))).sort((a, b) => b.o.desgaste - a.o.desgaste);
    for (const { l, o } of cosas) {
      if (r >= n) break;
      r += this.racion(o);
      l.guarda!.splice(l.guarda!.indexOf(o), 1);
    }
    return r;
  }
  /** Recoge todo para irse a vivir a otra parte: lo guardado y cuántas cosas había en pie. */
  desmontar(): { carga: Objeto[]; chozas: number; cestos: number; hoyos: number; odres?: number } {
    const c = this.campamento, { lista } = this.w.lugares;
    const r = { carga: this.almacenes.flatMap((l) => l.guarda!.splice(0)), chozas: 0, cestos: 0, hoyos: 0, odres: 0 };
    // Lo cavado se queda donde está: no se lleva a cuestas.
    const queda = ['pozo', 'tumba', 'zanja', 'balsa', 'huerto', 'cantera', 'trampas'];
    for (let i = lista.length - 1; i >= 0; i--) {
      const l = lista[i];
      if (Math.hypot(l.x - c.x, l.z - c.z) >= CASA || queda.includes(l.tipo)) continue;
      if (l.tipo === 'choza') r.chozas++;
      if (l.tipo === 'cesto') r.cestos++;
      if (l.tipo === 'hoyo') r.hoyos++;
      if (l.tipo === 'odres') r.odres++;
      lista.splice(i, 1);
    }
    this.obra = null;
    return r;
  }
  /** Vuelve a montar el campamento cerca de un punto. Devuelve lo que no ha cabido. */
  montar(x: number, z: number, d: { carga: Objeto[]; chozas: number; cestos: number; hoyos: number; odres?: number }): Objeto[] {
    this.campamento = this.fundar({ x, z });
    const { lugares } = this.w, c = this.campamento;
    lugares.poner('hoguera', c.x, this.suelo(c.x, c.z), c.z, 0);
    for (const [tipo, n] of [['choza', d.chozas], ['cesto', d.cestos], ['hoyo', d.hoyos]] as [Levantable, number][]) for (let i = 0; i < n; i++) {
      const s = this.sitioEnCasa(tipo);
      if (!s) break;
      const l = lugares.poner(tipo, s.x, this.suelo(s.x, s.z), s.z, s.giro);
      if (LUGARES[tipo].guarda) l.guarda = [];
    }
    const o = d.odres ? this.sitioEnCasa('odres') : null;
    if (o) lugares.poner('odres', o.x, this.suelo(o.x, o.z), o.z, o.giro).dato = { agua: 0 };
    return this.dejar(d.carga);
  }
  /** Deja lo que se hace y todo el mundo alrededor del fuego. */
  festejar(dias: number): void {
    this.fiesta = this.w.reloj.dias + dias;
    for (const p of this.personas) if (this.disponible(p)) this.aLaFiesta(p);
  }
  aLaFiesta(p: Persona): Tarea {
    return this.empezar(p, { que: 'fiesta', ...this.asiento(p, 3.4), cerca: 1.2, dura: 1e9, prisa: false, porque: 'Hoy se celebra' });
  }

  get hoguera(): Lugar | undefined {
    return this.w.lugares.cerca('hoguera', this.campamento.x, this.campamento.z, CASA);
  }
  get almacenes(): Lugar[] {
    const c = this.campamento;
    return this.w.lugares.lista.filter((l) => l.guarda && Math.hypot(l.x - c.x, l.z - c.z) < CASA);
  }
  esDe(o: Objeto, a: keyof typeof RESERVA): boolean {
    return this.sirve(o.def, a);
  }
  private sirve(def: string, a: keyof typeof RESERVA): boolean {
    const d = this.w.catalogo.objetos.get(def);
    if (!d) return false;
    if (a === 'comida') return !!d.comestible && d.comestible.comida > 0 && !(d.comestible.salud! < 0);
    if (a === 'rama') return !!d.combustible;
    return d.forma === (a === 'fibra' ? 'haz' : 'piedra');
  }
  /** Qué cosas valen para algo. */
  queSirve(a: Afan): string[] { return this.w.epoca.objetos.filter((o) => this.sirve(o.id, a)).map((o) => o.id); }
  hay(a: keyof typeof RESERVA): number {
    if (a === 'comida') return this.raciones();
    return this.almacenes.reduce((n, l) => n + l.guarda!.filter((o) => this.esDe(o, a)).length, 0);
  }
  cabe(l: Lugar, o: Objeto): boolean {
    const c = LUGARES[l.tipo].guarda!;
    let kg = masaDe(o), litros = this.w.catalogo.objetos.get(o.def)!.volumenL;
    for (const q of l.guarda!) { kg += masaDe(q); litros += this.w.catalogo.objetos.get(q.def)!.volumenL; }
    return kg <= c.kg && litros <= c.litros;
  }
  /** Saca del almacén hasta `n` cosas de una clase. */
  tomar(a: keyof typeof RESERVA, n: number): Objeto[] {
    const r: Objeto[] = [];
    for (const l of this.almacenes) for (let i = l.guarda!.length - 1; i >= 0 && r.length < n; i--) if (this.esDe(l.guarda![i], a)) r.push(...l.guarda!.splice(i, 1));
    return r;
  }

  // ── Paso a paso ──
  paso(dt: number): void {
    this.turno++;
    this.trazar = 1;
    this.andares.centrar(this.campamento);
    this.andares.trabajar(this.andares.listo ? 24 : 160);
    if (Math.floor(this.w.reloj.dias) !== this.ultimoDia) this.mantener();
    if (this.turno % 20 === 0) this.pedidos.repasar();
    if (this.turno % 30 === 0) this.ingenio.paso();
    else if (this.turno % 6 === 0) this.ingenio.mirar();
    if (this.turno % 6000 === 0) this.andares.borrar(6000 * dt / this.w.reloj.def.segundosPorDia);
    let decide = true;
    for (let i = 0; i < this.personas.length; i++) {
      const p = this.personas[(i + this.turno) % this.personas.length];
      p.queda = Math.max(0, p.queda - dt);
      p.noQuiere = Math.max(0, p.noQuiere - dt);
      if (p === this.dentro || p.viaje) continue;
      p.recordar();
      this.sentir(p, dt);
      this.vigilar(p, dt);
      // Pensar cuesta: como mucho una persona por paso.
      if (!p.tarea && decide) { p.tarea = this.decidir(p); decide = false; }
      this.seguir(p, dt);
    }
  }

  private get hora(): number {
    return this.w.reloj.hora;
  }
  get esNoche(): boolean {
    return this.hora > 20.5 || this.hora < 5.6;
  }

  private sentir(p: Persona, dt: number): void {
    const c = p.cuerpo;
    // El cuerpo va con el día, dure lo que dure.
    const v = (dt * 1200) / this.w.reloj.def.segundosPorDia;
    const quieta = p.tarea?.fase === 'hace' && ['descansar', 'dormir', 'charlar', 'comer'].includes(p.tarea.que);
    p.cansancio = limitar(p.cansancio + v * (p.dormida ? -0.42 : quieta ? -0.5 : p.brazos.length > 4 ? 0.085 : 0.06), 0, 100);
    // El hambre baja el ánimo y cansa, pero nadie muere: quien no aguanta más, se va.
    c.comida = Math.max(5, c.comida - v * 0.05);
    if (c.comida < 12) p.cansancio = Math.min(100, p.cansancio + v * 0.04);
    c.agua = Math.max(20, c.agua - v * (p.dormida ? 0.03 : 0.065));
    c.calor = Math.min(100, c.calor + dt * 2);
    c.mojado = Math.max(0, c.mojado - dt);
    c.salud = Math.min(100, c.salud + (p.achaque ? 0 : v * (p.dormida ? 0.2 : 0.07)));
  }

  private vigilar(p: Persona, dt: number): void {
    p.vigila -= dt;
    if (p.vigila > 0) return;
    p.vigila = 0.5 + this.w.azar() * 0.3;
    const { x, z } = p.e;
    if (p.tarea?.que === 'huir' || p.tarea?.que === 'perderse' || this.w.lugares.protege(x, z, 8)) return;
    const a = this.fiera(x, z, 20);
    if (!a || !(a.estado === 'acecha' || a.estado === 'avisa' || a.estado === 'embiste')) return;
    const f = this.hoguera ?? { ...this.campamento };
    const lejos = Math.hypot(f.x - x, f.z - z) > 160;
    const g = Math.atan2(x - a.x, z - a.z);
    const pedida = p.tarea?.pedida;
    p.piensa = null;
    this.empezar(p, { que: 'huir', x: lejos ? x + Math.sin(g) * 60 : f.x, z: lejos ? z + Math.cos(g) * 60 : f.z, cerca: 3.5, dura: 6, prisa: true, porque: `Ha visto cerca: ${a.def.nombre.toLowerCase()}` });
    // Con que avise una persona basta.
    if (!this.personas.some((q) => q !== p && q.tarea?.que === 'huir' && q.queda > 0)) p.decir(`¡${a.def.nombre}!`, 4);
    if (pedida) this.alSuceso({ que: 'peligro', persona: p, texto: `${p.def.nombre} deja el encargo: hay peligro (${a.def.nombre.toLowerCase()}).` });
  }
  fiera(x: number, z: number, r: number): Animal | undefined {
    return this.w.animales().find((a) => a.estado !== 'muerto' && a.def.caracter !== 'huye' && Math.hypot(a.x - x, a.z - z) < Math.max(r, (a.def.enfado ?? 0) * 1.2));
  }

  /** Cómo notan los animales a la gente que va por su cuenta. */
  intrusos(): (Intruso & { quien: Persona })[] {
    return this.personas.filter((p) => p !== this.dentro && !p.viaje).map((p) => {
      const e = p.e, f = this.w.lugares.protege(e.x, e.z);
      return { quien: p, x: e.x, y: e.y, z: e.z, velocidad: Math.hypot(e.vx, e.vz), agachado: p.dormida || e.agachado, aSalvo: e.modo === 'nadar' || e.modo === 'trepar', fuego: f && { x: f.x, z: f.z } };
    });
  }
  /** Le han embestido o mordido. En esta prueba nadie muere: se retira a curarse. */
  herir(p: Persona, a: Animal): void {
    p.cuerpo.salud = Math.max(15, p.cuerpo.salud - a.def.dano * 0.6);
    p.vigila = 0;
    if (p.tarea?.pedida) {
      p.fiarse(-7);
      p.acordarse(Math.floor(this.w.reloj.dias) + 1, `A ${p.def.nombre} le hirieron haciendo algo que le pediste.`, -1);
    }
    this.alSuceso({ que: 'herida', persona: p, texto: `${a.def.nombre}: ha herido a ${p.def.nombre}.` });
  }

  // ── Decidir ──
  empezar(p: Persona, t: Omit<Tarea, 'fase' | 't' | 'pedida'> & { pedida?: boolean }): Tarea {
    p.gesto = null;
    p.dormida = false;
    p.rodeo = 0;
    p.ruta = null;
    p.atasco = { t: 0, d: Infinity, veces: 0 };
    if (p.e.modo === 'descansar') p.e.modo = 'suelo';
    p.e.agachado = false;
    return (p.tarea = { fase: 'va', t: 0, pedida: false, ...t });
  }
  terminar(p: Persona, texto?: string): void {
    const t = p.tarea;
    p.tarea = null;
    p.gesto = null;
    p.e.agachado = false;
    if (t?.pedida && !t.pedido) p.fiarse(0.6);
    if (t?.pedida && texto) {
      p.decir(texto, 4);
      this.alSuceso({ que: 'hecho', persona: p, texto: `${p.def.nombre}: ${texto}` });
    }
  }
  /** Su sitio alrededor del fuego. */
  asiento(p: Persona, r = 2.5): Punto {
    const f = this.hoguera ?? this.campamento;
    const i = this.personas.indexOf(p), n = this.personas.length;
    const g = (i / n) * 6.28 + 0.3;
    // Si son muchos, en dos corros.
    if (n > 14 && i % 2) r += 1.1;
    return { x: f.x + Math.sin(g) * r, z: f.z + Math.cos(g) * r };
  }
  cama(p: Persona): Punto {
    const i = this.personas.indexOf(p);
    const k = this.porChoza;
    const ch = this.chozas()[Math.floor(i / k)];
    if (!ch) return this.asiento(p, 3.1);
    const s = ((i % k) - (k - 1) / 2) * 0.62;
    return { x: ch.x + Math.cos(ch.giro) * s, z: ch.z - Math.sin(ch.giro) * s };
  }

  private decidir(p: Persona): Tarea | null {
    p.piensa = null;
    const { azar, reloj } = this.w;
    const c = p.cuerpo;
    const s = this.asiento(p);
    if (this.fiesta > reloj.dias) return this.aLaFiesta(p);
    // Lo que ya lleva encima, primero a su sitio.
    if (p.brazos.length || p.mano) {
      const l = this.dondeGuardar(p);
      if (l) return this.empezar(p, { que: 'guardar', ...l, cerca: 1.1, dura: 1, prisa: false, porque: 'Lleva los brazos ocupados' });
      p.brazos.length = 0;
      p.mano = null;
    }
    const f = this.hoguera;
    if (f && !p.menor && f.hasta - reloj.dias < (this.esNoche ? 0.05 : this.hora > 16 ? 0.62 : 0.26) && this.hay('rama') && !this.personas.some((q) => q.tarea?.que === 'fuego')) {
      const l = this.almacenes.find((q) => q.guarda!.some((o) => this.esDe(o, 'rama')))!;
      return this.empezar(p, { que: 'fuego', x: l.x, z: l.z, cerca: 1.1, dura: 0.8, prisa: false, porque: this.esNoche || this.hora > 16 ? 'Que no se apague esta noche' : 'El fuego está bajo' });
    }
    if (this.esNoche) return this.empezar(p, { que: 'dormir', ...this.cama(p), cerca: 0.45, dura: 1e9, prisa: false, porque: 'Es de noche' });
    const piensa = (porque: string) => { p.piensa = { porque, dudas: [] }; };
    if (p.achaque) { piensa(p.achaque.de === 'edad' ? 'Ya no le quedan fuerzas para salir' : 'La fiebre no le deja levantarse'); return this.empezar(p, { que: 'descansar', ...s, cerca: 0.6, dura: 60, prisa: false, porque: p.achaque.de === 'edad' ? 'Le pesan los años' : 'Tiene fiebre' }); }
    // Se bebe antes si el agua está al lado.
    const b = c.agua < 66 ? this.beber(p.e) : undefined;
    // Al caer la tarde se prepara para la noche.
    const noche = this.hora > 17.8;
    if (c.agua < (noche ? 60 : 42) || (b && b.m < 14)) {
      if (b) { piensa('Tiene sed'); return this.aBeber(p, b, noche && c.agua > 42 ? 'Bebe antes de que anochezca' : b.m < 14 && c.agua > 42 ? 'Ya que está al lado del agua, bebe' : 'Tiene sed'); }
      c.agua = 90;
    }
    if (c.salud < 45) return this.empezar(p, { que: 'descansar', ...s, cerca: 0.6, dura: 60, prisa: false, porque: 'Se recupera de las heridas' });
    if (p.cansancio > 72) return this.empezar(p, { que: 'descansar', ...s, cerca: 0.6, dura: 55 + azar() * 40, prisa: false, porque: 'Se ha cansado' });
    if (c.comida < (noche ? 52 : 40) && this.hay('comida')) { piensa('Tiene hambre'); return this.empezar(p, { que: 'comer', ...s, cerca: 0.6, dura: 7, prisa: false, porque: c.comida < 40 ? 'Tiene hambre' : 'Cena antes de dormir' }); }
    const q = this.cuentas(), t = escoger(this, p, pensar(this, p, q)) ?? this.empezar(p, { que: 'descansar', ...s, cerca: 0.6, dura: 8, prisa: false, porque: 'No ha encontrado qué hacer' });
    const m = Math.hypot(t.x - this.campamento.x, t.z - this.campamento.z);
    // Antes de alejarse se bebe, si la sed le iba a pillar lejos.
    if (m > 40 && c.agua < 72 && b && b.m < 55 && t.que !== 'agua' && c.agua - ((m + 40) / 2) * 0.13 < 40) {
      piensa(`Va lejos: bebe antes y luego ${haciendo(p).charAt(0).toLowerCase()}${haciendo(p).slice(1)}`);
      return this.aBeber(p, b, 'Bebe antes de alejarse');
    }
    if (m > 58 && !p.menor && (t.que === 'coger' || t.que === 'lazos' || t.que === 'ir')) this.acompanar(p, t);
    return t;
  }
  /** Tan lejos es mejor ir en compañía, si hay alguien sin nada entre manos. */
  private acompanar(p: Persona, t: Tarea): void {
    const o = this.personas.find((q) => q !== p && !q.menor && this.disponible(q) && q.cansancio < 50 && q.cuerpo.agua > 50 && (!q.tarea || ['descansar', 'charlar', 'ir'].includes(q.tarea.que)) && Math.hypot(q.e.x - p.e.x, q.e.z - p.e.z) < 16);
    if (!o || this.hora > 17) return;
    this.empezar(o, { ...t, x: t.x + 1.6, z: t.z + 1.2, porque: `Acompaña a ${p.def.nombre}: es lejos para ir sin nadie` });
    o.piensa = { porque: `${p.def.nombre} iba lejos y sin compañía`, dudas: [] };
    p.decir(`${o.def.nombre}, ¿vienes?`, 3.5);
  }
  /** Cómo está la casa, según lo que ven todos. */
  cuentas(): Cuenta {
    if (!this.cuenta || this.turno > this.cuenta.hasta) this.cuenta = { c: echarCuentas(this), hasta: this.turno + 45 };
    return this.cuenta.c;
  }
  /** Lo más cerca que se puede beber y los metros que hay hasta allí. */
  beber(de: Punto): { x: number; z: number; m: number; l?: Lugar } | undefined {
    let r: { x: number; z: number; m: number; l?: Lugar } | undefined;
    for (const l of this.ingenio.aguas()) { const q = this.ingenio.donde(l), m = Math.hypot(q.x - de.x, q.z - de.z); if (!r || m < r.m) r = { ...q, m, l }; }
    if (r && r.m < 14) return r;
    const c = this.campamento, cerca = Math.hypot(de.x - c.x, de.z - c.z) < 30;
    const o = cerca ? this.charca() : this.orilla(de.x, de.z);
    if (o) { const m = Math.hypot(o.x - de.x, o.z - de.z); if (!r || m < r.m) r = { x: o.x, z: o.z, m }; }
    return r;
  }
  private aBeber(p: Persona, b: { x: number; z: number; l?: Lugar }, porque: string): Tarea {
    return this.empezar(p, { que: 'agua', x: b.x, z: b.z, cerca: b.l ? ENTORNO : 0.9, dura: 2.4, prisa: false, porque, nombre: b.l?.tipo });
  }
  /** Antes del frío se guarda más, y más todavía si hay dónde. */
  private get quiereGuardar(): number { return (this.ingenio?.estacion === 'otono' ? 2 : this.ingenio?.estacion === 'invierno' ? 1.5 : 1.25) * (this.ingenio?.tiene('granero') ? 1.7 : 1); }
  /** Lo que se procura tener, según cuánta gente haya y a qué se le dé importancia. */
  reserva(a: Afan): number {
    const pide = this.ingenio?.pide(a) ?? 0;
    return pide + RESERVA[a] * (a === 'comida' ? this.quiereGuardar : 1) * (a === 'comida' ? this.personas.length / 12 : a === 'piedra' ? 1 : 1 + (this.personas.length - 12) / 30) * (this.reparto[a] > 0 ? 1.6 : 1);
  }
  alrededor(a: number, b: number): Punto {
    const c = this.campamento;
    for (let k = 0; k < 8; k++) {
      const g = this.w.azar() * 6.28, r = a + this.w.azar() * (b - a);
      const x = c.x + Math.sin(g) * r, z = c.z + Math.cos(g) * r;
      if (this.hondo(x, z) < -0.1) return { x, z };
    }
    return { ...c };
  }

  /** Una técnica que ya se practica en casa, si hay con qué y no sobra lo que da. */
  oficio(): TecnicaDef | undefined {
    const todo = this.almacenes.flatMap((l) => l.guarda!);
    return this.w.epoca.tecnicas.find((t) => this.w.epoca.tribu.oficios.includes(t.id) && todo.filter((o) => o.def === t.resultado.objeto).length < 10
      && t.piezas.every((q) => todo.filter((o) => o.def === q.objeto).length >= t.piezas.filter((r) => r.objeto === q.objeto).reduce((n, r) => n + r.cuantos, 0)));
  }

  buscar(p: Persona, a: keyof typeof RESERVA, porque: string): Tarea | null {
    if (!this.almacenes.some((l) => this.hueco(l) > 0.06)) return null;
    const objetos = this.queSirve(a);
    const c = this.campamento;
    // Primero adonde recuerda que había; si no, a probar suerte donde no conste que esté vacío.
    const conoce = mejorSitio(this, p, a);
    let s = conoce && this.fuente(conoce.x, conoce.z, 24, objetos, c);
    if (conoce && !s) p.anotar(a, conoce.x, conoce.z, 0, this.w.reloj.dias);
    for (let k = 0; !s && k < 3; k++) {
      const g = this.w.azar() * 6.28, r = 12 + this.w.azar() * (p.menor ? 20 : 50 + k * 20), q = { x: c.x + Math.sin(g) * r, z: c.z + Math.cos(g) * r };
      if (agotado(this, p, a, q)) continue;
      s = this.fuente(q.x, q.z, p.menor ? 40 : 60, objetos, c);
      if (s && agotado(this, p, a, s)) s = undefined;
    }
    if (conoce && s && this.w.azar() < 0.35) porque = `${porque}. Recuerda un buen sitio`;
    // Cuando lo de alrededor escasea, se vive de liebres y perdices.
    if (a === 'comida' && !p.menor && (!s || (this.hay('comida') < this.reserva(a) * 0.6 && this.w.azar() < 0.4))) {
      for (let i = 0; i < 6; i++) {
        const q = this.alrededor(45, 95);
        if (this.seLlega(c, q)) return this.empezar(p, { que: 'lazos', ...q, cerca: 1.5, dura: 24, prisa: false, nombre: 'caza menor', porque: 'Cerca queda poco que recoger: a ver si cae una liebre' });
      }
    }
    if (!s || Math.hypot(s.x - c.x, s.z - c.z) > (p.menor ? 48 : SALIDA)) return null;
    return this.empezar(p, { que: 'coger', ...s, cerca: 1.1, dura: 1.3, prisa: false, objetos, quedan: p.menor ? 3 : 6, nombre: NOMBRE[a], porque });
  }
  /** Parte libre de un almacén. */
  hueco(l: Lugar): number {
    const c = LUGARES[l.tipo].guarda!;
    let kg = 0, litros = 0;
    for (const o of l.guarda!) { kg += masaDe(o); litros += this.w.catalogo.objetos.get(o.def)!.volumenL; }
    return 1 - Math.max(kg / c.kg, litros / c.litros);
  }
  /** Lo más cercano que da alguno de esos objetos con las manos y al que se llega sin nadar. */
  fuente(x: number, z: number, radio: number, objetos: string[], desde: Punto, material?: string): Punto | undefined {
    const cogidas = this.personas.filter((p) => p.tarea?.que === 'coger').map((p) => p.tarea!);
    let tanteos = 0;
    return this.w.recursos.masCercano(x, z, radio, (a) => !a.uso && a.da.some((d) => objetos.includes(d.objeto) && (!material || d.material === material)),
      (px, pz) => !cogidas.some((t) => Math.hypot(t.x - px, t.z - pz) < 1.2) && ++tanteos < 60 && this.seLlega(desde, { x: px, z: pz }));
  }
  /** Si se llega andando sin agua honda ni paredes y sin dar una vuelta enorme. */
  seLlega(a: Punto, b: Punto): boolean {
    // Desde casa se sabe lo que hay que andar de verdad, con sus rodeos.
    const c = this.campamento, m = Math.hypot(a.x - c.x, a.z - c.z) < 6 ? this.andares.desdeCasa(b.x, b.z) : undefined;
    if (m !== undefined) return m < Math.hypot(b.x - a.x, b.z - a.z) * 2.4 + 30;
    return this.recto(a, b);
  }
  /** Si se llega en línea recta. */
  private recto(a: Punto, b: Punto): boolean {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 4);
    let antes = this.suelo(a.x, a.z);
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n;
      const h = this.suelo(x, z);
      if (this.hondo(x, z) > 0.9 || Math.abs(h - antes) > (d / n) * 0.85) return false;
      antes = h;
    }
    return true;
  }
  /** El agua más cercana a un punto. */
  orilla(x: number, z: number, radio = 260, salada = false): Punto | undefined {
    for (let r = 0; r < radio; r += r < 40 ? 3 : 7) for (let k = 0; k < (r ? 16 : 1); k++) {
      const g = (k / 16) * 6.28 + r;
      const px = x + Math.sin(g) * r, pz = z + Math.cos(g) * r;
      if (Math.max(Math.abs(px), Math.abs(pz)) > this.w.limite || this.hondo(px, pz) < 0.06 || (this.ag.salada && !salada)) continue;
      // Desde dentro del agua se vuelve hacia quien viene hasta que apenas moja.
      let q = { x: px, z: pz };
      for (let s = 0; s < 14 && this.hondo(q.x, q.z) > 0.12; s++) q = { x: q.x - Math.sin(g) * 0.5, z: q.z - Math.cos(g) * 0.5 };
      return q;
    }
    return undefined;
  }
  /** Se cuentan dónde han visto las cosas. */
  private contarse(p: Persona, t: Tarea): void {
    const o = this.personas.find((q) => q.def.id === t.con);
    if (!o) return;
    contarse(p, o);
    const s = contarse(o, p);
    if (s && o.queda <= 0 && this.w.azar() < 0.5) o.decir(`${s.n > 0.6 ? 'Hay muchas' : 'Aún quedan'} ${NOMBRE[s.a] === 'comida' ? 'cosas de comer' : NOMBRE[s.a]} hacia ${this.haciaDe(s)}.`, 4.5);
  }
  /** Por dónde cae un sitio visto desde casa. */
  haciaDe(q: Punto): string {
    const c = this.campamento, g = (Math.atan2(q.x - c.x, -(q.z - c.z)) * 180) / Math.PI;
    return ['el norte', 'el este', 'el sur', 'el oeste'][Math.round(((g + 360) % 360) / 90) % 4];
  }
  /** Al llegar mira qué hay y se lo aprende. */
  private otear(p: Persona): void {
    let nuevo: Afan | undefined;
    for (const a of ANSIAS) {
      const s = this.fuente(p.e.x, p.e.z, 22, this.queSirve(a), this.campamento);
      if (!s) continue;
      if (this.cuentas().falta[a] > 0.4 && !mejorSitio(this, p, a)) nuevo = a;
      p.anotar(a, s.x, s.z, 0.55, this.w.reloj.dias);
    }
    if (nuevo) p.decir(`¡Aquí hay ${NOMBRE[nuevo]}!`, 4);
  }
  /** El agua dulce más cercana a casa, sin contar lo inventado. */
  charca(): Punto | undefined {
    const c = this.campamento;
    if (!this.charco || Math.hypot(this.charco.casa.x - c.x, this.charco.casa.z - c.z) > 3) this.charco = { casa: { ...c }, a: this.orilla(c.x, c.z) };
    return this.charco.a;
  }
  dondeGuardar(p: Persona): Punto | undefined {
    const l = this.almacenes.filter((q) => this.cabe(q, p.brazos[0] ?? p.mano!)).sort((a, b) => Math.hypot(a.x - p.e.x, a.z - p.e.z) - Math.hypot(b.x - p.e.x, b.z - p.e.z))[0];
    return l && { x: l.x, z: l.z };
  }

  // ── Hacer ──
  gesto(p: Persona, tipo: GestoTipo, dura: number, labor?: Labor): void {
    p.gesto = { tipo, t: 0, dura, labor };
  }

  private seguir(p: Persona, dt: number): void {
    const t = p.tarea;
    const e = p.e;
    if (!t) { this.quieta(p, dt); return; }
    t.t += dt;
    if (t.que === 'dormir' && !this.esNoche && t.t > (this.personas.indexOf(p) % 5) * 9 && this.hora < 12) { this.terminar(p); p.dormida = false; e.modo = 'suelo'; return; }
    if (t.que === 'dormir' && t.fase === 'hace' && !p.menor && this.turno % 60 === this.personas.indexOf(p) && this.hoguera && this.hoguera.hasta - this.w.reloj.dias < 0.04 && this.hay('rama') && !this.personas.some((q) => q.tarea?.que === 'fuego')) {
      this.terminar(p);
      p.dormida = false;
      return;
    }
    if (t.fase !== 'hace') {
      const llega = this.andar(p, t, dt);
      if (llega === null) {
        if (t.pedida) {
          p.decir('Por aquí no hay quien pase.', 5);
          this.alSuceso({ que: 'noLlega', persona: p, texto: `${p.def.nombre} no encuentra por dónde pasar.` });
        }
        this.terminar(p);
        return;
      }
      if (!llega) { if (t.que === 'cazar') this.rastrear(p, t); return; }
      t.t = 0;
      if (t.luego && !this.tomarUtil(p, t)) return;
      if (t.que === 'buscar' && !this.encuentra(p, t)) return;
      if (t.fase === 'vuelve') this.entregar(p, t);
      else {
        t.fase = 'hace';
        this.colocarse(p, t);
      }
      return;
    }
    if (p.gesto) {
      const antes = p.gesto.t;
      p.gesto.t += dt / p.gesto.dura;
      if (p.gesto.tipo === 'coger' && t.que === 'coger' && antes < 0.5 && p.gesto.t >= 0.5) this.recoger(p, t);
      if (['util', 'cazar'].includes(t.que) && antes < 0.5 && p.gesto.t >= 0.5) this.golpe(p, t);
      if (!p.gesto) return;
      if (p.gesto.t >= 1) p.gesto = p.gesto.labor && t.t < t.dura ? { ...p.gesto, t: 0 } : null;
    }
    const mira = t.que === 'charlar' ? this.personas.find((q) => q.def.id === t.con)?.e : t.que === 'mirar' ? t : ['descansar', 'comer', 'oficio', 'huir'].includes(t.que) ? this.hoguera : undefined;
    if (mira) e.rumbo = acercarAngulo(e.rumbo, Math.atan2(mira.x - e.x, mira.z - e.z), 4, dt);
    if (t.que === 'ir' && Math.floor(t.t / 4) !== Math.floor((t.t - dt) / 4)) t.quedan = this.w.azar() * 6.28;
    if (t.que === 'ir' && t.quedan !== undefined) e.rumbo = acercarAngulo(e.rumbo, t.quedan, 2.5, dt);
    if (t.que === 'obra') {
      const o = this.obra;
      if (!o) { this.terminar(p); return; }
      e.rumbo = acercarAngulo(e.rumbo, Math.atan2(o.x - e.x, o.z - e.z), 4, dt);
      if (!p.gesto) this.gesto(p, 'fabricar', 3, 'montar');
      // Con la zanja se avanza: cada cual sigue a lo que queda por cavar.
      if (o.cauce && t.t > 3) { const i = this.personas.filter((q) => q.tarea?.que === 'obra').indexOf(p), q = this.puesto(o, i); if (Math.hypot(q.x - t.x, q.z - t.z) > 3) { Object.assign(t, q, { fase: 'va', t: 0 }); p.gesto = null; return; } }
      o.hecho += dt * (0.75 + destreza(p, 'manos') * 0.5);
      practicar(p, 'manos', dt / 60);
      if (o.hecho >= o.total) this.acabarObra(p);
    }
    if (t.que === 'fiesta') {
      if (this.fiesta < this.w.reloj.dias) { this.terminar(p); return; }
      this.bailar(p, dt);
      return;
    }
    if (t.que === 'util' || t.que === 'cazar') {
      e.rumbo = acercarAngulo(e.rumbo, Math.atan2(t.x - e.x, t.z - e.z), 7, dt);
      this.quieta(p, dt);
      if (!p.gesto) this.faenar(p, t);
      return;
    }
    this.quieta(p, dt);
    if (t.t >= t.dura && !p.gesto) this.rematar(p, t);
  }

  private acabarObra(p: Persona): void {
    const o = this.obra!;
    if (o.ingenio && !this.ingenio.acaba(o, p)) return;
    this.obra = null;
    if (o.ingenio) { for (const q of this.personas) if (q.tarea?.que === 'obra') this.terminar(q); return; }
    const l = this.w.lugares.poner(o.tipo, o.x, o.y, o.z, o.giro);
    if (LUGARES[o.tipo].guarda) l.guarda = [];
    for (const q of this.personas) if (q.tarea?.que === 'obra') this.terminar(q);
    this.alSuceso({ que: 'obra', persona: p, texto: `Ya está en pie: ${COSTE[o.tipo as Levantable].nombre}.` });
  }
  /** En corro alrededor del fuego, sin prisa y dando algún salto. */
  private bailar(p: Persona, dt: number): void {
    const f = this.hoguera ?? this.campamento, e = p.e, i = this.personas.indexOf(p);
    const r = this.personas.length > 14 && i % 2 ? 4.5 : 3.4;
    const g = (i / this.personas.length) * 6.28 + this.w.reloj.dias * 480 * (i % 2 && r > 4 ? -0.7 : 1);
    const x = f.x + Math.sin(g) * r, z = f.z + Math.cos(g) * r, d = Math.hypot(x - e.x, z - e.z) || 1, v = Math.min(d / dt, 2.2);
    const s = r > 4 && i % 2 ? -1 : 1;
    e.modo = 'suelo';
    e.vx = ((x - e.x) / d) * v;
    e.vz = ((z - e.z) / d) * v;
    e.x += e.vx * dt;
    e.z += e.vz * dt;
    e.y = this.suelo(e.x, e.z) + Math.max(0, Math.sin(this.w.reloj.dias * 9000 + i * 1.7)) ** 2 * 0.22;
    e.rumbo = acercarAngulo(e.rumbo, g + (Math.PI / 2) * s, 6, dt);
  }

  // ── Trabajar con herramientas ──
  /** Ha llegado al cesto: coge la herramienta y sigue hacia el trabajo. */
  private tomarUtil(p: Persona, t: Tarea): boolean {
    const u = t.que === 'util' ? this.util(this.notaDe(this.manera(t) ?? {})) : t.que === 'cazar' ? this.util(this.notaLanza) : this.util(this.notaPesca);
    if (!u) { this.terminar(p, t.que === 'util' ? 'ya no queda herramienta para eso.' : t.que === 'cazar' ? 'ya no queda ninguna lanza.' : 'ya no queda con qué pescar.'); return false; }
    u.l.guarda!.splice(u.l.guarda!.indexOf(u.o), 1);
    if (p.mano) this.dejar([p.mano]);
    p.mano = u.o;
    Object.assign(t, t.luego, { t: 0, cerca: t.quedan ?? 1.2 });
    t.quedan = undefined;
    t.luego = undefined;
    p.atasco = { t: 0, d: Infinity, veces: 0 };
    return false;
  }
  notaLanza = (o: Objeto): number => (this.w.catalogo.eficacia(o, 'clavar') > 0.6 ? this.w.catalogo.eficacia(o, 'clavar') : 0);
  notaPesca = (o: Objeto): number => (this.w.catalogo.objetos.get(o.def)?.pesca ? 5 : this.notaLanza(o) / 2);
  private manera(t: Tarea): Aprovechamiento | undefined {
    const e = this.w.epoca;
    return [...e.flora, ...e.rocas, ...e.sueltos, ...e.lejanas].find((x) => x.id === t.material)?.aprovechar?.find((a) => a.id === t.accion);
  }
  private ejemplar(p: Persona, t: Tarea): Blanco | undefined {
    return this.w.recursos.alAlcance(p.e.x, p.e.y, p.e.z, 3.5).find((b) => b.clave === t.clave);
  }
  /** Sigue dando golpes, o acaba si ya no queda nada que sacar. */
  private faenar(p: Persona, t: Tarea): void {
    if (t.que === 'util') {
      const b = this.ejemplar(p, t), a = b?.elemento.aprovechar?.find((q) => q.id === t.accion);
      if (p.mano && b && a && this.w.recursos.disponible(b.clave, a) && (t.quedan ?? 0) < 3) {
        t.aguante ??= a.aguante! * (a.quita ? Math.max(0.6, b.escala) : 1);
        this.gesto(p, 'golpe', 0.62);
        return;
      }
      this.volverCon(p, t, `aquí ya no queda ${t.nombre}.`);
      return;
    }
    const a = this.w.animales().find((q) => q.id === t.animal);
    if (!a) { this.volverCon(p, t, 'se me ha escapado.'); return; }
    if (a.estado === 'muerto') {
      if (Math.hypot(a.x - p.e.x, a.z - p.e.z) > 2.4) { Object.assign(t, { x: a.x, z: a.z, cerca: 1.6, fase: 'va', t: 0 }); return; }
      this.gesto(p, 'fabricar', 3.4, 'raspar');
      return;
    }
    if ((t.quedan ?? 0) >= 4 || Math.hypot(a.x - p.e.x, a.z - p.e.z) > 17) { Object.assign(t, { fase: 'va', t: 0 }); if ((t.quedan ?? 0) >= 4) this.volverCon(p, t, 'se me ha escapado.'); return; }
    this.gesto(p, 'lanzar', 0.6);
  }
  private golpe(p: Persona, t: Tarea): void {
    const { catalogo: cat, epoca } = this.w;
    const gasta = () => {
      const o = p.mano;
      if (!o) return;
      o.desgaste += cat.gastoPorGolpe(o);
      if (o.desgaste < 1) return;
      p.mano = null;
      const palo = o.piezas.find((q) => q.rol === 'mango');
      if (palo) p.brazos.push(cat.simple('rama', palo.material));
      this.alSuceso({ que: 'rompe', persona: p, texto: `A ${p.def.nombre} se le ha roto: ${cat.nombre(o).toLowerCase()}.` });
    };
    if (t.que === 'util') {
      const b = this.ejemplar(p, t), a = b?.elemento.aprovechar?.find((q) => q.id === t.accion);
      if (!b || !a || !p.mano) return;
      const m: Mana = a.uso === 'picar' ? 'piedra' : 'talar', d = Math.hypot(b.x - p.e.x, b.z - p.e.z) || 1, k = Math.max(0, d - b.distancia) / d;
      t.aguante! -= cat.eficacia(p.mano, a.uso!) * (0.7 + 0.6 * destreza(p, m));
      this.alFaenar({ que: 'golpe', x: b.x + (p.e.x - b.x) * k, y: p.e.y + 0.7, z: b.z + (p.e.z - b.z) * k, color: cat.materiales.get(a.da[0].material)!.color, blanco: b });
      gasta();
      if (t.aguante! > 0) return;
      t.aguante = undefined;
      t.quedan = (t.quedan ?? 0) + 1;
      practicar(p, m);
      const fuera = this.w.recursos.aprovechar(b, a);
      const escala = a.quita ? limitar(b.escala, 0.5, 1.4) : 1;
      for (const q of a.da) for (let i = Math.max(1, Math.round((q.min + (q.max - q.min) * this.w.azar()) * escala)); i > 0; i--) p.brazos.push(cat.simple(q.objeto, q.material));
      if (fuera) { this.alFaenar({ que: 'cae', blanco: b, rumbo: Math.atan2(b.x - p.e.x, b.z - p.e.z) }); this.volverCon(p, t, ''); }
      return;
    }
    const a = this.w.animales().find((q) => q.id === t.animal);
    if (!a) return;
    if (a.estado === 'muerto') {
      for (const d of a.def.da) for (let i = Math.round(d.min + (d.max - d.min) * this.w.azar()); i > 0; i--) p.brazos.push(cat.simple(d.objeto, d.material));
      this.w.retirar?.(a);
      practicar(p, 'cazar', 2);
      this.volverCon(p, t, '');
      return;
    }
    t.quedan = (t.quedan ?? 0) + 1;
    if (!p.mano) return;
    const m = destreza(p, 'cazar');
    practicar(p, 'cazar', 0.4);
    if (this.w.azar() < 0.34 + 0.55 * m) {
      this.alFaenar({ que: 'da', animal: a });
      this.w.golpear?.(a, cat.golpe(p.mano) * epoca.objetos.find((o) => o.id === p.mano!.def)!.lanzable!.dano * (0.8 + 0.5 * m), p.e);
    } else this.w.espantar?.(a, p.e);
    gasta();
  }
  /** Va detrás de la pieza, agachado cuando está cerca. */
  private rastrear(p: Persona, t: Tarea): void {
    if (t.fase !== 'va' || t.luego) return;
    const a = this.w.animales().find((q) => q.id === t.animal);
    if (!a || t.t > 95 || Math.hypot(a.x - this.campamento.x, a.z - this.campamento.z) > 330) { this.volverCon(p, t, 'se me ha escapado.'); return; }
    t.x = a.x;
    t.z = a.z;
    const d = Math.hypot(a.x - p.e.x, a.z - p.e.z);
    t.cerca = a.estado === 'muerto' ? 1.6 : 9.5;
    p.e.agachado = a.estado !== 'muerto' && a.estado !== 'huye' && d < 34 && p.e.modo === 'suelo';
  }
  /** De vuelta al cesto con lo que lleve; si no lleva nada, lo dice. */
  volverCon(p: Persona, t: Tarea, nada: string): void {
    p.e.agachado = false;
    const l = this.dondeGuardar(p) ?? this.almacenes[0];
    if (!l || (!p.brazos.length && !p.mano)) { this.terminar(p, nada || 'ya está.'); return; }
    if (!p.brazos.length && nada) { this.terminar(p, nada); return; }
    p.gesto = null;
    Object.assign(t, { x: l.x, z: l.z, cerca: 1.4, fase: 'vuelve', t: 0 });
    p.atasco = { t: 0, d: Infinity, veces: 0 };
  }
  /** Ha llegado hasta quien buscaba, si no se ha movido. Vuelven juntos. */
  private encuentra(p: Persona, t: Tarea): boolean {
    const q = this.personas.find((o) => o.def.id === t.con);
    if (!q || q.tarea?.que !== 'perderse') { this.terminar(p, 'ya está en casa.'); return false; }
    if (Math.hypot(q.e.x - p.e.x, q.e.z - p.e.z) > 5) { Object.assign(t, { x: q.e.x, z: q.e.z }); return false; }
    practicar(p, 'rastrear', 2);
    const c = this.campamento;
    this.empezar(q, { que: 'ir', x: c.x + 2, z: c.z + 2, cerca: 2.5, dura: 2, prisa: true, porque: `Vuelve a casa con ${p.def.nombre}` });
    q.decir('¡Estoy aquí!', 5);
    this.empezar(p, { que: 'ir', x: c.x - 2, z: c.z + 2, cerca: 2.5, dura: 2, prisa: false, porque: `Trae de vuelta a ${q.def.nombre}` });
    this.alSuceso({ que: 'hecho', persona: p, texto: `${p.def.nombre} ha encontrado a ${q.def.nombre}. Vuelven a casa.` });
    return false;
  }

  private quieta(p: Persona, dt: number): void {
    const e = p.e;
    // Sentada o tumbada no hace falta física; de pie, solo hasta frenar.
    if (e.modo === 'descansar' || (e.modo === 'suelo' && Math.hypot(e.vx, e.vz) < 0.02 && !e.vy)) { e.vx = e.vz = 0; return; }
    p.mov.paso(SIN_ORDENES, dt);
  }

  /** Lo que se ve al ponerse a ello. */
  private colocarse(p: Persona, t: Tarea): void {
    const e = p.e;
    if (t.que === 'descansar' || t.que === 'comer') e.modo = 'descansar';
    if (t.que === 'dormir') {
      p.dormida = true;
      Object.assign(e, { x: t.x, z: t.z, y: this.w.entorno.apoyo(t.x, t.z, e.y), vx: 0, vz: 0 });
      const c = this.hoguera ?? this.campamento;
      e.rumbo = Math.atan2(c.x - e.x, c.z - e.z);
    }
    if (['acarrear', 'limpiar', 'sembrar', 'segar', 'revisar', 'sacar'].includes(t.que)) this.gesto(p, t.que === 'acarrear' ? 'coger' : 'fabricar', t.que === 'acarrear' ? 1.4 : 2.6, t.que === 'sacar' ? 'picar' : 'raspar');
    if (['coger', 'agua', 'guardar', 'fuego'].includes(t.que)) this.gesto(p, 'coger', t.que === 'coger' ? 1.3 : 0.9);
    if (t.que === 'pescar' || t.que === 'velar' || t.que === 'perderse') e.modo = 'descansar';
    if (t.que === 'comer') { this.gesto(p, 'comer', 1.6); t.quedan = this.gastar(COMIDA); }
    if (t.que === 'oficio') this.gesto(p, 'fabricar', 5, laborDe(this.w.epoca.tecnicas.find((q) => q.id === t.tecnica)!, this.w.epoca));
  }

  private blanco(x: number, z: number, y: number, alcance: number, objetos: string[], material?: string): { b: Blanco; a: NonNullable<Blanco['elemento']['aprovechar']>[number] } | undefined {
    for (const b of this.w.recursos.alAlcance(x, y, z, alcance).sort((q, r) => q.distancia - r.distancia)) {
      const a = b.elemento.aprovechar!.find((q) => !q.uso && q.da.some((d) => objetos.includes(d.objeto) && (!material || d.material === material)) && this.w.recursos.disponible(b.clave, q));
      if (a) return { b, a };
    }
    return undefined;
  }
  private recoger(p: Persona, t: Tarea): void {
    const q = this.blanco(p.e.x, p.e.z, p.e.y, 2.2, t.objetos!, t.material);
    if (!q) return;
    this.w.recursos.aprovechar(q.b, q.a);
    // En invierno el campo da poco de comer; en otoño, lo que más.
    const da = this.sirve(q.a.da[0].objeto, 'comida') ? this.temporada : 1;
    for (const d of q.a.da) for (let i = Math.floor((d.min + (d.max - d.min) * this.w.azar()) * da + this.w.azar() * 0.99); i > 0; i--) p.brazos.push(this.w.catalogo.simple(d.objeto, d.material));
    t.quedan!--;
    practicar(p, 'recoger', 0.3);
  }
  get temporada(): number { return { primavera: 0.85, verano: 1, otono: 1.25, invierno: 0.45 }[this.ingenio.estacion] * (1 - 0.25 * this.ingenio.cansada); }
  /** Más de lo mismo sin alejarse, o de vuelta con lo que haya. */
  private rematar(p: Persona, t: Tarea): void {
    if (t.que === 'coger') {
      const s = t.quedan! > 0 && p.brazos.length < 14 * this.carga ? this.fuente(p.e.x, p.e.z, 22, t.objetos!, p.e, t.material) : undefined;
      const af = ANSIAS.find((a) => NOMBRE[a] === t.nombre);
      if (af && !s) p.anotar(af, p.e.x, p.e.z, p.brazos.length > 4 ? p.brazos.length / 14 : 0, this.w.reloj.dias);
      if (s) { Object.assign(t, s, { fase: 'va', t: 0 }); p.atasco = { t: 0, d: Infinity, veces: 0 }; return; }
      if (!p.brazos.length) {
        this.terminar(p, `aquí ya no queda ${t.nombre}.`);
        return;
      }
      const l = t.alFuego ? this.hoguera : this.dondeGuardar(p);
      if (!l) { this.terminar(p, 'no cabe más en los cestos. Me lo quedo.'); return; }
      Object.assign(t, { x: l.x, z: l.z, cerca: 1.4, fase: 'vuelve', t: 0 });
      p.atasco = { t: 0, d: Infinity, veces: 0 };
      return;
    }
    if (t.que === 'lazos') {
      if (this.w.azar() < 0.2) { this.terminar(p); return; }
      for (let i = 0; i < 2; i++) p.brazos.push(this.w.catalogo.simple('carne', 'carne'));
      const l = this.dondeGuardar(p);
      if (!l) { this.terminar(p); return; }
      Object.assign(t, { x: l.x, z: l.z, cerca: 1.4, fase: 'vuelve', t: 0 });
      p.atasco = { t: 0, d: Infinity, veces: 0 };
      return;
    }
    if (t.que === 'pescar') {
      const n = Math.floor(this.w.azar() * 2.2 + destreza(p, 'rastrear') * 2.4 + (this.w.catalogo.objetos.get(p.mano?.def ?? '')?.pesca ? 1 : 0));
      for (let i = 0; i < n; i++) p.brazos.push(this.w.catalogo.simple('pescado', 'pescado'));
      practicar(p, 'rastrear');
      p.e.modo = 'suelo';
      this.volverCon(p, t, 'hoy no pican.');
      return;
    }
    if (t.que === 'velar') {
      const q = this.personas.find((o) => o.def.id === t.con);
      if (q) q.cuerpo.salud = Math.min(100, q.cuerpo.salud + 24);
    }
    if (t.que === 'perderse') {
      p.cuerpo.salud = Math.max(20, p.cuerpo.salud - 8);
      p.cansancio = Math.min(100, p.cansancio + 30);
      p.e.modo = 'suelo';
      this.alSuceso({ que: 'hecho', persona: p, texto: `${p.def.nombre} ha encontrado el camino a casa, con frío y mucho miedo.` });
    }
    if (t.que === 'fuego') {
      const f = this.hoguera;
      p.brazos.push(...this.tomar('rama', 4));
      if (!f || !p.brazos.length) { this.terminar(p, 'no queda leña.'); return; }
      Object.assign(t, { x: f.x, z: f.z, cerca: 1.4, fase: 'vuelve', t: 0, alFuego: true });
      return;
    }
    if (t.que === 'guardar') { this.entregar(p, t); return; }
    if (this.ingenio.remata(p, t)) return;
    if (t.que === 'agua') { p.cuerpo.agua = 100; this.ingenio.bebe(p); }
    if (t.que === 'charlar') this.contarse(p, t);
    if (t.que === 'ir') this.otear(p);
    if (t.que === 'comer') p.cuerpo.comida = Math.min(100, p.cuerpo.comida + 28 * Math.min(COMIDA, t.quedan ?? 0));
    if (t.que === 'oficio') this.fabricar(t.tecnica!, p, t);
    if (p.e.modo === 'descansar') p.e.modo = 'suelo';
    const fin: Partial<Record<Tarea['que'], string>> = { ir: 'no veo nada raro por aquí.', agua: 'ya he bebido.', descansar: 'ya estoy mejor.', mirar: `ya sé algo más: ${t.nombre}.` };
    this.terminar(p, fin[t.que]);
  }

  private entregar(p: Persona, t: Tarea): void {
    if (t.que === 'acarrear') { this.ingenio.llena(p); this.terminar(p); return; }
    if (t.alFuego || t.que === 'fuego') {
      const f = this.hoguera;
      const { dias } = this.w.reloj;
      if (f) for (let i = p.brazos.length - 1; i >= 0; i--) {
        const k = (this.w.catalogo.objetos.get(p.brazos[i].def)!.combustible ?? 0) * this.prende;
        if (!k || Math.max(0, f.hasta - dias) + k > FUEGO_MAX + 0.05) continue;
        f.hasta = Math.max(f.hasta, dias) + k;
        p.brazos.splice(i, 1);
      }
    } else for (const l of this.almacenes) {
      if (Math.hypot(l.x - p.e.x, l.z - p.e.z) > 3) continue;
      while (p.brazos.length && this.cabe(l, p.brazos[0])) { this.ver(p.brazos[0]); l.guarda!.push(p.brazos.shift()!); }
      // Una herramienta siempre encuentra hueco.
      if (p.mano) { l.guarda!.push(p.mano); p.mano = null; }
    }
    this.terminar(p, t.alFuego || t.que === 'fuego' ? 'el fuego está cuidado.' : `${t.nombre ?? 'todo'}, al cesto.`);
  }

  /** Con lo del almacén y las mismas reglas que al fabricar en persona. */
  private fabricar(id: string, p?: Persona, tarea?: Tarea): void {
    const t = this.w.epoca.tecnicas.find((q) => q.id === id)!;
    const l = this.almacenes;
    if (!l.length) return;
    const m = new Mochila({ ...inventarioVacio(), carga: [] }, this.w.catalogo);
    m.aMano = l.map((q) => q.guarda!);
    const taller = new Taller(this.w.epoca, m, { vistos: [], hechas: [id], ensayos: [] });
    const e = taller.sugerir(t);
    // Con qué se quiere hecho, y de mango lo más duro que haya.
    const principal = t.piezas.find((q) => q.rol === 'cabeza') ?? t.piezas[0];
    if (tarea?.material) e[principal.rol] = taller.candidatos(t, principal.rol).find((q) => q.objetos[0].piezas[0].material === tarea.material)?.clave ?? e[principal.rol];
    const palo = t.piezas.find((q) => q.rol === 'mango');
    if (palo) e.mango = taller.candidatos(t, 'mango').filter((q) => q.objetos.length >= palo.cuantos).sort((a, b) => (m.cat.materiales.get(b.objetos[0].piezas[0].material)!.tenacidad ?? 0) - (m.cat.materiales.get(a.objetos[0].piezas[0].material)!.tenacidad ?? 0))[0]?.clave ?? e.mango;
    if (!taller.alcanza(t, e)) return;
    const r = taller.intentar(t, e, true);
    if (!r?.bien) return;
    this.hechas.add(id);
    const mana: Mana = laborDe(t, this.w.epoca) === 'picar' ? 'piedra' : 'manos';
    // Unas manos con maña hacen cosas que duran; unas torpes, no tanto.
    const d = p ? destreza(p, mana) : 0.6, tosco = limitar(0.42 - d * 0.6 + (this.w.azar() - 0.5) * 0.08, 0, 0.3);
    for (const o of r.objetos) {
      if (this.w.catalogo.objetos.get(o.def)!.vida) o.desgaste = tosco;
      this.ver(o);
      (l.find((q) => this.cabe(q, o)) ?? l[0]).guarda!.push(o);
    }
    if (p) practicar(p, mana, t.piezas.length);
    if (p && tarea?.pedido) this.pedidos.hecho(tarea, p, r.objetos, tosco);
  }

  /** El siguiente punto al que mirar para llegar a su destino; null si no hay por dónde. */
  private haciaDonde(p: Persona, t: Tarea, d: number): Punto | null {
    const e = p.e, movil = t.que === 'cazar' || t.que === 'buscar';
    if (!p.ruta || Math.hypot(p.ruta.x - t.x, p.ruta.z - t.z) > (movil ? 5 : 0.6)) {
      if (d < 5) p.ruta = { x: t.x, z: t.z, l: [[t.x, t.z]], i: 0, no: false, corta: false };
      else if (this.trazar-- <= 0) return t;
      else {
        let l = this.andares.ruta(e.x, e.z, t.x, t.z), corta = false;
        if (l === undefined) {
          // Muy lejos: se va por tramos.
          const q = 130 / d;
          l = this.andares.ruta(e.x, e.z, e.x + (t.x - e.x) * q, e.z + (t.z - e.z) * q) ?? undefined;
          corta = !!l;
        }
        p.ruta = { x: t.x, z: t.z, l: l ?? [[t.x, t.z]], i: 0, no: l === null && !this.recto(e, t), corta };
      }
    }
    const r = p.ruta;
    if (r.no) return null;
    while (r.i < r.l.length - 1) {
      const [x, z] = r.l[r.i], [nx, nz] = r.l[r.i + 1], q = Math.hypot(x - e.x, z - e.z);
      if (q > 1.5 && (q > 4 || (e.x - x) * (nx - x) + (e.z - z) * (nz - z) < 0)) break;
      r.i++;
    }
    const [x, z] = r.l[r.i];
    if (r.corta && Math.hypot(x - e.x, z - e.z) < 4) { p.ruta = null; return t; }
    return { x, z };
  }

  /** Un paso hacia el punto. Devuelve si ha llegado, o null si se rinde. */
  private andar(p: Persona, t: Tarea, dt: number): boolean | null {
    const e = p.e;
    const falta = Math.hypot(t.x - e.x, t.z - e.z);
    if (falta < t.cerca) return true;
    const q = this.haciaDonde(p, t, falta);
    if (!q) return falta < t.cerca + 2.5 ? true : null;
    const dx = q.x - e.x, dz = q.z - e.z, d = Math.hypot(dx, dz) || 0.01;
    const at = p.atasco;
    at.t += dt;
    if (at.t > 2.4) {
      // Se cuenta lo que falta por el camino, no en línea recta.
      let largo = d;
      if (p.ruta) for (let i = p.ruta.i + 1; i < p.ruta.l.length; i++) largo += Math.hypot(p.ruta.l[i][0] - p.ruta.l[i - 1][0], p.ruta.l[i][1] - p.ruta.l[i - 1][1]);
      if (at.d - largo < 0.8 && p.rodeo <= 0) {
        // Bastante cerca de algo que no deja arrimarse más: vale.
        if (falta < t.cerca + 1.2) return true;
        if (++at.veces > 8) return null;
        this.andares.cortar(e.x + (dx / d) * 1.8, e.z + (dz / d) * 1.8);
        p.ruta = null;
        p.lado = -p.lado;
        p.rodeo = 0.8 + at.veces * 0.5;
        largo = Infinity;
      }
      at.t = 0;
      at.d = largo;
    }
    let g = Math.atan2(dx, dz);
    if (p.rodeo > 0) { g += p.lado * 1.3; p.rodeo -= dt; }
    let ux = Math.sin(g), uz = Math.cos(g);
    // Se rodea lo que hay en el campamento, y nadie pisa a nadie.
    for (const l of this.w.lugares.lista) {
      const r = ESTORBO[l.tipo] ?? 0.9;
      const ax = e.x - l.x, az = e.z - l.z, m = Math.hypot(ax, az);
      if (!r || m > r + 0.5 || m < 0.01 || Math.hypot(t.x - l.x, t.z - l.z) < r) continue;
      const s = ax * uz - az * ux > 0 ? 1 : -1;
      const k = 1.5 * Math.max(0, 1 - m / r) + 0.6;
      ux += ((ax / m) * 0.8 + (az / m) * s * 0.9) * k;
      uz += ((az / m) * 0.8 - (ax / m) * s * 0.9) * k;
    }
    for (const o of this.personas) {
      const ax = e.x - o.e.x, az = e.z - o.e.z, m = Math.hypot(ax, az);
      if (o === p || m > 1.5 || m < 0.01) continue;
      // De frente, cada cual se aparta a su derecha antes de chocar.
      const ante = -(ax * ux + az * uz) / m, k = m < 0.75 ? (0.75 - m) * 1.6 : 0;
      const aparta = m < 0.75 ? 0.35 : ante > 0.6 ? (1.5 - m) * 0.45 : 0;
      ux += (ax / m) * k - uz * aparta;
      uz += (az / m) * k + ux * aparta;
    }
    const n = Math.hypot(ux, uz) || 1;
    const corre = t.prisa || (falta > 26 && t.pedida);
    // Se frena al llegar y en las vueltas cerradas, en vez de clavarse.
    const gira = 1 - Math.min(1, Math.hypot(e.vx, e.vz) > 0.8 ? Math.max(0, 1 - (e.vx * ux + e.vz * uz) / (Math.hypot(e.vx, e.vz) * n)) : 0);
    const f = corre ? (t.que === 'huir' ? 1 : 0.8) : 0.6;
    p.mov.brio = t.que === 'huir' ? 1 : p.brio;
    p.mov.paso({ x: ux / n, z: uz / n, fuerza: Math.max(0.3, Math.min(f, falta < 2.2 ? 0.26 + (falta - t.cerca) * 0.16 + 0.12 : 1) * (0.55 + 0.45 * gira)), esprintar: false, saltar: false }, dt);
    this.andares.pisar(e.x, e.z, Math.hypot(e.vx, e.vz) * dt * 0.0027);
    return false;
  }

  // ── Encargos ──
  /** Lo primero que se puede pedir al tocar un punto del mundo. `margen`: metros que perdona el dedo. */
  interpretar(x: number, z: number, margen: number): Destino {
    return cosaEn(this, x, z, margen).opciones[0];
  }

  /** Por qué no quiere, o null si va. */
  pega(p: Persona, d: Destino): string | null {
    if (p.viaje) return 'Voy de viaje. A la vuelta, lo que haga falta.';
    const lejos = Math.hypot(d.x - p.e.x, d.z - p.e.z);
    const casa = Math.hypot(d.x - this.campamento.x, d.z - this.campamento.z);
    const reposo = d.que === 'descansar' || d.que === 'agua';
    if (Math.max(Math.abs(d.x), Math.abs(d.z)) > this.w.limite) return 'Más allá no conocemos nada.';
    if (d.falta) return d.falta;
    if (p.tarea?.que === 'perderse') return 'No sé dónde estoy…';
    if (p.menor && (d.que === 'util' || d.que === 'cazar')) return 'Eso es cosa de mayores. Todavía no me dejan.';
    if (p.cuerpo.salud < 35 && !(d.que === 'descansar')) return 'Me duele todo. Deja que se me curen las heridas.';
    if (p.cansancio > 86 && !reposo) return 'No puedo con mi alma. Déjame descansar un rato.';
    if (d.peligro) return `Ni hablar, eso es peligroso: ${d.peligro}.`;
    const a = this.fiera(d.x, d.z, 16);
    if (a && !this.w.lugares.protege(d.x, d.z, 8)) return `Por ahí hay peligro: ${a.def.nombre.toLowerCase()}.`;
    if (p.menor && casa > 90) return 'Eso está muy lejos para mí.';
    if (this.esNoche && casa > 70) return 'De noche y tan lejos, no. Mañana, con luz.';
    if (d.que === 'guardar' && !p.brazos.length) return 'No llevo nada que guardar.';
    if (d.que === 'coger' && lejos > 900) return 'Está lejísimos. Primero vamos hasta allí.';
    return null;
  }

  /** `insiste`: va aunque no quiera, y no le gusta. `suyo`: lo ha decidido la propia tribu. */
  encargar(p: Persona, d: Destino, orden = 0, total = 1, modo?: 'insiste' | 'suyo'): boolean {
    const no = this.pega(p, d);
    if (no) {
      p.decir(no, 6);
      this.alSuceso({ que: 'no', persona: p, texto: `${p.def.nombre}: ${no}` });
      return false;
    }
    const una = (l: string[]) => l[Math.floor(this.w.azar() * l.length)];
    const reposo = d.que === 'descansar' || d.que === 'agua';
    if (modo === 'insiste') { p.fiarse(-3 - p.caracter.terco * 2); p.noQuiere = 0; }
    else if (!modo && !reposo && (p.noQuiere > 0 || this.w.azar() < ganasDeNegarse(p, d.riesgo ?? 0))) {
      p.noQuiere = 40;
      const t = una(p.caracter.no);
      p.decir(t, 7);
      this.alSuceso({ que: 'no', persona: p, texto: `${p.def.nombre}: ${t}`, insistir: d });
      return false;
    }
    // A veces va, pero lo hace como le parece.
    const manera = !modo && total === 1 && (d.que === 'coger' || d.que === 'ir') && p.fe < 80 && this.w.azar() < p.caracter.terco * 0.16;
    // En grupo no se amontonan: cada cual a su sitio alrededor del punto.
    const g = orden * 2.4, r = total > 1 ? 0.7 + Math.sqrt(orden) * 0.75 : 0;
    const x = d.x + Math.sin(g) * r, z = d.z + Math.cos(g) * r;
    const base = { prisa: false, pedida: true, porque: 'Se lo has pedido' };
    p.dice = '';
    p.queda = 0;
    if (d.que === 'util' || d.que === 'cazar' || d.que === 'pescar') return this.conUtil(p, d, orden, total, base);
    if (d.que === 'coger') this.empezar(p, { ...base, que: 'coger', ...(orden ? this.fuente(d.x, d.z, 25, d.objetos!, d) ?? d : { x: d.x, z: d.z }), cerca: 1.1, dura: 1.3, objetos: d.objetos, quedan: p.menor ? 3 : 6, nombre: d.nombre });
    else if (d.que === 'fuego') {
      const l = this.almacenes.find((q) => q.guarda!.some((o) => this.esDe(o, 'rama')));
      if (p.brazos.some((o) => this.esDe(o, 'rama'))) { this.empezar(p, { ...base, que: 'fuego', x: d.x, z: d.z, cerca: 1.4, dura: 0.8, alFuego: true }).fase = 'vuelve'; }
      else if (l && orden === 0) this.empezar(p, { ...base, que: 'fuego', x: l.x, z: l.z, cerca: 1.1, dura: 0.8 });
      else {
        const objetos = this.w.epoca.objetos.filter((o) => o.combustible).map((o) => o.id);
        const s = this.fuente(p.e.x, p.e.z, 70, objetos, p.e);
        if (!s) { p.decir('No veo leña por aquí cerca.', 5); this.alSuceso({ que: 'no', persona: p, texto: `${p.def.nombre}: No veo leña por aquí cerca.` }); return false; }
        this.empezar(p, { ...base, que: 'coger', ...s, cerca: 1.1, dura: 1.3, objetos, quedan: 5, nombre: NOMBRE.rama, alFuego: true });
      }
    }
    else if (d.que === 'mirar') {
      const q = Math.atan2(p.e.x - d.x, p.e.z - d.z) + (orden - (total - 1) / 2) * 0.25;
      this.empezar(p, { ...base, que: 'mirar', x: d.x + Math.sin(q) * 26, z: d.z + Math.cos(q) * 26, cerca: 2, dura: 16, nombre: d.nombre });
    }
    else if (d.que in FAENAS) {
      // A por agua se va a la charca, no a los odres.
      const o = d.que === 'acarrear' ? this.charca() : d;
      if (!o) { p.decir('No sé de dónde traerla.', 5); return false; }
      this.empezar(p, { ...base, que: d.que, x: o === d ? x : o.x, z: o === d ? z : o.z, cerca: 1.3, dura: FAENAS[d.que as Faena] });
    }
    else this.empezar(p, { ...base, que: d.que as 'ir', x: d.que === 'guardar' ? d.x : x, z: d.que === 'guardar' ? d.z : z, cerca: d.que === 'agua' ? 1 : d.que === 'guardar' ? 1.2 : 0.6, dura: d.que === 'ir' ? 24 : d.que === 'agua' ? 3 : d.que === 'guardar' ? 0.9 : 50 });
    if (manera && p.tarea) {
      const t: Tarea = p.tarea;
      t.manera = true;
      if (t.quedan) t.quedan = Math.ceil(t.quedan / 2);
      const dice = una(p.caracter.manera);
      p.decir(dice, 6);
      this.alSuceso({ que: 'manera', persona: p, texto: `${p.def.nombre}: ${dice}` });
    }
    return true;
  }
  /** Primero al cesto a por la herramienta y luego al trabajo. */
  private conUtil(p: Persona, d: Destino, orden: number, total: number, base: { prisa: boolean; pedida: boolean; porque: string }): boolean {
    const a = d.que === 'util' ? this.manera({ material: d.material, accion: d.accion } as Tarea) : undefined;
    const u = this.util(d.que === 'util' ? this.notaDe(a ?? {}) : d.que === 'cazar' ? this.notaLanza : this.notaPesca);
    const sinFilo = d.que === 'cazar' && d.accion === 'despiezar';
    if (!u && !sinFilo) {
      const no = d.que === 'util' ? 'No quedan herramientas para tanta gente.' : d.que === 'cazar' ? 'No quedan lanzas.' : 'No queda con qué pescar.';
      if (!orden) { p.decir(no, 5); this.alSuceso({ que: 'no', persona: p, texto: `${p.def.nombre}: ${no}` }); }
      return false;
    }
    const g = orden * 2.4, r = total > 1 && d.que === 'pescar' ? 1 + orden : 0;
    const luego = { x: d.x + Math.sin(g) * r, z: d.z + Math.cos(g) * r };
    const cerca = d.que === 'util' ? 1.25 + (d.radio ?? 0) : d.que === 'cazar' ? 9.5 : 1;
    this.empezar(p, { ...base, que: d.que as 'util', x: u ? u.l.x : d.x, z: u ? u.l.z : d.z, cerca: u ? 1.2 : 1.6, dura: d.que === 'pescar' ? 26 : 1e9, nombre: d.nombre, clave: d.clave, accion: d.accion, material: d.material, animal: d.animal, ...(u ? { luego, quedan: cerca } : {}) });
    return true;
  }
  /** Que vuelva a lo suyo. */
  liberar(p: Persona): void {
    if (p.viaje) return;
    p.tarea = null;
    p.gesto = null;
    p.dormida = false;
    p.e.agachado = false;
    p.ruta = null;
    if (p.e.modo === 'descansar') p.e.modo = 'suelo';
  }

  // ── Entrar y salir ──
  /** Se pasa a manejar a alguien: suelta lo que hacía. Devuelve lo que llevaba en brazos. */
  entrar(p: Persona): Objeto[] {
    this.liberar(p);
    p.mov.brio = 1;
    this.dentro = p;
    return p.brazos.splice(0);
  }
  salir(): Persona | null {
    const p = this.dentro;
    this.dentro = null;
    if (p) { p.tarea = null; p.recordar(); }
    return p;
  }

  /** Una sepultura sencilla, apartada del fuego y junto a las que ya haya. */
  enterrar(p: Persona): void {
    const c = this.campamento, otra = this.w.lugares.lista.filter((l) => l.tipo === 'tumba' && Math.hypot(l.x - c.x, l.z - c.z) < 80).pop();
    for (let k = 0; k < 90; k++) {
      const g = k * 2.4, r = otra ? 1.7 + k * 0.12 : 21 + k * 0.2, x = (otra ?? c).x + Math.sin(g) * r, z = (otra ?? c).z + Math.cos(g) * r;
      if (Math.hypot(x - c.x, z - c.z) < 17 || this.desnivel(x, z, 1) > 1 || this.w.lugares.lista.some((l) => Math.hypot(l.x - x, l.z - z) < 1.6)) continue;
      this.w.lugares.poner('tumba', x, this.suelo(x, z), z, g).dato = { quien: p.def.nombre };
      return;
    }
  }

  // ── A saltos ──
  private despensa: { casa: Punto; comida: { objeto: string; material: string }[]; grano: boolean } | null = null;
  private pico = { come: 0, dias: 0, trae: { rama: 0, comida: 0, fibra: 0, piedra: 0 } as Record<Afan, number> };
  /** Un trozo de día contado por encima: lo que traen, lo que comen y lo que gasta el fuego. Sale parecido a verlo. */
  aLoLejos(dias: number): void {
    const c = this.campamento, cat = this.w.catalogo, en = this.personas.filter((p) => !p.viaje);
    if (!en.length) return;
    if (!this.despensa || Math.hypot(this.despensa.casa.x - c.x, this.despensa.casa.z - c.z) > 3) {
      const l = this.queSirve('comida').filter((o) => o !== 'grano' && this.fuente(c.x, c.z, 95, [o], c));
      this.despensa = { casa: { ...c }, comida: l.map((o) => ({ objeto: o, material: cat.objetos.get(o)!.piezas[0].materiales[0] })), grano: !!this.fuente(c.x, c.z, 95, ['grano'], c) };
    }
    const manos = en.filter((p) => !p.menor && !p.achaque).length + en.filter((p) => p.menor).length * 0.3;
    // Solo se trabaja de día.
    let queda = this.hora > 6 && this.hora < 19 ? manos * dias * (24 / 13) : 0;
    if (this.obra && queda) {
      const o = this.obra, n = Math.min(queda * 0.4, o.cauce ? 6 * dias * 1.8 : 4 * dias * 1.8);
      queda -= n;
      o.hecho += n * 330;
      if (o.hecho >= o.total) this.acabarObra(en[0]);
    }
    const lejos = 1 - 0.35 * this.ingenio.cansada, da: Record<Afan, number> = { comida: 27 * this.temporada, rama: 34 * lejos, fibra: 40 * lejos, piedra: 16 * lejos };
    const falta = ANSIAS.map((a) => ({ a, n: limitar(1 - this.hay(a) / this.reserva(a), 0, 1) * (a === 'comida' ? 3 : a === 'rama' ? 1.4 : 0.8) }));
    const suma = Math.max(1, falta.reduce((s, q) => s + q.n, 0));
    for (const { a, n } of falta) {
      const t = this.pico.trae, tope = Math.max(0, this.reserva(a) - this.hay(a));
      t[a] = Math.min(tope, t[a] + (queda * n * da[a]) / suma);
      while (t[a] >= 1) {
        let o: Objeto;
        if (a === 'comida') {
          const q = this.despensa.comida[Math.floor(this.w.azar() * this.despensa.comida.length)];
          // El cereal silvestre madura entre la primavera y el verano.
          if (this.despensa.grano && this.temporada > 0.6 && this.ingenio.estacion !== 'otono' && this.w.azar() < 0.2) o = cat.simple('grano', 'cereal-silvestre');
          else o = q && this.w.azar() < 0.82 ? cat.simple(q.objeto, q.material) : cat.simple('carne', 'carne');
        } else o = a === 'rama' ? cat.simple('rama', cat.objetos.get('rama')!.piezas[0].materiales[0]) : a === 'fibra' ? cat.simple('fibra', 'fibra-vegetal') : cat.simple('piedra', this.w.azar() < 0.6 ? 'silex' : 'caliza');
        t[a] -= a === 'comida' ? Math.max(1, this.racion(o)) : 1;
        if (this.dejar([o]).length) { t[a] = 0; break; }
      }
    }
    this.pico.dias += dias;
    // Comer y beber.
    this.pico.come += this.personas.length * COMIDA * dias;
    const pide = Math.floor(this.pico.come);
    if (pide) {
      this.pico.come -= pide;
      const hay = this.gastar(pide), lleno = hay / pide;
      for (const p of en) p.cuerpo.comida = limitar(p.cuerpo.comida + (lleno > 0.8 ? 6 : -10 * (1 - lleno)), 5, 92);
    }
    const f = this.hoguera;
    if (f && f.hasta - this.w.reloj.dias < 0.35 && this.hay('rama')) this.avivar(4);
    this.ingenio.aLoLejos(dias, manos);
    for (const p of en) { p.cuerpo.agua = 85; if (!p.achaque) p.cuerpo.salud = Math.min(100, p.cuerpo.salud + dias * 40); p.cansancio = 15; }
  }
  /** Se para el tiempo de la gente antes de un salto: cada cual suelta lo que hacía. */
  antesDeSaltar(): void {
    for (const p of this.personas) if (!p.viaje) { this.liberar(p); if (p.brazos.length) this.dejar(p.brazos.splice(0)); if (p.mano) { this.dejar([p.mano]); p.mano = null; } p.queda = 0; }
  }

  trasSaltar(): void {
    const c = this.campamento;
    this.personas.forEach((p, i) => {
      if (p.viaje || p === this.dentro) return;
      this.liberar(p);
      let q: Punto = this.esNoche ? this.cama(p) : c;
      for (let k = 0; k < 14 && !this.esNoche; k++) {
        const g = i * 2.4 + k * 0.9, r = 3.2 + (i % 4) * 1.5 + k * 0.5, o = { x: c.x + Math.sin(g) * r, z: c.z + Math.cos(g) * r }, s = { ...o };
        this.w.entorno.separar(s, 0.4);
        q = s;
        if (Math.hypot(s.x - o.x, s.z - o.z) < 0.05 && this.hondo(o.x, o.z) < 0.05 && !this.w.lugares.lista.some((l) => Math.hypot(l.x - o.x, l.z - o.z) < (l.tipo === 'choza' ? 2.4 : 1.4))) break;
      }
      Object.assign(p.e, { x: q.x, z: q.z, y: this.suelo(q.x, q.z), rumbo: Math.atan2(c.x - q.x, c.z - q.z), vx: 0, vy: 0, vz: 0, modo: 'suelo' });
      p.dormida = false;
      p.ruta = null;
      p.recordar();
    });
    this.andares.borrar(Math.min(6, this.pico.dias));
    this.trillar(Math.min(6, this.pico.dias) * 0.1);
    this.pico.dias = 0;
  }
  /** Los caminos de todos los días, marcados de una vez: al agua, al sembrado, a los lazos. */
  private trillar(n: number): void {
    const c = this.campamento, l = this.w.lugares.lista.filter((q) => ['huerto', 'trampas', 'cantera', 'pozo'].includes(q.tipo)).slice(0, 5);
    for (const q of [this.charca(), this.fuente(c.x, c.z, 60, this.queSirve('rama'), c), ...l]) {
      const r = q && this.andares.ruta(c.x, c.z, q.x, q.z);
      if (!r) continue;
      let [x, z] = [c.x, c.z];
      for (const [px, pz] of r) {
        const d = Math.hypot(px - x, pz - z);
        for (let k = 0; k < d; k += 1.2) this.andares.pisar(x + ((px - x) * k) / d, z + ((pz - z) * k) / d, n);
        [x, z] = [px, pz];
      }
    }
  }

  /** Tras una noche de un tirón, todo el mundo amanece descansado en su sitio. */
  amanecer(): void {
    for (const p of this.personas) {
      p.cansancio = 5;
      if (p === this.dentro || p.viaje || p.tarea?.pedida || Math.hypot(p.e.x - this.campamento.x, p.e.z - this.campamento.z) > 200) continue;
      this.liberar(p);
      const q = this.cama(p);
      Object.assign(p.e, { ...q, y: this.suelo(q.x, q.z), vx: 0, vy: 0, vz: 0, modo: 'suelo' });
      p.recordar();
    }
    const f = this.hoguera;
    // La leña que se habría gastado de noche sale del almacén.
    if (f && f.hasta < this.w.reloj.dias + 0.1 && this.tomar('rama', 3).length) f.hasta = this.w.reloj.dias + 0.2;
  }
}
