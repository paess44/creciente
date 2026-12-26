import type { Objeto } from '../datos/tipos';
import { LUGARES, type Lugar } from '../lugares';
import { claveDe, masaDe, type Mochila, type Monton } from './mochila';

/** Pasar cosas de la mochila a un sitio de guardar, y al revés. */
export class Deposito {
  constructor(readonly lugar: Lugar, private mochila: Mochila) {}

  private get cosas(): Objeto[] {
    return (this.lugar.guarda ??= []);
  }
  get capacidad(): { kg: number; litros: number } {
    return LUGARES[this.lugar.tipo].guarda!;
  }
  ocupado(): { kg: number; litros: number } {
    return this.mochila.ocupado(this.cosas);
  }
  montones(): Monton[] {
    return this.mochila.montones(this.cosas);
  }
  private cabe(o: Objeto): boolean {
    const c = this.capacidad, u = this.ocupado();
    return u.kg + masaDe(o) <= c.kg + 1e-6 && u.litros + this.mochila.cat.objetos.get(o.def)!.volumenL <= c.litros + 1e-6;
  }

  /** Mete hasta `n` iguales. Devuelve cuántos han entrado. */
  meter(clave: string, n = Infinity): number {
    let i = 0;
    for (; i < n; i++) {
      const o = this.mochila.uno(clave);
      if (!o || !this.cabe(o)) break;
      this.mochila.sacar(clave, 1);
      this.cosas.push(o);
    }
    return i;
  }

  /** Saca hasta `n` iguales mientras quepan en la mochila. */
  sacar(clave: string, n = Infinity): number {
    let i = 0;
    for (; i < n; i++) {
      // Primero lo que antes se pasa o está más gastado.
      const o = this.cosas.filter((q) => claveDe(q) === clave).sort((a, b) => b.desgaste - a.desgaste)[0];
      if (!o || !this.mochila.meter(o)) break;
      this.cosas.splice(this.cosas.indexOf(o), 1);
    }
    return i;
  }

  /** Lo que no hace falta llevar encima: todo menos lo de la mano, la barra, lo puesto, los recipientes y el odre. */
  sobrante(): Monton[] {
    const { inv } = this.mochila;
    return this.mochila.montones().filter((m) => m.clave !== inv.mano && m.clave !== inv.puesto && !m.def.contenedor && !m.def.bebida && !m.def.prende
      && !(inv.barra.includes(m.clave) && (m.def.piezas.length > 1 || m.def.comestible)));
  }
  meterSobrante(): number {
    return this.sobrante().reduce((s, m) => s + this.meter(m.clave), 0);
  }
  sacarTodo(): number {
    return this.montones().reduce((s, m) => s + this.sacar(m.clave), 0);
  }
}
