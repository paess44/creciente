import { BIOMAS, type ElementoMundo, type Epoca } from '../datos/tipos';
import type { MundoGenerado } from './generador';
import type { SueloVisible } from './malla';
import { crearAzar, hashEnteros } from '../nucleo/azar';
import { Ruido } from '../nucleo/ruido';

export type Capa = 'alta' | 'baja';
/** Lado de la celda (m) y separación entre candidatos en cada capa. */
export const CAPAS: Record<Capa, { lado: number; paso: number }> = {
  alta: { lado: 64, paso: 4 },
  baja: { lado: 32, paso: 1.45 },
};

export interface CeldaPlantas {
  capa: Capa;
  cx: number;
  cz: number;
  /** Tramos consecutivos de `datos`: qué elemento y cuántos ejemplares. */
  tipos: { elemento: number; desde: number; cuantos: number }[];
  /** 4 números por ejemplar: x, y, z y escala+giro empaquetados. */
  datos: Float32Array;
}

/** Empaqueta escala (hasta ±0,005) y giro en un solo número. */
export const empaquetar = (escala: number, giro01: number) => Math.round(escala * 100) + Math.min(0.99, giro01);
export const escalaDe = (w: number) => Math.floor(w) / 100;
export const giroDe = (w: number) => (w - Math.floor(w)) * Math.PI * 2;

const NB = BIOMAS.length;
const GEO = 9; // rejilla de muestreo por celda

export class Sembrador {
  readonly elementos: ElementoMundo[];
  private porCapa: Record<Capa, number[]>;
  private densidades: Float32Array[];
  private zonas = new Map<number, { x: number; z: number; r2: number }[]>();
  private w = new Float32Array(NB);
  private ag = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
  private corros: Ruido;

  constructor(private gen: MundoGenerado, private suelo: SueloVisible, epoca: Epoca) {
    this.elementos = listaElementos(epoca);
    this.porCapa = { alta: [], baja: [] };
    this.elementos.forEach((e, i) => this.porCapa[e.capa].push(i));
    this.densidades = this.elementos.map((e) => Float32Array.from(BIOMAS, (b) => e.densidad[b] ?? 0));
    this.elementos.forEach((e, i) => {
      if (!e.cercaDe) return;
      this.zonas.set(i, [e.cercaDe].flat().map((c) => {
        const h = epoca.mundo.hitos.find((x) => x.id === c.hito)!;
        return { x: h.x, z: h.z, r2: c.radio ** 2 };
      }));
    });
    this.corros = new Ruido(gen.semilla ^ 0xf10a);
  }

