import type { Epoca, Inventario, MaterialDef, Objeto, ObjetoDef, Uso } from '../datos/tipos';
import { limitar } from '../nucleo/mates';

/** Lo que cabe entre los brazos y colgado de cualquier manera, sin cestas. */
export const SIN_CESTAS = { kg: 15, litros: 18 };
/** De cada tipo de recipiente cuentan hasta estos, salvo que su ficha diga otra cosa. */
const MAX_CESTAS = 2;

/** Objetos iguales, aunque estén distintamente gastados, comparten clave. */
export const claveDe = (o: Objeto): string => [o.def, ...o.piezas.map((p) => p.material)].join('/');
export const masaDe = (o: Objeto): number => o.piezas.reduce((s, p) => s + p.masaKg, 0);

export interface Monton { clave: string; def: ObjetoDef; objetos: Objeto[] }

/** Catálogo de una época con acceso rápido por id, y las reglas que salen de las propiedades. */
export class Catalogo {
  readonly objetos: Map<string, ObjetoDef>;
  readonly materiales: Map<string, MaterialDef>;
  constructor(readonly epoca: Epoca) {
    this.objetos = new Map(epoca.objetos.map((o) => [o.id, o]));
    this.materiales = new Map(epoca.materiales.map((m) => [m.id, m]));
  }

  simple(def: string, material: string): Objeto {
    return { def, piezas: [{ rol: 'cuerpo', material, masaKg: this.objetos.get(def)!.masaKg }], desgaste: 0 };
  }

  private pieza(o: Objeto, rol: 'cabeza' | 'mango'): MaterialDef | undefined {
    const p = o.piezas.find((x) => x.rol === rol) ?? (rol === 'cabeza' ? o.piezas[0] : undefined);
    return p && this.materiales.get(p.material);
  }

  /** Daño por golpe. Sale de la dureza y la fragilidad de la parte que trabaja. */
  eficacia(o: Objeto | null, uso: Uso): number {
    if (!o) return 0;
    const base = this.objetos.get(o.def)?.uso?.[uso] ?? 0;
    const m = this.pieza(o, 'cabeza');
    if (!base || !m) return 0;
    const dureza = limitar((m.propiedades.durezaMohs ?? 2.5) / 7, 0.2, 1);
    // Lo que rompe como el vidrio deja mejor filo; para picar importa la dureza.
    const filo = uso === 'picar' ? 1 : 0.7 + 0.5 * (m.propiedades.fragilidad ?? 0.2);
    return base * (0.45 + 0.55 * dureza) * filo * (1 - 0.3 * o.desgaste);
  }

  /** Fuerza de un golpe contra un animal: pinchar vale entero; el filo o el peso, algo menos. */
  golpe(o: Objeto): number {
    return Math.max(this.eficacia(o, 'clavar'), this.eficacia(o, 'cortar') * 0.8, this.eficacia(o, 'picar') * 0.9);
  }

  /** Cuánto se gasta en cada golpe: lo frágil y los mangos blandos duran menos. */
  gastoPorGolpe(o: Objeto): number {
    const vida = this.objetos.get(o.def)?.vida;
    if (!vida) return 0;
    const m = this.pieza(o, 'cabeza')!;
    const mango = this.pieza(o, 'mango');
    return ((0.6 + 0.9 * (m.propiedades.fragilidad ?? 0.4)) * (1.5 - 0.6 * (mango?.tenacidad ?? 0.8))) / vida;
  }

  nombre(o: Objeto): string {
    const d = this.objetos.get(o.def)!;
    const variantes = d.piezas[0].materiales.length > 1;
    const m = this.materiales.get(o.piezas[0].material)!;
    return variantes ? `${d.nombre} de ${m.nombre.replace(/^Madera de /, '').toLowerCase()}` : d.nombre;
  }
}

/** Operaciones sobre un inventario guardable. */
export class Mochila {
  /** Lo guardado al alcance de la mano. También vale para fabricar. */
  aMano: Objeto[][] = [];
  constructor(readonly inv: Inventario, readonly cat: Catalogo) {}

  capacidad(): { kg: number; litros: number } {
    let { kg, litros } = SIN_CESTAS;
    const n = new Map<string, number>();
    for (const o of this.inv.carga) {
      const c = this.cat.objetos.get(o.def)?.contenedor;
      if (!c) continue;
      n.set(o.def, (n.get(o.def) ?? 0) + 1);
      if (n.get(o.def)! > (c.max ?? MAX_CESTAS)) continue;
      kg += c.pesoMaxKg;
      litros += c.volumenL;
    }
    return { kg, litros };
  }

  ocupado(lista = this.inv.carga): { kg: number; litros: number } {
    let kg = 0;
    let litros = 0;
    for (const o of lista) {
      kg += masaDe(o);
      litros += this.cat.objetos.get(o.def)!.volumenL;
    }
    return { kg, litros };
  }

