import type { Epoca, Objeto, RolPieza, RolTecnica, TecnicaDef, TipoLugar } from '../datos/tipos';
import type { Labor } from '../faena';
import type { Mochila, Monton } from './mochila';

/** Lo que el personaje ha tenido en las manos y lo que ya sabe hacer. */
export interface Saber { vistos: string[]; hechas: string[]; ensayos: string[] }
export const saberVacio = (): Saber => ({ vistos: [], hechas: [], ensayos: [] });

export type EstadoTecnica = 'oculta' | 'pista' | 'posible' | 'sabida';
export type Eleccion = Partial<Record<RolTecnica, string>>;
export interface Resultado { bien: boolean; texto: string; objetos: Objeto[]; nueva: boolean; lugar?: TipoLugar }

/** Cómo se trabaja una técnica con las manos, según lo que pide. */
export function laborDe(t: TecnicaDef, epoca: Epoca): Labor {
  const util = t.piezas.find((p) => p.rol === 'util');
  if (util && epoca.objetos.find((o) => o.id === util.objeto)?.prende) return 'frotar';
  if (t.resultado.lugar) return 'montar';
  if (t.cerca) return 'asar';
  if (t.piezas.some((p) => p.rol === 'percutor')) return 'picar';
  return util ? 'raspar' : 'atar';
}
/** Segundos de trabajo: cuantas más piezas, más rato. */
export const duraDe = (t: TecnicaDef): number => Math.min(6.5, 1.9 + 0.24 * t.piezas.reduce((s, p) => s + (p.conserva ? 0 : p.cuantos), 0));

/** Transformar y montar. El resultado depende de las propiedades de lo que se usa. */
export class Taller {
  /** Avisa de cada técnica que sale bien. */
  alHacer: (tecnica: string) => void = () => {};
  constructor(private epoca: Epoca, private mochila: Mochila, readonly saber: Saber) {}

  visto(def: string): boolean {
    if (this.saber.vistos.includes(def)) return false;
    this.saber.vistos.push(def);
    return true;
  }

  estado(t: TecnicaDef): EstadoTecnica {
    if (this.saber.hechas.includes(t.id)) return 'sabida';
    const v = t.piezas.filter((p) => this.saber.vistos.includes(p.objeto)).length;
    return v === t.piezas.length ? 'posible' : v > 0 ? 'pista' : 'oculta';
  }

  /** La siguiente idea que tiene sentido probar. */
  siguiente(): TecnicaDef | undefined {
    const pend = this.epoca.tecnicas.filter((t) => !this.saber.hechas.includes(t.id));
    return pend.find((t) => this.estado(t) === 'posible') ?? pend[0];
  }

  /** Qué se puede poner en cada hueco, lo mejor primero. */
  candidatos(t: TecnicaDef, rol: RolTecnica): Monton[] {
    const p = t.piezas.find((x) => x.rol === rol)!;
    return this.mochila.montones(this.mochila.disponible).filter((m) => m.def.id === p.objeto);
  }

  /** Elección por defecto: la primera combinación que alcanza. */
  sugerir(t: TecnicaDef): Eleccion {
    const e: Eleccion = {};
    const usado = new Map<string, number>();
    for (const p of t.piezas) {
      const hay = this.candidatos(t, p.rol).filter((m) => m.objetos.length - (usado.get(m.clave) ?? 0) >= p.cuantos);
      // Solo se prefiere lo que cumple si ya se aprendió a base de probar.
      const sabe = this.saber.hechas.includes(t.id) || this.saber.ensayos.includes(t.id);
      const m = (sabe && t.exige?.rol === p.rol ? hay.find((x) => this.cumple(t, x.objetos[0])) : undefined)
        ?? (p.conserva ? hay.find((x) => !this.cumple(t, x.objetos[0])) : undefined) ?? hay[0]
        // Si de ninguna clase hay bastante, la más abundante y se completa con las demás.
        ?? this.candidatos(t, p.rol).filter((x) => x.objetos.length > (usado.get(x.clave) ?? 0)).sort((a, b) => b.objetos.length - a.objetos.length)[0];
      if (!m) continue;
      e[p.rol] = m.clave;
      usado.set(m.clave, (usado.get(m.clave) ?? 0) + p.cuantos);
    }
    return e;
  }

  /** Si el material tiene lo que la técnica exige. */
  cumple(t: TecnicaDef, o: Objeto): boolean {
    if (!t.exige) return true;
    const m = this.mochila.cat.materiales.get(o.piezas[0].material);
    return (m?.propiedades[t.exige.propiedad] ?? 0) >= t.exige.minimo;
  }

  alcanza(t: TecnicaDef, e: Eleccion): boolean {
    return !!this.repartir(t, e);
  }