  generar(capa: Capa, cx: number, cz: number): CeldaPlantas {
    const { lado, paso } = CAPAS[capa];
    const { gen, suelo, w } = this;
    const x0 = cx * lado;
    const z0 = cz * lado;
    const n = Math.floor(lado / paso);
    const azar = crearAzar(hashEnteros(gen.semilla, cx, cz, capa === 'alta' ? 11 : 29));
    const lista = this.porCapa[capa];
    const areaHa = (paso * paso) / 10000;

    // Biomas muestreados en una rejilla gruesa: cambian despacio.
    const q = lado / (GEO - 1);
    const biomas = new Float32Array(GEO * GEO * NB);
    for (let j = 0; j < GEO; j++) for (let i = 0; i < GEO; i++) {
      const x = x0 + i * q;
      const z = z0 + j * q;
      const h = suelo.en(x, z);
      const p = Math.hypot(suelo.en(x + 3, z) - h, suelo.en(x, z + 3) - h) / 3;
      gen.biomas(x, z, h, p, w);
      biomas.set(w, (j * GEO + i) * NB);
    }

    const porTipo = new Map<number, number[]>();
    const acum = new Float32Array(lista.length);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a1 = azar(), a2 = azar(), a3 = azar(), a4 = azar(), a5 = azar();
      const x = x0 + (i + 0.08 + 0.84 * a1) * paso;
      const z = z0 + (j + 0.08 + 0.84 * a2) * paso;
      const gi = Math.min(GEO - 1, Math.round((x - x0) / q));
      const gj = Math.min(GEO - 1, Math.round((z - z0) / q));
      const o = (gj * GEO + gi) * NB;
      let total = 0;
      for (let k = 0; k < lista.length; k++) {
        const e = lista[k];
        const cerca = this.zonas.get(e);
        let d = 0;
        if (!cerca || cerca.some((q) => (x - q.x) ** 2 + (z - q.z) ** 2 < q.r2)) {
          const ds = this.densidades[e];
          for (let b = 0; b < NB; b++) d += ds[b] * biomas[o + b];
          // Cada especie crece a corros, no repartida como una alfombra.
          if (d > 0) d *= Math.max(0, 1 + 1.5 * this.corros.en(x / 47 + e * 13.7, z / 47 - e * 7.1));
        }
        total += d * areaHa;
        acum[k] = total;
      }
      if (a3 >= total) continue;
      let k = 0;
      while (acum[k] <= a3) k++;
      const id = lista[k];
      const e = this.elementos[id];
      const y = suelo.en(x, z);
      const pend = Math.hypot(suelo.en(x + 1.5, z) - y, suelo.en(x, z + 1.5) - y) / 1.5;
      if (pend > e.pendienteMax) continue;
      const prof = gen.agua(x, z, this.ag).nivel - y;
      if (prof < e.agua[0] || prof > e.agua[1]) continue;
      if (this.ocupado(x, z, capa)) continue;
      // Más ejemplares pequeños que grandes.
      const escala = e.escala[0] + (e.escala[1] - e.escala[0]) * a4 ** 1.6;
      this.apuntar(porTipo, id, x, y, z, empaquetar(escala, a5));
    }
    if (capa === 'alta') {
      for (const h of gen.colocados) {
        if (Math.floor(h.x / lado) !== cx || Math.floor(h.z / lado) !== cz) continue;
        const id = this.elementos.findIndex((e) => e.id === h.elemento);
        const g = (((h.giro / (Math.PI * 2)) % 1) + 1) % 1;
        this.apuntar(porTipo, id, h.x, suelo.en(h.x, h.z), h.z, empaquetar(h.escala, g));
      }
    }

    let total = 0;
    for (const v of porTipo.values()) total += v.length;
    const datos = new Float32Array(total);
    const tipos: CeldaPlantas['tipos'] = [];
    let p = 0;
    for (const [elemento, v] of [...porTipo].sort((a, b) => a[0] - b[0])) {
      datos.set(v, p);
      tipos.push({ elemento, desde: p / 4, cuantos: v.length / 4 });
      p += v.length;
    }
    return { capa, cx, cz, tipos, datos };
  }

  private apuntar(m: Map<number, number[]>, id: number, x: number, y: number, z: number, w: number): void {
    let l = m.get(id);
    if (!l) m.set(id, (l = []));
    l.push(x, y, z, w);
  }

  /** Deja despejados los hitos y el punto de partida. */
  private ocupado(x: number, z: number, capa: Capa): boolean {
    const i = this.gen.def.inicio;
    if (capa === 'alta' && (x - i.x) ** 2 + (z - i.z) ** 2 < 49) return true;
    for (const h of this.gen.colocados) {
      const r = capa === 'alta' ? 13 : h.elemento.startsWith('abrigo') ? 8 : 2;
      if ((x - h.x) ** 2 + (z - h.z) ** 2 < r * r) return true;
    }
    return false;
  }
}

/** Orden estable compartido por la simulación, el trabajador y el render. Lo nuevo va al final: el orden decide los corros. */
export const listaElementos = (e: Epoca): ElementoMundo[] => [...e.flora, ...e.rocas, ...e.sueltos, ...e.lejanas];
