/** Lo que el personaje ha visto del mundo, en cuadros de 32 m, y las marcas que ha puesto. */
export const LADO_MAPA = 384;
/** Lado del mapa cuando el mundo medía 4 km. Aquellos cuadros van en el centro del de ahora. */
const LADO_ANTES = 128;
export type TipoMarca = 'campamento' | 'piedra' | 'comida' | 'peligro' | 'agua';
export interface Marca { x: number; z: number; tipo: TipoMarca }
export interface MapaGuardado { visto: string; marcas: Marca[] }
export const mapaVacio = (): MapaGuardado => ({ visto: '', marcas: [] });

export class Exploracion {
  readonly bits = new Uint8Array((LADO_MAPA * LADO_MAPA) / 8);
  /** Sube cada vez que se descubre algo, para saber cuándo repintar. */
  version = 0;
  readonly marcas: Marca[];

  constructor(private lado: number, g: MapaGuardado) {
    this.marcas = g.marcas;
    try {
      const t = atob(g.visto);
      if (t.length === (LADO_ANTES * LADO_ANTES) / 8) {
        const fila = LADO_ANTES / 8, d = (LADO_MAPA - LADO_ANTES) / 2;
        for (let i = 0; i < t.length; i++) this.bits[((Math.floor(i / fila) + d) * LADO_MAPA + d) / 8 + (i % fila)] = t.charCodeAt(i);
      } else for (let i = 0; i < Math.min(t.length, this.bits.length); i++) this.bits[i] = t.charCodeAt(i);
    } catch { /* mapa dañado: se vuelve a explorar */ }
  }

  private indice(x: number, z: number): number {
    const i = Math.floor((x / this.lado + 0.5) * LADO_MAPA);
    const j = Math.floor((z / this.lado + 0.5) * LADO_MAPA);
    return i < 0 || j < 0 || i >= LADO_MAPA || j >= LADO_MAPA ? -1 : j * LADO_MAPA + i;
  }

  visto(x: number, z: number): boolean {
    const k = this.indice(x, z);
    return k >= 0 && (this.bits[k >> 3] & (1 << (k & 7))) !== 0;
  }

  ver(x: number, z: number, radio: number): void {
    const paso = this.lado / LADO_MAPA;
    const n = Math.ceil(radio / paso);
    let nuevo = false;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      if (Math.hypot(i, j) * paso > radio) continue;
      const k = this.indice(x + i * paso, z + j * paso);
      if (k < 0 || this.bits[k >> 3] & (1 << (k & 7))) continue;
      this.bits[k >> 3] |= 1 << (k & 7);
      nuevo = true;
    }
    if (nuevo) this.version++;
  }

  /** Parte del mundo explorada, de 0 a 1. */
  parte(): number {
    let n = 0;
    for (let b of this.bits) for (; b; b &= b - 1) n++;
    return n / (LADO_MAPA * LADO_MAPA);
  }

  guardar(): MapaGuardado {
    let t = '';
    for (const b of this.bits) t += String.fromCharCode(b);
    return { visto: btoa(t), marcas: this.marcas };
  }
}
