import type { Aprovechamiento, ElementoMundo } from '../datos/tipos';
import { normalizarAngulo } from '../nucleo/mates';
import { CAPAS, escalaDe, giroDe, type Capa, type CeldaPlantas } from './plantas';

/** Lo que el jugador ha cambiado: por ejemplar, qué se ha llevado, hasta qué día y cuántas veces. */
export type Cambios = Record<string, Record<string, [hasta: number, veces: number]>>;

export interface Blanco {
  clave: string;
  elemento: ElementoMundo;
  x: number; y: number; z: number;
  escala: number; giro: number;
  /** Metros desde el personaje hasta su superficie. */
  distancia: number;
}

const MAX_CAMBIOS = 6000;
const claveCelda = (capa: Capa, cx: number, cz: number) => `${capa}:${cx}:${cz}`;
/** Se identifica por el sitio, no por el orden: sobrevive a cambios en el generador. */
const claveSitio = (x: number, z: number) => `${Math.round(x * 10)},${Math.round(z * 10)}`;

export const radioDe = (e: ElementoMundo, escala: number) =>
  e.modelo === 'penasco' ? Math.max(0, 1.12 * escala - 0.2) : e.modelo === 'aguja' ? 1.05 * escala : (e.tronco ?? 0) * escala;

/** Plantas y rocas como fuente de cosas: qué hay a mano, qué se ha cogido y cuándo vuelve. */
export class Recursos {
  private celdas = new Map<string, { celda: CeldaPlantas; w: Float32Array }>();
  /** Avisa de que una celda ha cambiado, para volver a dibujarla y a calcular choques. */
  alCambiar: (c: CeldaPlantas) => void = () => {};

  constructor(private elementos: ElementoMundo[], readonly cambios: Cambios, private dias: () => number) {}

  poner(celda: CeldaPlantas): void {
    const n = celda.datos.length / 4;
    const w = new Float32Array(n);
    for (let i = 0; i < n; i++) w[i] = celda.datos[i * 4 + 3];
    this.celdas.set(claveCelda(celda.capa, celda.cx, celda.cz), { celda, w });
    for (const t of celda.tipos) {
      const el = this.elementos[t.elemento];
      if (!el.aprovechar?.some((a) => a.quita)) continue;
      for (let i = t.desde; i < t.desde + t.cuantos; i++) {
        if (this.quitado(el, claveSitio(celda.datos[i * 4], celda.datos[i * 4 + 2]))) celda.datos[i * 4 + 3] = w[i] % 1;
      }
    }
  }

  quitar(capa: Capa, cx: number, cz: number): void {
    this.celdas.delete(claveCelda(capa, cx, cz));
  }

  private quitado(el: ElementoMundo, clave: string): boolean {
    const c = this.cambios[clave];
    return !!c && el.aprovechar!.some((a) => a.quita && c[a.id] && c[a.id][0] > this.dias());
  }

  /** ¿Se puede sacar esto ahora? */
  disponible(clave: string, a: Aprovechamiento): boolean {
    const c = this.cambios[clave]?.[a.id];
    return !c || c[0] <= this.dias() || c[1] < (a.cargas ?? 1);
  }

  private *cercanas(x: number, z: number, margen: number) {
    for (const capa of ['alta', 'baja'] as Capa[]) {
      const L = CAPAS[capa].lado;
      for (let cx = Math.floor((x - margen) / L); cx <= Math.floor((x + margen) / L); cx++) {
        for (let cz = Math.floor((z - margen) / L); cz <= Math.floor((z + margen) / L); cz++) {
          const c = this.celdas.get(claveCelda(capa, cx, cz));
          if (c) yield c;
        }
      }
    }
  }

