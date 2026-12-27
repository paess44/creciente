import { aTexto, deTexto, VERSION, type Partida } from './partida';

/** Lo mínimo que hace falta de localStorage; en los tests se sustituye por un Map. */
export interface Cajon {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

const CLAVES = ['creciente.partida.a', 'creciente.partida.b'];
/** Copia tal cual de la última partida de una versión anterior. */
const ANTES = 'creciente.partida.antes';
/** La partida que se dejó al empezar otro mundo, para poder volver a ella. */
const APARTADA = 'creciente.partida.apartada';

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
    let texto = '';
    CLAVES.forEach((k, i) => {
      try {
        const t = this.cajon.getItem(k);
        if (!t) return;
        const p = deTexto(t);
        if (!mejor || p.guardada > mejor.guardada) {
          mejor = p;
          texto = t;
          this.turno = 1 - i;
        }
      } catch {
        /* hueco dañado: se usa el otro */
      }
    });
    this.copiar(texto);
    return mejor;
  }

  /** Antes de abrir una partida con un formato nuevo se guarda aparte como estaba. */
  /** Si la partida abierta era de otra versión: cuál y si se ha podido copiar. */
  venia: { version: number; copiada: boolean; texto: string } | null = null;
  private copiar(texto: string): void {
    this.venia = null;
    try {
      const v = texto ? JSON.parse(texto).version : VERSION;
      if (v >= VERSION) return;
      this.venia = { version: v, copiada: false, texto };
      // Una copia de otra versión más vieja no se pisa: se le hace sitio aparte.
      const vieja = this.cajon.getItem(ANTES), w = vieja && JSON.parse(vieja).version;
      if (vieja && w !== v) this.cajon.setItem(`${ANTES}.${w}`, vieja);
      this.cajon.setItem(ANTES, texto);
      this.venia!.copiada = true;
    } catch { /* sin sitio para la copia: la partida sigue en sus dos huecos hasta el primer guardado */ }
  }
  /** Copias de versiones anteriores, la más nueva primero. */
  get anteriores(): { version: number; guardada: string; texto: string }[] {
    return [ANTES, ...Array.from({ length: VERSION - 1 }, (_, i) => `${ANTES}.${VERSION - 1 - i}`)].flatMap((k) => {
      try {
        const texto = this.cajon.getItem(k), p = texto && JSON.parse(texto);
        return p ? [{ version: p.version, guardada: String(p.guardada ?? ''), texto: texto! }] : [];
      } catch { return []; }
    });
  }

  /** Deja la partida a un lado antes de empezar otra. Dice si ha podido. */
  apartar(p: Partida): boolean {
    try {
      this.cajon.setItem(APARTADA, aTexto(p));
      return true;
    } catch { return false; }
  }
  get apartada(): Partida | null {
    try {
      const t = this.cajon.getItem(APARTADA);
      return t ? deTexto(t) : null;
    } catch { return null; }
  }

  borrar(): void {
    for (const k of CLAVES) this.cajon.removeItem(k);
  }
}
