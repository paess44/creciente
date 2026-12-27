import type { Agua } from './generador';
import type { Entorno } from './obstaculos';
import type { Lugar } from '../lugares';

type Punto = { x: number; z: number };
export type Ruta = [number, number][];

/** Metros de cada cuadro. */
const L = 2.5;
/** Un trozo son 32 × 32 cuadros, que se miran según hacen falta. */
const T = 32;
/** Hasta dónde se conoce palmo a palmo lo que rodea la casa. */
export const CERCANIAS = 135;
/** Lo que ocupa cada cosa montada, para no atravesarla. */
export const ESTORBO: Partial<Record<Lugar['tipo'], number>> = { hoguera: 1.35, choza: 2.3, cama: 0, huerto: 0, zanja: 0, trampas: 0, tumba: 0.7, balsa: 2.6, granero: 1.7, pozo: 1.2, secadero: 1.2, cantera: 0, lenera: 1.3 };

interface Trozo { alto: Float32Array; pega: Float32Array; uso: Float32Array }
/** Cuadro que no se puede pisar. */
const NO = 1e6;

/** Por dónde se anda cerca de casa: rodea agua honda, paredes y chozas, y prefiere lo ya pisado. */
export class Andares {
  private trozos = new Map<number, Trozo>();
  private ag: Agua = { nivel: 0, corrienteX: 0, corrienteZ: 0 };
  /** Metros andando desde casa, por cuadro. */
  private campo: Map<number, number> | null = null;
  private casa: Punto = { x: 1e9, z: 1e9 };
  private firma = '';
  private tapados = new Set<number>();
  private corte = new Map<number, number>();
  private turno = 0;
  /** Cambia cuando los senderos se han marcado más, para volver a dibujarlos. */
  version = 0;

  constructor(private entorno: Entorno, private lugares: () => readonly Lugar[], private limite: number, senderos?: string) {
    if (senderos) this.leer(senderos);
  }

  private c = (v: number) => Math.floor(v / L) + 8192;
  private clave(x: number, z: number): number { return this.c(x) * 16384 + this.c(z); }
  private cx = (k: number) => (Math.floor(k / 16384) - 8192 + 0.5) * L;
  private cz = (k: number) => ((k % 16384) - 8192 + 0.5) * L;