  /** Lo aprovechable al alcance de la mano, sin ordenar. */
  alAlcance(x: number, y: number, z: number, alcance: number): Blanco[] {
    const r: Blanco[] = [];
    for (const { celda } of this.cercanas(x, z, alcance + 4)) for (const t of celda.tipos) {
      const el = this.elementos[t.elemento];
      if (!el.aprovechar) continue;
      for (let i = t.desde; i < t.desde + t.cuantos; i++) {
        const o = i * 4;
        const w = celda.datos[o + 3];
        if (w < 1) continue;
        const px = celda.datos[o], pz = celda.datos[o + 2];
        const d0 = Math.hypot(px - x, pz - z);
        if (d0 > alcance + 5) continue;
        const escala = escalaDe(w);
        const distancia = Math.max(0, d0 - radioDe(el, escala));
        if (distancia > alcance || Math.abs(celda.datos[o + 1] - y) > 2.6 + escala) continue;
        r.push({ clave: claveSitio(px, pz), elemento: el, x: px, y: celda.datos[o + 1], z: pz, escala, giro: giroDe(w), distancia });
      }
    }
    return r;
  }

  /** Lo más cercano que ofrece algo, entre lo que hay cargado alrededor. */
  masCercano(x: number, z: number, radio: number, sirve: (a: Aprovechamiento) => boolean, vale: (x: number, z: number) => boolean): { x: number; z: number } | undefined {
    let mejor: { x: number; z: number } | undefined;
    let d0 = radio;
    for (const { celda } of this.cercanas(x, z, radio)) for (const t of celda.tipos) {
      const ap = this.elementos[t.elemento].aprovechar?.filter(sirve);
      if (!ap?.length) continue;
      for (let i = t.desde; i < t.desde + t.cuantos; i++) {
        const o = i * 4;
        if (celda.datos[o + 3] < 1) continue;
        const px = celda.datos[o], pz = celda.datos[o + 2];
        const d = Math.hypot(px - x, pz - z);
        if (d >= d0 || !vale(px, pz)) continue;
        const k = claveSitio(px, pz);
        if (!ap.some((a) => this.disponible(k, a))) continue;
        d0 = d;
        mejor = { x: px, z: pz };
      }
    }
    return mejor;
  }

  /** Apunta que se ha sacado algo. Devuelve si el ejemplar ha desaparecido. */
  aprovechar(b: Blanco, a: Aprovechamiento): boolean {
    const c = (this.cambios[b.clave] ??= {});
    const antes = c[a.id] && c[a.id][0] > this.dias() ? c[a.id][1] : 0;
    c[a.id] = [Math.round((this.dias() + a.renueva) * 100) / 100, antes + 1];
    if (a.quita) this.repintar(b.clave, true);
    this.podar();
    return !!a.quita;
  }

  /** Lo que ya ha vuelto a crecer reaparece, pero solo lejos de la vista del personaje. */
  refrescar(x: number, z: number): void {
    const hoy = this.dias();
    for (const [k, c] of Object.entries(this.cambios)) {
      if (Object.values(c).some(([h]) => h > hoy)) continue;
      const [kx, kz] = k.split(',').map((v) => Number(v) / 10);
      if (Math.hypot(kx - x, kz - z) < 40) continue;
      delete this.cambios[k];
      this.repintar(k, false);
    }
  }

  private repintar(clave: string, quitar: boolean): void {
    const [x, z] = clave.split(',').map((v) => Number(v) / 10);
    for (const { celda, w } of this.cercanas(x, z, 0.1)) for (let i = 0; i < w.length; i++) {
      if (claveSitio(celda.datos[i * 4], celda.datos[i * 4 + 2]) !== clave) continue;
      celda.datos[i * 4 + 3] = quitar ? w[i] % 1 : w[i];
      this.alCambiar(celda);
    }
  }

  private podar(): void {
    const k = Object.keys(this.cambios);
    if (k.length > MAX_CAMBIOS) for (const x of k.slice(0, k.length - MAX_CAMBIOS)) delete this.cambios[x];
  }
}

/** Cuánto hay que girarse para mirar a un punto. */
export const desvio = (x: number, z: number, rumbo: number, bx: number, bz: number) =>
  Math.abs(normalizarAngulo(Math.atan2(bx - x, bz - z) - rumbo));
