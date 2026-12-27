import type { Objeto, PropiedadesMaterial, TecnicaDef } from '../datos/tipos';
import { duraDe, laborDe } from '../objetos/taller';
import { destreza } from './caracter';
import type { Mana, Pedido, Persona, Tarea } from './persona';
import type { Tribu } from './tribu';

export interface PasoPedido { que: 'buscar' | 'hacer'; objeto: string; n: number; tecnica?: TecnicaDef; material?: string }
export interface OpcionMaterial { id: string; nombre: string; nota: string; hay: number; /** Ni en casa ni alrededor. */ lejos: boolean }
type Pedible = Tribu['w']['epoca']['trato']['pedir'][number];

/** A la vez no se encargan más: cada cosa quita brazos de lo demás. */
export const MAX_PEDIDOS = 3;

/** Herramientas que se piden. Quien mejor lo hace la termina; lo que falte lo reúnen los demás a la vista. */
export class Pedidos {
  private sig: number;
  constructor(private t: Tribu, readonly lista: Pedido[]) {
    this.sig = lista.reduce((n, p) => Math.max(n, p.id), 0) + 1;
  }
  private get epoca() { return this.t.w.epoca; }

  // ── Qué se puede pedir ──
  pedible(objeto: string): Pedible | undefined { return this.epoca.trato.pedir.find((p) => p.objeto === objeto); }
  /** La manera de hacer algo que se pueda seguir con lo que se conoce. */
  tecnica(objeto: string): TecnicaDef | undefined {
    return this.epoca.tecnicas.find((t) => t.resultado.objeto === objeto);
  }
  /** Lo que hace falta de partida, sin lo que se fabrica por el camino. */
  raices(objeto: string, vistos = new Set<string>()): string[] {
    const t = this.tecnica(objeto);
    if (vistos.has(objeto)) return [];
    vistos.add(objeto);
    if (!t) return [objeto];
    return [...new Set(t.piezas.flatMap((p) => this.raices(p.objeto, vistos)))];
  }
  /** Lo que aún no han tenido en las manos y haría falta. */
  ignora(objeto: string): string[] { return this.raices(objeto).filter((r) => !this.t.vistos.has(r) && !(r === 'rama' || r === 'fibra' || r === 'piedra')); }
  descubiertas(): Pedible[] { return this.epoca.trato.pedir.filter((p) => !this.ignora(p.objeto).length); }

  /** La pieza que da nombre a la herramienta. */
  private principal(t: TecnicaDef) { return t.piezas.find((p) => p.rol === 'cabeza') ?? t.piezas[0]; }
  private stock(): Objeto[] { return this.t.almacenes.flatMap((l) => l.guarda!); }
  private cumple(material: string, x?: { propiedad: keyof PropiedadesMaterial; minimo: number }): boolean {
    return !x || (this.t.w.catalogo.materiales.get(material)?.propiedades[x.propiedad] ?? 0) >= x.minimo;
  }
  private sabido = new Map<string, { hasta: number; f: { x: number; z: number } | undefined }>();
  /** Lo más cercano a casa de algo: primero alrededor del fuego y luego un poco más allá, en todas direcciones. */
  private donde(objeto: string, material?: string): { x: number; z: number } | undefined {
    const { t } = this, k = `${objeto}/${material ?? ''}`, dias = t.w.reloj.dias, ya = this.sabido.get(k);
    if (ya && ya.hasta > dias && ya.hasta < dias + 0.01) return ya.f;
    const c = t.campamento;
    let f = t.fuente(c.x, c.z, 60, [objeto], c, material);
    for (let i = 0; i < 8 && !f; i++) f = t.fuente(c.x + Math.sin(i * 0.785) * 65, c.z + Math.cos(i * 0.785) * 65, 60, [objeto], c, material);
    this.sabido.set(k, { hasta: dias + 0.004, f });
    return f;
  }
  /** Con qué se puede hacer, y qué cambia. Vacío si no hay nada que escoger. */
  materiales(objeto: string): OpcionMaterial[] {
    const t = this.tecnica(objeto);
    if (!t) return [];
    const p = this.principal(t), sub = this.tecnica(p.objeto);
    if (p.objeto !== 'piedra' && !sub?.resultado.materialDe) return [];
    const cruda = sub ? this.principal(sub).objeto : p.objeto, exige = sub ? sub.exige : t.exige;
    if (cruda !== 'piedra') return [];
    const cat = this.t.w.catalogo;
    return cat.objetos.get(p.objeto)!.piezas[0].materiales.filter((m) => this.cumple(m, exige)).map((id) => {
      const m = cat.materiales.get(id)!, hay = this.stock().filter((o) => (o.def === p.objeto || o.def === cruda) && o.piezas[0].material === id).length;
      const f = m.propiedades.fragilidad ?? 0.4;
      return { id, nombre: m.nombre, nota: f >= 0.9 ? 'La que más corta y la que antes se rompe' : f >= 0.6 ? 'Corta más, se rompe antes' : 'Aguanta más golpes', hay, lejos: !hay && !this.donde(cruda, id) };
    }).filter((m) => m.hay || !m.lejos || this.t.vistos.has(`material:${m.id}`)).sort((a, b) => Number(a.lejos) - Number(b.lejos) || b.hay - a.hay);
  }

