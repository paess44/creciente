import type { AprenderDef, PasoAprender } from './datos/tipos';

export interface AprendeGuardado {
  activa: boolean;
  /** Cuántas veces se ha hecho cada cosa desde que empezó la guía. */
  cuenta: Record<string, number>;
  /** Avisos de primera vez que ya se han enseñado. */
  avisos: string[];
  /** Pasos dados por hechos sin hacerlos. */
  saltos: string[];
}
export const aprendeNuevo = (): AprendeGuardado => ({ activa: true, cuenta: {}, avisos: [], saltos: [] });

export type Novedad = { que: 'paso' | 'capitulo' | 'fin'; paso: PasoAprender; capitulo: string } | { que: 'aviso'; titulo: string; texto: string };

/** La guía: capítulos de pasos que se cumplen jugando y avisos la primera vez que pasa algo. No bloquea nada. */
export class Aprende {
  constructor(readonly def: AprenderDef, readonly g: AprendeGuardado, private avisa: (n: Novedad) => void = () => {}) {}

  hecho(p: PasoAprender): boolean { return this.g.saltos.includes(p.id) || this.van(p) >= p.n; }
  van(p: PasoAprender): number { return Math.min(p.n, this.g.cuenta[p.que] ?? 0); }
  /** Lo que toca ahora. */
  get paso(): PasoAprender | null {
    if (!this.g.activa) return null;
    for (const c of this.def.capitulos) for (const p of c.pasos) if (!this.hecho(p)) return p;
    return null;
  }
  get capitulo(): AprenderDef['capitulos'][number] | null {
    const p = this.paso;
    return p ? this.def.capitulos.find((c) => c.pasos.includes(p))! : null;
  }
  get acabada(): boolean { return this.def.capitulos.every((c) => c.pasos.every((p) => this.hecho(p))); }

  /** Ha pasado algo. Cuenta aunque la guía esté apagada: al volver a ponerla no repite lo ya hecho. */
  pasa(que: string): void {
    const antes = this.paso, cap = this.capitulo;
    this.g.cuenta[que] = Math.min(99, (this.g.cuenta[que] ?? 0) + 1);
    if (!this.g.activa) return;
    const a = this.def.avisos.find((q) => q.que === que);
    if (a && !this.g.avisos.includes(que)) { this.g.avisos.push(que); this.avisa({ que: 'aviso', titulo: a.titulo, texto: a.texto }); }
    this.compara(antes, cap?.nombre);
  }
  private compara(antes: PasoAprender | null, nombre = ''): void {
    if (!antes || !this.hecho(antes)) return;
    const otro = this.capitulo?.nombre;
    this.avisa({ que: !this.paso ? 'fin' : otro !== nombre ? 'capitulo' : 'paso', paso: antes, capitulo: otro ?? '' });
  }
  saltar(): void {
    const p = this.paso, cap = this.capitulo?.nombre;
    if (!p) return;
    this.g.saltos.push(p.id);
    this.compara(p, cap);
  }
  /** Vuelve a empezar desde el primer paso. */
  repetir(): void { Object.assign(this.g, aprendeNuevo()); }
}
