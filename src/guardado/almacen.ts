import { aTexto, deTexto, type Partida } from './partida';

/** Lo mínimo que hace falta de localStorage; en los tests se sustituye por un Map. */
export interface Cajon {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

const CLAVES = ['creciente.partida.a', 'creciente.partida.b'];

/**
 * Guarda en dos huecos alternos: si la app se cierra a mitad de una escritura,
 * el otro hueco sigue sano. Es síncrono a propósito, para que dé tiempo a
 * guardar cuando Android manda la app a segundo plano.
 */
export class Almacen {
  private turno = 0;
  constructor(private cajon: Cajon) {}

  guardar(p: Partida): boolean {
    try {
      this.cajon.setItem(CLAVES[this.turno], aTexto(p));
      this.turno = 1 - this.turno;
      return true;
    } catch {
      return false;
    }
  }

  cargar(): Partida | null {
    let mejor: Partida | null = null;
    CLAVES.forEach((k, i) => {
      try {
        const t = this.cajon.getItem(k);
        if (!t) return;
        const p = deTexto(t);
        if (!mejor || p.guardada > mejor.guardada) {
          mejor = p;
          this.turno = 1 - i;
        }
      } catch {
        /* hueco dañado: se usa el otro */
      }
    });
    return mejor;
  }

  borrar(): void {
    for (const k of CLAVES) this.cajon.removeItem(k);
  }
}