  /** Lo que hay que hacer, en orden, con lo que hay ahora en casa. El último paso es la herramienta. */
  plan(tecnica: TecnicaDef, material?: string): PasoPedido[] {
    const quedan = this.stock();
    const pasos: PasoPedido[] = [];
    const juntar = (objeto: string, n: number, mat: string | undefined, vale: (m: string) => boolean, gasta: boolean): void => {
      const mios = quedan.filter((o) => o.def === objeto && (mat ? o.piezas[0].material === mat : vale(o.piezas[0].material))).slice(0, n);
      if (gasta) for (const o of mios) quedan.splice(quedan.indexOf(o), 1);
      const faltan = n - mios.length;
      if (faltan <= 0) return;
      const t = this.tecnica(objeto);
      if (!t) {
        const ya = pasos.find((q) => q.que === 'buscar' && q.objeto === objeto && q.material === mat);
        if (ya) ya.n += faltan; else pasos.push({ que: 'buscar', objeto, n: faltan, material: mat ?? this.masAMano(objeto, vale) });
        return;
      }
      for (let i = Math.ceil(faltan / t.resultado.cuantos); i > 0; i--) hacer(t, mat);
    };
    const hacer = (t: TecnicaDef, mat?: string): void => {
      const pr = this.principal(t);
      for (const p of t.piezas) juntar(p.objeto, p.cuantos, p === pr ? mat : undefined, (m) => (t.exige?.rol !== p.rol || this.cumple(m, t.exige)), !p.conserva);
      pasos.push({ que: 'hacer', objeto: t.resultado.objeto!, n: t.resultado.cuantos, tecnica: t, material: mat });
    };
    hacer(tecnica, material);
    return pasos;
  }
  /** Si solo vale cierta clase de algo, cuál hay más cerca. Sin exigencias, cualquiera. */
  private masAMano(objeto: string, vale: (m: string) => boolean): string | undefined {
    const ms = this.t.w.catalogo.objetos.get(objeto)!.piezas[0].materiales;
    if (ms.every(vale)) return undefined;
    const c = this.t.campamento;
    return ms.filter(vale).map((id) => ({ id, f: this.donde(objeto, id) })).filter((q) => q.f).sort((a, b) => Math.hypot(a.f!.x - c.x, a.f!.z - c.z) - Math.hypot(b.f!.x - c.x, b.f!.z - c.z))[0]?.id ?? ms.find(vale);
  }