  private trozo(k: number): [Trozo, number] {
    const a = Math.floor(k / 16384), b = k % 16384, q = Math.floor(a / T) * 512 + Math.floor(b / T);
    let t = this.trozos.get(q);
    if (!t) this.trozos.set(q, (t = { alto: new Float32Array(T * T).fill(NaN), pega: new Float32Array(T * T), uso: new Float32Array(T * T) }));
    return [t, (a % T) * T + (b % T)];
  }
  private mirar(t: Trozo, i: number, k: number): void {
    const x = this.cx(k), z = this.cz(k);
    const h = this.entorno.apoyo(x, z, 1e4), hondo = this.entorno.agua(x, z, this.ag).nivel - h;
    t.alto[i] = h;
    const p = { x, z };
    this.entorno.separar(p, 0.4);
    t.pega[i] = Math.max(Math.abs(x), Math.abs(z)) > this.limite - 2 || hondo > 0.9 ? NO : (hondo > 0.15 ? 2.5 + hondo * 5 : 0) + (p.x !== x || p.z !== z ? 1.6 : 0);
  }
  /** Chozas, cestos y demás: se repasa solo cuando cambia algo. */
  private repasarLugares(): void {
    const l = this.lugares(), f = l.length + ':' + l.reduce((s, q) => s + q.x * 3.1 + q.z, 0).toFixed(1);
    if (f === this.firma) return;
    this.firma = f;
    this.tapados.clear();
    for (const q of l) {
      const r = (ESTORBO[q.tipo] ?? 0.9) + 0.25;
      if (r < 1.1) continue;
      for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) {
        const k = this.clave(q.x + a * L, q.z + b * L);
        if (Math.hypot(this.cx(k) - q.x, this.cz(k) - q.z) < r) this.tapados.add(k);
      }
    }
  }
  /** Lo que cuesta pasar de un cuadro a su vecino. */
  private paso(a: number, b: number, d: number): number {
    const [ta, i] = this.trozo(a), [tb, j] = this.trozo(b);
    if (Number.isNaN(ta.alto[i])) this.mirar(ta, i, a);
    if (Number.isNaN(tb.alto[j])) this.mirar(tb, j, b);
    if (tb.pega[j] >= NO) return Infinity;
    const p = Math.abs(tb.alto[j] - ta.alto[i]) / d;
    if (p > 0.85) return Infinity;
    const corta = this.corte.get(b);
    return d * (1 + p * p * 5 + tb.pega[j]) * (1 - 0.38 * Math.min(1, tb.uso[j])) + (this.tapados.has(b) ? 30 : 0) + (corta !== undefined && corta > this.turno ? 40 : 0);
  }
  private *vecinos(k: number): Generator<[number, number]> {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) yield [k + a * 16384 + b, a && b ? L * 1.4142 : L];
  }

  /** Por dónde ir. `null`: no hay paso. `undefined`: queda demasiado lejos para mirarlo palmo a palmo. */
  ruta(ax: number, az: number, bx: number, bz: number): Ruta | null | undefined {
    const recta = Math.hypot(bx - ax, bz - az);
    if (recta > 230) return undefined;
    this.repasarLugares();
    const a = this.clave(ax, az), b = this.clave(bx, bz);
    if (a === b) return [[bx, bz]];
    const coste = new Map<number, number>([[a, 0]]), de = new Map<number, number>(), cerrado = new Set<number>();
    const falta = (k: number) => Math.hypot(this.cx(k) - bx, this.cz(k) - bz) * 0.8;
    const m = new Monton();
    m.mete(falta(a), a);
    const tope = 700 + recta * 45;
    let mejor = a, d0 = Math.hypot(this.cx(a) - bx, this.cz(a) - bz);
    for (let n = 0; m.n && n < tope; n++) {
      const k = m.saca();
      if (k === b) { mejor = b; d0 = 0; break; }
      if (cerrado.has(k)) continue;
      cerrado.add(k);
      const d = Math.hypot(this.cx(k) - bx, this.cz(k) - bz);
      if (d < d0) { d0 = d; mejor = k; }
      for (const [v, l] of this.vecinos(k)) {
        if (cerrado.has(v)) continue;
        const g = coste.get(k)! + this.paso(k, v, l);
        if (!(g < (coste.get(v) ?? Infinity))) continue;
        coste.set(v, g);
        de.set(v, k);
        m.mete(g + falta(v), v);
      }
    }
    // A una orilla o a un tronco se llega aunque el último cuadro no se pise.
    if (d0 > L * 2.2) return null;
    const r: Ruta = [[bx, bz]];
    for (let k: number | undefined = mejor === b ? de.get(b) : mejor; k !== undefined && k !== a; k = de.get(k)) r.push([this.cx(k), this.cz(k)]);
    r.push([ax, az]);
    r.reverse();
    return this.alisar(r);
  }
  /** Quita las esquinas de la cuadrícula: se va recto mientras no cueste más que el rodeo. */
  private alisar(r: Ruta): Ruta {
    const s: Ruta = [];
    let i = 0;
    while (i < r.length - 1) {
      let j = Math.min(r.length - 1, i + 9);
      while (j > i + 1 && !this.despejado(r, i, j)) j--;
      s.push(r[j]);
      i = j;
    }
    return s;
  }
  private despejado(r: Ruta, i: number, j: number): boolean {
    const [ax, az] = r[i], [bx, bz] = r[j], d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / (L * 0.6));
    let peor = 0;
    for (let q = i + 1; q < j; q++) peor = Math.max(peor, this.pena(r[q][0], r[q][1]));
    let antes = this.clave(ax, az);
    for (let k = 1; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n, c = this.clave(x, z);
      if (c !== antes && !Number.isFinite(this.paso(antes, c, L))) return false;
      if (k < n && this.pena(x, z) > peor + 0.1) return false;
      antes = c;
    }
    return true;
  }
  private pena(x: number, z: number): number {
    const k = this.clave(x, z), [t, i] = this.trozo(k);
    if (Number.isNaN(t.alto[i])) this.mirar(t, i, k);
    return t.pega[i] + (this.tapados.has(k) ? 30 : 0) - 0.3 * Math.min(1, t.uso[i]);
  }

  /** Alguien no ha podido seguir por aquí: durante un rato se da un rodeo. */
  cortar(x: number, z: number): void { this.corte.set(this.clave(x, z), this.turno + 900); }

  // ── Lo que queda cerca de casa ──
  centrar(c: Punto): void {
    if (Math.hypot(c.x - this.casa.x, c.z - this.casa.z) < 3) return;
    this.casa = { ...c };
    this.campo = null;
  }
  private crece: { m: Monton; coste: Map<number, number>; visto: Set<number> } | null = null;
  /** Un poco cada vez: conoce los alrededores y repasa lo ya mirado, por si ha caído un árbol. */
  trabajar(cuadros: number): void {
    this.turno++;
    if (!this.campo && !this.crece) {
      this.repasarLugares();
      const k = this.clave(this.casa.x, this.casa.z), m = new Monton();
      m.mete(0, k);
      this.crece = { m, coste: new Map([[k, 0]]), visto: new Set() };
    }
    const q = this.crece;
    if (q) {
      for (let n = 0; n < cuadros && q.m.n; n++) {
        const k = q.m.saca();
        if (q.visto.has(k)) continue;
        q.visto.add(k);
        if (Math.hypot(this.cx(k) - this.casa.x, this.cz(k) - this.casa.z) > CERCANIAS) continue;
        for (const [v, l] of this.vecinos(k)) {
          const g = q.coste.get(k)! + this.paso(k, v, l);
          if (g < (q.coste.get(v) ?? Infinity)) { q.coste.set(v, g); q.m.mete(g, v); }
        }
      }
      if (!q.m.n) { this.campo = q.coste; this.crece = null; }
      return;
    }
    for (let n = 0; n < cuadros / 8; n++) {
      const g = Math.random() * 6.283, r = Math.sqrt(Math.random()) * CERCANIAS, k = this.clave(this.casa.x + Math.sin(g) * r, this.casa.z + Math.cos(g) * r), [t, i] = this.trozo(k);
      this.mirar(t, i, k);
    }
    if (this.turno % 9000 === 0) this.campo = null;
  }
  get listo(): boolean { return !!this.campo; }
  /** Lo que cuesta ir de casa a un punto, en metros de suelo llano. `undefined`: no se sabe. */
  desdeCasa(x: number, z: number): number | undefined {
    if (!this.campo || Math.hypot(x - this.casa.x, z - this.casa.z) > CERCANIAS - L * 2) return undefined;
    const k = this.clave(x, z);
    let d = this.campo.get(k) ?? Infinity;
    if (d === Infinity) for (const [v] of this.vecinos(k)) d = Math.min(d, (this.campo.get(v) ?? Infinity) + L);
    return d;
  }

  // ── Senderos ──
  /** Cada pisada cuenta un poco. */
  pisar(x: number, z: number, n: number): void {
    const [t, i] = this.trozo(this.clave(x, z));
    t.uso[i] = Math.min(1.25, t.uso[i] + n);
  }
  uso(x: number, z: number): number {
    const [t, i] = this.trozo(this.clave(x, z));
    return t.uso[i];
  }
  /** La hierba vuelve a lo que no se pisa. */
  borrar(dias: number): void {
    const k = Math.pow(0.93, dias);
    for (const t of this.trozos.values()) for (let i = 0; i < t.uso.length; i++) if (t.uso[i]) t.uso[i] = t.uso[i] < 0.02 ? 0 : t.uso[i] * k;
    this.version++;
  }
  /** Los senderos marcados, en letras: «cuadro,cuadro,fuerza». */
  guardar(): string {
    const s: string[] = [];
    for (const [q, t] of this.trozos) for (let i = 0; i < t.uso.length; i++) if (t.uso[i] >= 0.12) s.push(`${(Math.floor(q / 512) * T + Math.floor(i / T)).toString(36)},${((q % 512) * T + (i % T)).toString(36)},${Math.min(35, Math.round(t.uso[i] * 28)).toString(36)}`);
    return s.slice(0, 4000).join(';');
  }
  private leer(s: string): void {
    for (const p of s.split(';').slice(0, 4000)) {
      const [a, b, u] = p.split(',').map((v) => parseInt(v, 36));
      if (!(a >= 0 && a < 16384 && b >= 0 && b < 16384 && u > 0)) continue;
      const [t, i] = this.trozo(a * 16384 + b);
      t.uso[i] = Math.min(1.25, u / 28);
    }
  }
}

/** Montículo: siempre sale lo más barato. */
class Monton {
  private nota: number[] = [];
  private que: number[] = [];
  get n(): number { return this.nota.length; }
  mete(nota: number, que: number): void {
    const { nota: a, que: b } = this;
    let i = a.length;
    a.push(nota); b.push(que);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p] <= nota) break;
      a[i] = a[p]; b[i] = b[p];
      i = p;
    }
    a[i] = nota; b[i] = que;
  }
  saca(): number {
    const { nota: a, que: b } = this, r = b[0], x = a.pop()!, y = b.pop()!;
    const n = a.length;
    if (n) {
      let i = 0;
      for (;;) {
        let h = i * 2 + 1;
        if (h >= n) break;
        if (h + 1 < n && a[h + 1] < a[h]) h++;
        if (a[h] >= x) break;
        a[i] = a[h]; b[i] = b[h];
        i = h;
      }
      a[i] = x; b[i] = y;
    }
    return r;
  }
}