  /** Cuántas veces seguidas se puede hacer con lo que hay. */
  veces(t: TecnicaDef, tope = 9): number {
    const gasta = new Map<string, number>(), fijo = new Map<string, number>();
    for (const p of t.piezas) (p.conserva ? fijo : gasta).set(p.objeto, ((p.conserva ? fijo : gasta).get(p.objeto) ?? 0) + p.cuantos);
    let n = tope;
    for (const [o, k] of gasta) n = Math.min(n, Math.floor((this.mochila.disponible.filter((q) => q.def === o).length - (fijo.get(o) ?? 0)) / k));
    return Math.max(0, n);
  }

  /** De qué montones sale cada pieza: primero lo elegido y, si no llega, se mezcla con otras clases de lo mismo. */
  private repartir(t: TecnicaDef, e: Eleccion): Map<RolTecnica, [clave: string, n: number][]> | null {
    const quedan = new Map(this.mochila.montones(this.mochila.disponible).map((m) => [m.clave, m.objetos.length]));
    const r = new Map<RolTecnica, [string, number][]>();
    const tomar = (rol: RolTecnica, k: string, quiere: number): number => {
      const n = Math.min(quiere, quedan.get(k) ?? 0);
      if (n > 0) {
        quedan.set(k, quedan.get(k)! - n);
        r.set(rol, [...(r.get(rol) ?? []), [k, n]]);
      }
      return quiere - n;
    };
    const faltan: number[] = [];
    for (const p of t.piezas) {
      const k = e[p.rol];
      if (!k || k.split('/')[0] !== p.objeto) return null;
      faltan.push(tomar(p.rol, k, p.cuantos));
    }
    for (const [i, p] of t.piezas.entries()) {
      for (const m of this.candidatos(t, p.rol)) faltan[i] = tomar(p.rol, m.clave, faltan[i]);
      if (faltan[i] > 0) return null;
    }
    return r;
  }

  /** Qué falta para hacerlo ahora mismo, pieza a pieza. */
  faltan(t: TecnicaDef): { objeto: string; hay: number; hacen: number }[] {
    const hacen = new Map<string, number>();
    for (const p of t.piezas) hacen.set(p.objeto, (hacen.get(p.objeto) ?? 0) + p.cuantos);
    return [...hacen].map(([objeto, n]) => ({ objeto, hacen: n, hay: this.mochila.disponible.filter((o) => o.def === objeto).length })).filter((q) => q.hay < q.hacen);
  }

  intentar(t: TecnicaDef, e: Eleccion, alLado = false): Resultado | null {
    if (t.cerca && !alLado) return null;
    const reparto = this.repartir(t, e);
    if (!reparto) return null;
    const usados = new Map<RolTecnica, Objeto[]>();
    for (const p of t.piezas) if (!p.conserva) usados.set(p.rol, reparto.get(p.rol)!.flatMap(([k, n]) => this.mochila.tomar(k, n)));
    if (t.exige && !this.cumple(t, usados.get(t.exige.rol)![0])) {
      if (!this.saber.ensayos.includes(t.id)) this.saber.ensayos.push(t.id);
      return { bien: false, texto: t.fallo!, objetos: [], nueva: false };
    }
    const nueva = !this.saber.hechas.includes(t.id);
    if (nueva) this.saber.hechas.push(t.id);
    this.alHacer(t.id);
    if (t.resultado.lugar) return { bien: true, texto: t.porque, objetos: [], nueva, lugar: t.resultado.lugar };
    const def = t.resultado.objeto!;
    const cat = this.mochila.cat;
    const objetos: Objeto[] = [];
    const unico = cat.objetos.get(def)!.piezas;
    for (let i = 0; i < t.resultado.cuantos; i++) {
      if (!t.resultado.materialDe && unico.length === 1) objetos.push(cat.simple(def, unico[0].materiales[0]));
      else if (t.resultado.materialDe) objetos.push(cat.simple(def, usados.get(t.resultado.materialDe)![0].piezas[0].material));
      else {
        objetos.push({
          def, desgaste: 0,
          piezas: t.piezas.filter((p) => !p.conserva).map((p) => {
            const u = usados.get(p.rol)!;
            return { rol: p.rol as RolPieza, material: u[0].piezas[0].material, masaKg: u.reduce((s, o) => s + o.piezas.reduce((q, z) => q + z.masaKg, 0), 0) };
          }),
        });
      }
    }
    // Un odre recién cosido está vacío.
    if (cat.objetos.get(def)!.bebida) for (const o of objetos) o.desgaste = 1;
    this.visto(def);
    return { bien: true, texto: t.porque, objetos, nueva };
  }
}
