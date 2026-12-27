import type { Reloj } from './tiempo';
import type { Sociedad, SucesoSociedad } from './tribu/sociedad';
import type { Tribu } from './tribu/tribu';

export type Cuanto = 'manana' | 'estacion' | 'anio';
/** Trozos en que se cuenta cada día. */
const TROZOS = 48;
/** Hora a la que se vuelve a mirar. */
const MANANA = 0.3;

/** Pasa el tiempo sin mirarlo: días enteros contados por encima, que se paran si ocurre algo gordo. */
export class Salto {
  /** Lo que ha ido pasando, para contarlo. */
  readonly notas: { dia: number; texto: string }[] = [];
  /** Lo que ha hecho parar, si algo lo ha hecho. */
  parado: SucesoSociedad | null = null;
  readonly desde: number;
  hasta: number;
  private hambre = 0;

  constructor(private w: { tribu: Tribu; sociedad: Sociedad; reloj: Reloj; repasar: () => void }, cuanto: Cuanto) {
    const { reloj, tribu, sociedad } = w;
    this.desde = reloj.dias;
    const prox = Math.floor(reloj.dias - MANANA + 0.04) + 1 + MANANA;
    this.hasta = cuanto === 'manana' ? prox : prox - 1 + (cuanto === 'estacion' ? 0.25 : 1) * reloj.def.diasPorAnio;
    tribu.antesDeSaltar();
    sociedad.sinMirar = true;
  }
  get acabado(): boolean { return !!this.parado || this.w.reloj.dias >= this.hasta - 1e-6; }
  get quedan(): number { return Math.max(0, Math.round(this.hasta - this.w.reloj.dias)); }
  get avance(): number { return (this.w.reloj.dias - this.desde) / (this.hasta - this.desde); }

  /** Lo que cuenta la sociedad mientras tanto pasa por aquí. */
  oye(s: SucesoSociedad): void {
    this.notas.push({ dia: Math.floor(this.w.reloj.dias), texto: s.titulo && !s.texto.includes(s.titulo) ? `${s.titulo}. ${s.texto}` : s.texto });
    if (s.gran && !this.parado) this.parado = s;
  }
  paso(): void {
    const { tribu, sociedad, reloj } = this.w, d = Math.min(1 / TROZOS, this.hasta - reloj.dias);
    reloj.dias += d;
    tribu.aLoLejos(d);
    // Las salidas van a trocitos: así paran en cada sitio como si se las mirara.
    for (let k = 0; k < 3; k++) sociedad.paso((d * reloj.def.segundosPorDia) / 3);
    tribu.ingenio.paso(true);
    this.w.repasar();
    this.hambre = sociedad.diasComida < 0.25 ? this.hambre + d : 0;
    if (this.hambre > 0.9 && !this.parado) this.oye({ que: 'triste', gran: true, titulo: 'No queda comida', texto: 'Llevan un día sin apenas comer. Algo hay que hacer antes de seguir.' });
  }
  /** Se vuelve a mirar: cada cual en su sitio. */
  acabar(): void {
    const { tribu, sociedad } = this.w;
    sociedad.sinMirar = false;
    tribu.trasSaltar();
  }
}