  private mana(t: TecnicaDef): Mana { return laborDe(t, this.epoca) === 'picar' ? 'piedra' : 'manos'; }
  /** Quién la terminaría mejor. */
  maestro(objeto: string): Persona | undefined {
    const t = this.tecnica(objeto);
    if (!t) return undefined;
    // Las que llevan piedra piden saber de piedra; las demás, buenas manos.
    const m: Mana = this.raices(objeto).includes('piedra') && this.principal(t).rol === 'cabeza' ? 'piedra' : 'manos';
    return this.t.personas.filter((p) => !p.menor && !p.viaje && p !== this.t.dentro).sort((a, b) => destreza(b, m) + destreza(b, 'manos') * 0.4 - destreza(a, m) - destreza(a, 'manos') * 0.4)[0];
  }
  /** Por qué no se puede pedir ahora, o null. */
  pega(objeto: string, material?: string): string | null {
    const t = this.tecnica(objeto);
    if (!t) return 'Nadie sabe hacerlo.';
    if (this.lista.length >= MAX_PEDIDOS) return `Ya hay ${MAX_PEDIDOS} encargos en marcha.`;
    if (!this.maestro(objeto)) return 'No hay nadie en casa que sepa.';
    const cat = this.t.w.catalogo;
    for (const q of this.plan(t, material)) if (q.que === 'buscar' && !this.donde(q.objeto, q.material)) {
      const de = this.epoca.animales.some((a) => a.da.some((d) => d.objeto === q.objeto)) ? ' Sale de la caza.' : ' Por aquí cerca no se ve.';
      const que = q.objeto === 'piedra' && q.material ? cat.materiales.get(q.material)!.nombre.toLowerCase() : cat.objetos.get(q.objeto)!.nombre.toLowerCase();
      return `Falta ${que}${q.n > 1 ? ` (${q.n})` : ''}.${de}`;
    }
    return null;
  }
  /** Lo que se lee antes de pedir: qué hay, qué falta y quién lo hace primero. */
  resumen(objeto: string, material?: string): string {
    const t = this.tecnica(objeto)!, p = this.plan(t, material).slice(0, -1), cat = this.t.w.catalogo;
    if (!p.length) return 'Hay de todo en los cestos.';
    const nombre = (q: PasoPedido) => (q.objeto === 'piedra' && q.material ? cat.materiales.get(q.material)! : cat.objetos.get(q.objeto)!).nombre.toLowerCase();
    const junta = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0]);
    const busca = p.filter((q) => q.que === 'buscar').map((q) => `${nombre(q)}${q.n > 1 ? ` (${q.n})` : ''}`);
    const hace = [...new Set(p.filter((q) => q.que === 'hacer').map(nombre))];
    return [busca.length ? `Falta ${junta(busca)}: saldrán a por ello.` : '', hace.length ? `Antes hay que hacer ${junta(hace)}.` : ''].filter(Boolean).join(' ');
  }

  // ── Encargar y seguir ──
  pedir(objeto: string, material?: string, quien = this.maestro(objeto)): Pedido | string {
    const no = this.pega(objeto, material);
    if (no || !quien) return no ?? 'No hay nadie en casa que sepa.';
    const p: Pedido = { id: this.sig++, tecnica: this.tecnica(objeto)!.id, material, quien: quien.def.id, fallos: 0 };
    this.lista.push(p);
    return p;
  }
  cancelar(id: number): void {
    const i = this.lista.findIndex((p) => p.id === id);
    if (i >= 0) this.lista.splice(i, 1);
    for (const p of this.t.personas) if (p.tarea?.pedido === id) this.t.liberar(p);
  }
  tecnicaDe(p: Pedido): TecnicaDef { return this.epoca.tecnicas.find((t) => t.id === p.tecnica)!; }
  nombre(p: Pedido): string {
    const o = this.tecnicaDe(p).resultado.objeto!, m = p.material && this.t.w.catalogo.materiales.get(p.material);
    return `${this.pedible(o)?.un ?? this.t.w.catalogo.objetos.get(o)!.nombre.toLowerCase()}${m ? ` de ${m.nombre.toLowerCase()}` : ''}`;
  }
  /** Por dónde va, en una frase. */
  estado(p: Pedido): string {
    const q = this.t.personas.filter((o) => o.tarea?.pedido === p.id);
    if (!q.length) return this.t.esNoche ? 'Mañana, con luz' : 'Esperan a tener las manos libres';
    return q.map((o) => `${o.def.nombre} ${o.tarea!.que === 'coger' ? `busca ${o.tarea!.nombre}` : `hace ${o.tarea!.nombre}`}`).join('. ');
  }

  /** Una vez por segundo o así: reparte el siguiente trabajo de cada encargo. */
  repasar(): void {
    const { t } = this;
    if (t.esNoche || t.fiesta > t.w.reloj.dias) return;
    for (const p of [...this.lista]) {
      if (t.personas.some((o) => o.tarea?.pedido === p.id)) continue;
      const tec = this.tecnicaDe(p);
      if (!tec) { this.cancelar(p.id); continue; }
      const pasos = this.plan(tec, p.material);
      const buscar = pasos.filter((q) => q.que === 'buscar');
      if (buscar.length) { for (const q of buscar.slice(0, 2)) this.aBuscar(p, q); continue; }
      const q = pasos[0], ultimo = pasos.length === 1;
      const libres = t.personas.filter((o) => t.disponible(o) && !o.menor && o.cansancio < 88);
      const m = this.mana(q.tecnica!);
      let quien = ultimo ? libres.find((o) => o.def.id === p.quien) : libres.sort((a, b) => destreza(b, m) - destreza(a, m))[0];
      // Si quien iba a hacerla ya no está, la acaba otra persona.
      if (ultimo && !t.personas.some((o) => o.def.id === p.quien && !o.viaje)) quien = this.maestro(tec.resultado.objeto!);
      if (!quien || !t.disponible(quien)) continue;
      t.empezar(quien, { que: 'oficio', ...t.asiento(quien), cerca: 0.6, dura: duraDe(q.tecnica!) * 3, prisa: false, pedida: true, pedido: p.id, tecnica: q.tecnica!.id, material: q.material, nombre: this.t.w.catalogo.objetos.get(q.objeto)!.nombre.toLowerCase(), porque: ultimo ? 'Se lo has pedido' : `Hace falta para ${this.nombre(p)}` });
    }
  }
  private aBuscar(p: Pedido, q: PasoPedido): void {
    const { t } = this, cat = t.w.catalogo;
    this.sabido.delete(`${q.objeto}/${q.material ?? ''}`);
    const f = this.donde(q.objeto, q.material);
    const nombre = (q.objeto === 'piedra' && q.material ? cat.materiales.get(q.material)! : cat.objetos.get(q.objeto)!).nombre.toLowerCase();
    if (!f) {
      if (++p.fallos < 6) return;
      this.cancelar(p.id);
      t.alSuceso({ que: 'sinPedido', persona: t.personas.find((o) => o.def.id === p.quien) ?? t.tu, texto: `No encuentran ${nombre} cerca. Se quedan sin hacer ${this.nombre(p)}.` });
      return;
    }
    const quien = t.personas.filter((o) => t.disponible(o) && !o.menor && o.cansancio < 82).sort((a, b) => destreza(b, 'recoger') - destreza(a, 'recoger') + (Math.hypot(a.e.x - f.x, a.e.z - f.z) - Math.hypot(b.e.x - f.x, b.e.z - f.z)) / 80)[0];
    if (quien) t.empezar(quien, { que: 'coger', ...f, cerca: 1.1, dura: 1.3, prisa: false, pedida: true, pedido: p.id, objetos: [q.objeto], material: q.material, quedan: Math.max(q.n, 1), nombre, porque: `Hace falta para ${this.nombre(p)}` });
  }
  /** Una pieza o la herramienta entera acaba de salir. */
  hecho(tarea: Tarea, p: Persona, objetos: Objeto[], tosco: number): void {
    const o = this.lista.find((q) => q.id === tarea.pedido);
    if (!o || tarea.tecnica !== o.tecnica) return;
    this.lista.splice(this.lista.indexOf(o), 1);
    p.fiarse(3);
    const como = tosco < 0.05 ? 'Ha salido muy bien' : tosco < 0.16 ? 'Ha salido bien' : 'Ha salido un poco tosca, pero sirve';
    this.t.alSuceso({ que: 'pedido', persona: p, objeto: this.tecnicaDe(o).resultado.objeto, texto: `${p.def.nombre} ha terminado: ${objetos.length ? this.t.w.catalogo.nombre(objetos[0]).toLowerCase() : this.nombre(o)}. ${como}.` });
  }
}
