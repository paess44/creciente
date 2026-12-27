import type { Agua } from '../mundo/generador';

type Punto = { x: number; z: number };
/** Lo que hay que saber del suelo para escoger dónde cavar. */
export interface Suelo { alto(x: number, z: number): number; agua(x: number, z: number, s: Agua): Agua; libre(x: number, z: number, r: number): boolean }

/** Metros de zanja por delante, con el fondo a cada paso: [x, z, fondo]. */
export type Cauce = [number, number, number][];
const RADIO = 125;
/** Lo que se puede cavar o levantar con palos, astas y manos. */
const HONDO = 1.35, RESALTO = 0.35;

/** Escoge dónde poner lo que depende del terreno: un huerto, una zanja que baje sola, un pozo que llegue al agua. */
export class Parajes {
  private orillas: { x: number; z: number; nivel: number }[] | null = null;
  private ag: Agua = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
  constructor(private s: Suelo, private casa: Punto) {}

  /** Agua dulce de alrededor, con su altura. Se mira una vez. */
  private rios(): { x: number; z: number; nivel: number }[] {
    while (!this.orillas) this.explorar();
    return this.orillas;
  }
  private fila = -RADIO;
  private halladas: { x: number; z: number; nivel: number }[] = [];
  /** Unas filas más del agua de alrededor. */
  private explorar(): void {
    const r = this.halladas;
    for (const hasta = this.fila + 40; this.fila < hasta && this.fila <= RADIO; this.fila += 5) for (let b = -RADIO; b <= RADIO; b += 5) {
      const x = this.casa.x + this.fila, z = this.casa.z + b, q = this.s.agua(x, z, this.ag);
      if (!q.salada && q.nivel - this.s.alto(x, z) > 0.12) r.push({ x, z, nivel: q.nivel });
    }
    if (this.fila > RADIO) this.orillas = r;
  }
  /** Lo que sube y baja el suelo en un círculo; infinito con agua. */
  desnivel(x: number, z: number, r: number): number {
    let a = Infinity, b = -Infinity;
    for (let k = 0; k < 9; k++) {
      const px = x + (k ? Math.sin(k * 0.785) * r : 0), pz = z + (k ? Math.cos(k * 0.785) * r : 0), h = this.s.alto(px, pz);
      if (this.s.agua(px, pz, this.ag).nivel > h - 0.15) return Infinity;
      a = Math.min(a, h); b = Math.max(b, h);
    }
    return b - a;
  }
  private *cercanos(min: number, max: number, paso = 6): Generator<Punto> {
    for (let r = min; r <= max; r += paso) for (let k = 0, n = Math.ceil((r * 6.283) / paso / 1.3); k < n; k++) yield { x: this.casa.x + Math.sin((k / n) * 6.283 + r) * r, z: this.casa.z + Math.cos((k / n) * 6.283 + r) * r };
  }