  cabe(o: Objeto): boolean {
    const c = this.capacidad();
    const u = this.ocupado();
    const d = this.cat.objetos.get(o.def)!;
    // Una cesta siempre se puede coger: trae su propio sitio.
    return !!d.contenedor || (u.kg + masaDe(o) <= c.kg + 1e-6 && u.litros + d.volumenL <= c.litros + 1e-6);
  }

  meter(o: Objeto): boolean {
    if (!this.cabe(o)) return false;
    this.inv.carga.push(o);
    const k = claveDe(o);
    const d = this.cat.objetos.get(o.def)!;
    // Las herramientas y la comida se ponen solas en la barra si hay hueco.
    if ((d.uso || d.comestible) && !this.inv.barra.includes(k)) {
      const i = this.inv.barra.indexOf(null);
      if (i >= 0) this.inv.barra[i] = k;
    }
    return true;
  }

  /** Todo lo que se puede usar ahora: lo que se lleva y lo guardado aquí al lado. */
  get disponible(): Objeto[] {
    return this.aMano.length ? [...this.inv.carga, ...this.aMano.flat()] : this.inv.carga;
  }
  /** Coge para trabajar: antes lo guardado que lo que se lleva. */
  tomar(clave: string, n: number): Objeto[] {
    const r: Objeto[] = [];
    for (const l of this.aMano) for (let i = l.length - 1; i >= 0 && r.length < n; i--) if (claveDe(l[i]) === clave) r.push(...l.splice(i, 1));
    return [...r, ...this.sacar(clave, n - r.length)];
  }

  montones(lista = this.inv.carga): Monton[] {
    const m = new Map<string, Monton>();
    for (const o of lista) {
      const clave = claveDe(o);
      const x = m.get(clave);
      if (x) x.objetos.push(o);
      else m.set(clave, { clave, def: this.cat.objetos.get(o.def)!, objetos: [o] });
    }
    return [...m.values()];
  }

  cuantos(clave: string): number {
    return this.inv.carga.reduce((n, o) => n + (claveDe(o) === clave ? 1 : 0), 0);
  }

  /** De los iguales, el más gastado: se acaban de uno en uno. */
  uno(clave: string | null): Objeto | null {
    let r: Objeto | null = null;
    if (clave) for (const o of this.inv.carga) if (claveDe(o) === clave && (!r || o.desgaste > r.desgaste)) r = o;
    return r;
  }

  sacar(clave: string, n = 1): Objeto[] {
    const fuera: Objeto[] = [];
    for (let i = 0; i < n; i++) {
      const o = this.uno(clave);
      if (!o) break;
      this.inv.carga.splice(this.inv.carga.indexOf(o), 1);
      fuera.push(o);
    }
    if (!this.cuantos(clave)) {
      if (this.inv.mano === clave) this.inv.mano = null;
      if (this.inv.puesto === clave) this.inv.puesto = null;
      this.inv.barra = this.inv.barra.map((b) => (b === clave ? null : b));
    }
    return fuera;
  }

  get enMano(): Objeto | null {
    return this.uno(this.inv.mano);
  }

  get puesto(): Objeto | null {
    return this.uno(this.inv.puesto);
  }
  vestir(clave: string | null): void {
    this.inv.puesto = clave && this.inv.puesto !== clave && this.cuantos(clave) ? clave : null;
  }

  empunar(clave: string | null): void {
    this.inv.mano = clave && this.inv.mano !== clave && this.cuantos(clave) ? clave : null;
  }

  /** Pone algo en un hueco de la barra; si ya estaba en otro, se mueve. */
  enBarra(clave: string, hueco: number): void {
    const antes = this.inv.barra.indexOf(clave);
    if (antes >= 0) this.inv.barra[antes] = this.inv.barra[hueco];
    this.inv.barra[hueco] = clave;
  }

  /** Gasta un golpe de lo empuñado. Devuelve el objeto si se ha roto; el mango se recupera. */
  gastar(): Objeto | null {
    const o = this.enMano;
    // Lo que no se gasta golpeando (un odre medio vacío, por ejemplo) no se rompe.
    if (!o || !this.cat.objetos.get(o.def)!.vida) return null;
    o.desgaste += this.cat.gastoPorGolpe(o);
    if (o.desgaste < 1) return null;
    const clave = claveDe(o);
    this.inv.carga.splice(this.inv.carga.indexOf(o), 1);
    if (!this.cuantos(clave)) this.sacar(clave, 0);
    const mango = o.piezas.find((p) => p.rol === 'mango');
    if (mango) this.meter(this.cat.simple('rama', mango.material));
    return o;
  }
}