  /** El agua más cercana a un punto. */
  ribera(x: number, z: number): { x: number; z: number; nivel: number; d: number } | null {
    let m = null, d0 = Infinity;
    for (const o of this.rios()) { const d = Math.hypot(o.x - x, o.z - z); if (d < d0) { d0 = d; m = { ...o, d }; } }
    return m;
  }
  /** Un cauce que baja desde el río hasta un punto sin cavar más de lo posible. */
  cauce(h: Punto): { cauce: Cauce; cavar: number } | null {
    const alto = this.s.alto(h.x, h.z);
    const r = this.rios().filter((o) => o.nivel > alto - HONDO * 0.75).map((o) => ({ o, d: Math.hypot(o.x - h.x, o.z - h.z) })).filter((q) => q.d > 9 && q.d < 95).sort((a, b) => a.d - b.d);
    let mejor: { cauce: Cauce; cavar: number } | null = null;
    // Solo las bocas más prometedoras, una por zona.
    const vistas: Punto[] = [];
    for (const { o, d } of r) {
      if (vistas.length > 22) break;
      if (vistas.some((v) => Math.hypot(v.x - o.x, v.z - o.z) < 9)) continue;
      vistas.push(o);
      for (const comba of [0, 0.16, -0.16, 0.32, -0.32]) {
        const n = Math.ceil(d / 2.5), c: Cauce = [];
        let cavar = 0, vale = true, seco = 0;
        for (let i = 0; i <= n && vale; i++) {
          const t = i / n, s = Math.sin(t * Math.PI) * comba * d;
          const x = o.x + (h.x - o.x) * t + ((h.z - o.z) / d) * s, z = o.z + (h.z - o.z) * t - ((h.x - o.x) / d) * s;
          // El fondo baja un poco a cada metro: si no, el agua no corre.
          const fondo = o.nivel - 0.22 - i * 2.5 * 0.004, y = this.s.alto(x, z), hoyo = y - fondo;
          if (this.s.agua(x, z, this.ag).nivel > y) { if (seco) vale = false; c.length = 0; c.push([x, z, fondo]); continue; }
          seco++;
          if (hoyo > HONDO || hoyo < -RESALTO || !this.s.libre(x, z, 0.7)) vale = false;
          cavar += 0.4 + Math.max(0, hoyo);
          c.push([x, z, fondo]);
        }
        if (!vale || c.length < 4) continue;
        const llega = c[c.length - 1][2];
        if (alto - llega > HONDO * 0.8) continue;
        if (!mejor || cavar < mejor.cavar) mejor = { cauce: c.map(([x, z, y]) => [+x.toFixed(1), +z.toFixed(1), +y.toFixed(2)]), cavar };
      }
    }
    return mejor;
  }
  /** La zanja que menos cuesta hasta el sembrado o hasta casa. */
  zanja(huerto?: Punto): { cauce: Cauce; cavar: number } | null {
    const g = this.zanjear(huerto);
    for (;;) { const r = g.next(); if (r.done) return r.value; }
  }
  /** Lo mismo a poquitos, para no parar el juego mientras se mira el terreno. */
  *zanjear(huerto?: Punto): Generator<void, { cauce: Cauce; cavar: number } | null> {
    while (!this.orillas) { this.explorar(); yield; }
    let m: { cauce: Cauce; cavar: number } | null = null;
    const l: Punto[] = [];
    if (huerto) l.push(huerto);
    if (huerto) for (let k = 0; k < 8; k++) l.push({ x: huerto.x + Math.sin(k * 0.785) * 5, z: huerto.z + Math.cos(k * 0.785) * 5 });
    else l.push(...this.cercanos(9, 30, 5));
    for (const p of l) {
      if (p !== huerto && (this.desnivel(p.x, p.z, 1) > 0.9 || !this.s.libre(p.x, p.z, 1))) continue;
      const c = this.cauce(p), n = c && c.cavar + Math.hypot(p.x - this.casa.x, p.z - this.casa.z) * 0.5;
      if (c && (!m || n! < m.cavar)) m = { cauce: c.cauce, cavar: n! };
      yield;
    }
    return m;
  }
  /** Tierra llana para sembrar. Si se puede, donde el agua llegue sola. */
  huerto(zanja?: Punto): { x: number; z: number; cauce: { cauce: Cauce; cavar: number } | null } | null {
    const l: { p: Punto; n: number }[] = [];
    for (const p of this.cercanos(17, 72)) {
      const d = this.desnivel(p.x, p.z, 4.2);
      if (d > 1.1 || !this.s.libre(p.x, p.z, 3)) continue;
      const o = this.ribera(p.x, p.z), sube = o ? this.s.alto(p.x, p.z) - o.nivel : 9;
      l.push({ p, n: d * 1.5 + Math.hypot(p.x - this.casa.x, p.z - this.casa.z) * 0.02 + Math.max(0, sube) * 0.8 + (o ? o.d * 0.01 : 1) + (zanja ? Math.max(0, Math.hypot(p.x - zanja.x, p.z - zanja.z) - 6) * 0.25 : 0) });
    }
    l.sort((a, b) => a.n - b.n);
    if (zanja && l.length) return { ...l[0].p, cauce: null };
    for (const { p } of l.slice(0, 26)) { const c = this.cauce(p); if (c) return { ...p, cauce: c }; }
    return l.length ? { ...l[0].p, cauce: null } : null;
  }
  /** Dónde cavar un pozo y a cuántos metros saldrá el agua: más o menos a la altura del río más cercano. */
  pozo(): { x: number; z: number; hondo: number } | null {
    let m: { x: number; z: number; hondo: number } | null = null, n0 = Infinity;
    for (const p of this.cercanos(6, 34, 4)) {
      if (this.desnivel(p.x, p.z, 1.5) > 0.9 || !this.s.libre(p.x, p.z, 1.6)) continue;
      const o = this.ribera(p.x, p.z);
      if (!o) return null;
      const hondo = Math.max(1.2, this.s.alto(p.x, p.z) - o.nivel + 0.6 + o.d * 0.008), n = hondo + Math.hypot(p.x - this.casa.x, p.z - this.casa.z) * 0.06;
      if (hondo < 10 && n < n0) { n0 = n; m = { ...p, hondo }; }
    }
    return m;
  }
  /** Una hondonada donde ya se junta el agua de lluvia. */
  hondonada(): Punto | null {
    let m: Punto | null = null, n0 = Infinity;
    for (const p of this.cercanos(12, 48, 5)) {
      const d = this.desnivel(p.x, p.z, 3);
      if (d > 1.5 || !this.s.libre(p.x, p.z, 2.6)) continue;
      let alrededor = 0;
      for (let k = 0; k < 8; k++) alrededor += this.s.alto(p.x + Math.sin(k * 0.785) * 11, p.z + Math.cos(k * 0.785) * 11);
      const n = d - (alrededor / 8 - this.s.alto(p.x, p.z)) * 1.4 + Math.hypot(p.x - this.casa.x, p.z - this.casa.z) * 0.02;
      if (n < n0) { n0 = n; m = p; }
    }
    return m;
  }
}
