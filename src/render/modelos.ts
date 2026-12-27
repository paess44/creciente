import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, IcosahedronGeometry, Matrix4, OctahedronGeometry, Vector3,
} from 'three';
import type { ElementoMundo } from '../sim/datos/tipos';
import { ABRIGO, PERFIL_AGUJA, PERFIL_PENASCO, cimaAbrigo } from '../sim/mundo/obstaculos';
import { crearAzar, hashTexto } from '../sim/nucleo/azar';

/** Junta piezas de geometría con color propio en una sola, con normales por cara. */
export class Taller {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];

  tri(a: Vector3, b: Vector3, c: Vector3, col: (y: number) => Color, normal?: Vector3): void {
    const n = normal ?? new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).normalize();
    for (const v of [a, b, c]) {
      this.p.push(v.x, v.y, v.z);
      this.n.push(n.x, n.y, n.z);
      const k = col(v.y);
      this.c.push(k.r, k.g, k.b);
    }
  }

  /** Hoja o tallo plano visible por los dos lados, iluminado como el suelo. */
  hoja(base: Vector3, punta: Vector3, ancho: number, col: (y: number) => Color): void {
    const l = new Vector3(punta.z - base.z, 0, base.x - punta.x);
    if (l.lengthSq() < 1e-6) l.set(1, 0, 0);
    l.setLength(ancho / 2);
    const a = base.clone().add(l);
    const b = base.clone().sub(l);
    const arriba = new Vector3(0, 1, 0);
    this.tri(a, b, punta, col, arriba);
    this.tri(b, a, punta, col, arriba);
  }

  pieza(g: BufferGeometry, m: Matrix4, col: (y: number) => Color): void {
    const s = g.index ? g.toNonIndexed() : g;
    const p = s.getAttribute('position');
    const v = [new Vector3(), new Vector3(), new Vector3()];
    for (let i = 0; i < p.count; i += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, i + k).applyMatrix4(m);
      if (v[0].distanceToSquared(v[1]) < 1e-9 || v[1].distanceToSquared(v[2]) < 1e-9 || v[0].distanceToSquared(v[2]) < 1e-9) continue;
      this.tri(v[0], v[1], v[2], col);
    }
  }

  terminar(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3));
    return g;
  }
}

const mat = (x: number, y: number, z: number, sx: number, sy = sx, sz = sx, ry = 0) =>
  new Matrix4().makeRotationY(ry).scale(new Vector3(sx, sy, sz)).setPosition(x, y, z);

/** Bola irregular: el mismo vértice se mueve siempre igual, para que no se abran grietas. */
function mata(detalle: number, azar: number, fuerza = 0.16): BufferGeometry {
  const g = new IcosahedronGeometry(1, detalle);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const h = Math.sin(Math.round(x * 50) * 12.9 + Math.round(y * 50) * 78.2 + Math.round(z * 50) * 37.7 + azar) * 43758.5;
    const k = 1 + (h - Math.floor(h) - 0.5) * 2 * fuerza;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return g;
}

/** De lejos basta un sólido de 8 caras. */
const lejos = () => new OctahedronGeometry(1);

function revolucion(t: Taller, perfil: [number, number][], lados: number, col: (y: number) => Color, azar: () => number, rugoso: number): void {
  const aros = perfil.slice(1).map(([r, h]) =>
    Array.from({ length: lados }, (_, i) => {
      const a = (i / lados) * Math.PI * 2;
      const rr = r * (1 + (azar() - 0.5) * rugoso);
      return new Vector3(Math.sin(a) * rr, h + (azar() - 0.5) * rugoso * 0.35, Math.cos(a) * rr);
    }));
  const cima = new Vector3(0, perfil[0][1], 0);
  for (let i = 0; i < lados; i++) {
    const j = (i + 1) % lados;
    t.tri(cima, aros[0][i], aros[0][j], col);
    for (let k = 0; k < aros.length - 1; k++) {
      t.tri(aros[k][i], aros[k + 1][i], aros[k + 1][j], col);
      t.tri(aros[k][i], aros[k + 1][j], aros[k][j], col);
    }
  }
}

function abrigo(t: Taller, col: (y: number) => Color): void {
  const { interior: ri, exterior: re, boca, techo } = ABRIGO;
  const S = 18;
  const FONDO = -4;
  const pt = (r: number, a: number, y: number) => new Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
  const dentro = (y: number) => col(y).multiplyScalar(0.62);
  const tierra = new Color('#8f7a58');
  // Irregularidad fija por gajo: los vecinos comparten vértice y no se abren grietas.
  const bulto = (i: number, k: number) => { const h = Math.sin((i % S) * 12.9 + k * 78.2) * 43758.5; return h - Math.floor(h); };
  const cima = (r: number, i: number, k: number) => pt(r, ang(i), cimaAbrigo(r) + (r > 0 ? (bulto(i, k) - 0.35) * 0.5 : 0));
  const ang = (i: number) => (i / S) * Math.PI * 2;
  const alero = (i: number) => pt(re * (1 + bulto(i, 7) * 0.05), ang(i), cimaAbrigo(re) + (bulto(i, 3) - 0.3) * 0.5);
  const panza = (i: number) => pt(re * (1.05 + bulto(i, 8) * 0.09), ang(i), 1.9 + bulto(i, 9) * 0.9);
  const pie = (i: number) => pt(re * (1.1 + bulto(i, 10) * 0.08), ang(i), FONDO);
  const cara = (A: Vector3, B: Vector3, C: Vector3, D: Vector3, c: (y: number) => Color) => { t.tri(A, B, C, c); t.tri(A, C, D, c); };

  for (let i = 0; i < S; i++) {
    const j = i + 1;
    const [a0, a1] = [ang(i), ang(j)];
    // Lomo de roca.
    t.tri(cima(0, i, 0), cima(2.6, i, 1), cima(2.6, j, 1), col);
    cara(cima(2.6, i, 1), cima(5.2, i, 2), cima(5.2, j, 2), cima(2.6, j, 1), col);
    cara(cima(5.2, i, 2), alero(i), alero(j), cima(5.2, j, 2), col);
    // Suelo de tierra pisada y techo por dentro.
    t.tri(pt(0, 0, 0.04), pt(ri + 0.1, a0, 0.04), pt(ri + 0.1, a1, 0.04), () => tierra);
    const m = (a0 + a1) / 2;
    const esBoca = Math.abs(m > Math.PI ? m - Math.PI * 2 : m) < boca;
    const rt = esBoca ? re : ri;
    t.tri(pt(0, 0, techo), pt(rt, a1, techo), pt(rt, a0, techo), dentro);
    if (esBoca) {
      cara(alero(i), pt(re, a0, techo), pt(re, a1, techo), alero(j), col);
      continue;
    }
    cara(alero(i), panza(i), panza(j), alero(j), col);
    cara(panza(i), pie(i), pie(j), panza(j), col);
    cara(pt(ri, a0, techo), pt(ri, a1, techo), pt(ri, a1, FONDO), pt(ri, a0, FONDO), dentro);
  }
  // Jambas: cierran el grosor de la roca a los lados de la boca.
  const b = Math.ceil((boca / (Math.PI * 2)) * S - 0.5);
  for (const i of [b, S - b]) {
    const a = ang(i);
    const q = [pt(ri, a, FONDO), pie(i), panza(i), alero(i), pt(ri, a, techo + 0.3)];
    for (let k = 1; k < q.length - 1; k++) {
      t.tri(q[0], q[k], q[k + 1], col);
      t.tri(q[0], q[k + 1], q[k], col);
    }
  }
}

/** Crea el modelo de un elemento en los tres niveles de detalle (0 = cerca). */
export function crearModelo(e: ElementoMundo, nivel: 0 | 1 | 2): BufferGeometry {
  const t = new Taller();
  const azar = crearAzar(hashTexto(e.id));
  const base = new Color(e.color);
  const madera = new Color(e.colorSecundario ?? '#6d5640');
  const sem = hashTexto(e.id) % 100;
  const tono = (c: Color, y0: number, y1: number, a = 0.8, b = 1.42) => (y: number) =>
    c.clone().multiplyScalar(a + (b - a) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0))));
  const bola = (d: number, a: number) => (nivel === 2 ? lejos() : mata(nivel === 0 ? d : 0, sem + a));
  const tronco = (h: number, r0: number, r1: number, x = 0) => {
    const lados = nivel === 0 ? 6 : 3;
    const g = new CylinderGeometry(r1, r0, h + 0.5, lados, 1, true);
    t.pieza(g, mat(x, h / 2 - 0.25, 0, 1), tono(madera, -0.5, h, 0.95, 1.3));
  };

  switch (e.modelo) {
    case 'copa-ancha': {
      tronco(2.5, e.tronco ?? 0.3, 0.2);
      const c = tono(base, 2, 6);
      t.pieza(bola(1, 1), mat(0, 4.1, 0, 2.7, 1.75, 2.6), c);
      if (nivel < 2) {
        t.pieza(mata(0, sem + 2), mat(1.7, 3.5, 0.7, 1.45, 1.05, 1.35, 1), c);
        t.pieza(mata(0, sem + 3), mat(-1.45, 3.6, -0.9, 1.5, 1.1, 1.4, 2), c);
      }
      if (nivel === 0) t.pieza(mata(0, sem + 4), mat(-0.3, 5.1, 0.6, 1.4, 1, 1.4, 3), c);
      break;
    }
    case 'copa-redonda': {
      tronco(1.9, e.tronco ?? 0.26, 0.17);
      const c = tono(base, 1.4, 4.8);
      t.pieza(bola(1, 1), mat(0, 3.2, 0, 1.85, 1.55, 1.85), c);
      if (nivel < 2) t.pieza(mata(0, sem + 2), mat(0.9, 2.6, -0.7, 1.15, 0.9, 1.1, 1), c);
      break;
    }
    case 'alamo': {
      tronco(3, e.tronco ?? 0.22, 0.12);
      const c = tono(base, 2, 9.5);
      t.pieza(bola(1, 1), mat(0, 5.4, 0, 1.45, 3.2, 1.45), c);
      if (nivel < 2) t.pieza(mata(0, sem + 2), mat(0.35, 7.7, 0.2, 0.95, 1.9, 0.95, 1), c);
      break;
    }
    case 'enebro': {
      tronco(1, 0.2, 0.14);
      const c = tono(base, 0.4, 4);
      t.pieza(bola(1, 1), mat(0, 2.3, 0, 1.15, 2.1, 1.15), c);
      break;
    }
    case 'cedro': {
      // Pisos planos y anchos, separados: así se reconoce un cedro viejo desde lejos.
      tronco(6.4, e.tronco ?? 0.34, 0.12);
      const c = tono(base, 1.6, 9, 0.72, 1.4);
      const pisos: [number, number, number][] = nivel === 2 ? [[2.6, 3.1, 0.9], [4.7, 2.4, 0.8], [6.7, 1.3, 0.8]]
        : [[2.3, 3.2, 0.42], [3.6, 2.9, 0.4], [4.9, 2.3, 0.4], [6, 1.65, 0.4], [7, 0.95, 0.5]];
      pisos.forEach(([y, r, g], i) => {
        const a = i * 2.3;
        t.pieza(bola(1, i), mat(Math.sin(a) * r * 0.16, y, Math.cos(a) * r * 0.16, r, g, r * 0.88, a), c);
        if (nivel === 0 && i < 4) t.pieza(mata(0, sem + i + 9), mat(-Math.sin(a) * r * 0.62, y - 0.28, -Math.cos(a) * r * 0.62, r * 0.55, g * 0.85, r * 0.5, a), c);
      });
      break;
    }
    case 'pino': {
      tronco(4.2, e.tronco ?? 0.24, 0.13);
      const c = tono(base, 3, 6.6);
      t.pieza(bola(1, 1), mat(0.15, 5.1, 0, 2, 1.05, 1.9), c);
      if (nivel < 2) {
        t.pieza(mata(0, sem + 2), mat(1.15, 4.3, 0.5, 1.15, 0.7, 1.05, 1), c);
        t.pieza(mata(0, sem + 3), mat(-1, 4.6, -0.6, 1.15, 0.75, 1.1, 2), c);
        t.pieza(mata(0, sem + 4), mat(-0.2, 5.9, 0.2, 1.1, 0.7, 1.1, 3), c);
      }
      break;
    }
    case 'palmera': {
      tronco(5.6, e.tronco ?? 0.2, 0.15);
      const n = [11, 8, 6][nivel];
      const c = tono(base, 4.2, 7, 0.75, 1.35);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + azar() * 0.3, alza = 0.35 + (i % 3) * 0.4;
        const b = new Vector3(0, 5.55, 0);
        const q = new Vector3(Math.sin(a) * 1.25, 5.75 + alza, Math.cos(a) * 1.25);
        const p = new Vector3(Math.sin(a) * 2.5, 4.7 + alza * 1.3, Math.cos(a) * 2.5);
        t.hoja(q, b, 0.62, c);
        t.hoja(q.clone().lerp(b, 0.12), p, 0.62, c);
      }
      if (nivel === 0) for (const s of [0.4, 2.5, 4.6]) t.pieza(mata(0, sem), mat(Math.sin(s) * 0.3, 5.2, Math.cos(s) * 0.3, 0.17, 0.3, 0.17), () => new Color('#a5652c'));
      break;
    }
    case 'mata': {
      const c = tono(base, 0, 1.6, 0.68, 1.4);
      t.pieza(bola(1, 1), mat(0, 0.62, 0, 1.05, 0.8, 1), c);
      if (nivel < 2) {
        t.pieza(mata(0, sem + 2), mat(0.75, 0.42, 0.35, 0.68, 0.56, 0.64, 1), c);
        t.pieza(mata(0, sem + 3), mat(-0.62, 0.45, -0.45, 0.72, 0.6, 0.66, 2), c);
      }
      break;
    }
    case 'cojin': {
      const c = tono(base, 0, 0.5, 0.65, 1.3), flor = new Color(e.colorSecundario ?? e.color);
      t.pieza(mata(0, sem, 0.24), mat(0, 0.12, 0, 0.36, 0.28, 0.34), c);
      for (let i = 0; i < 5; i++) {
        const a = i * 2.4, r = 0.1 + i * 0.045;
        const p = new Vector3(Math.sin(a) * r, 0.34 - r * 0.35, Math.cos(a) * r);
        t.hoja(p, p.clone().add(new Vector3(Math.sin(a) * 0.05, 0.1, Math.cos(a) * 0.05)), 0.09, () => flor);
      }
      break;
    }
    case 'arbusto': {
      const c = tono(base, 0.1, 2.1, 0.6, 1.4);
      if (nivel === 2) {
        t.pieza(lejos(), mat(0, 1.05, 0, 1.05, 0.95, 1.05), c);
        break;
      }
      // Varias varas que se abren desde el suelo, cada una con su mata.
      const varas = nivel === 0 ? 5 : 3;
      for (let i = 0; i < varas; i++) {
        const a = (i / varas) * Math.PI * 2 + azar() * 0.8;
        const r = 0.42 + azar() * 0.35;
        const h = 1.0 + azar() * 0.65;
        const e2 = (nivel === 0 ? 0.44 : 0.62) + azar() * 0.16;
        const fin = new Vector3(Math.sin(a) * r, h, Math.cos(a) * r);
        t.hoja(fin, new Vector3(Math.sin(a) * 0.08, -0.3, Math.cos(a) * 0.08), 0.09, () => madera);
        t.pieza(mata(0, sem + i, 0.28), mat(fin.x, h, fin.z, e2, e2 * 1.15, e2, i), c);
      }
      break;
    }
    case 'carrizo': {
      const n = [16, 7, 4][nivel];
      const c = tono(base, 0, 3, 0.5, 1.1);
      const penacho = new Color(e.colorSecundario ?? '#c9b483');
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + azar();
        const r = 0.2 + azar() * 0.95;
        const h = 2 + azar() * 1.1;
        const b = new Vector3(Math.sin(a) * r, -0.7, Math.cos(a) * r);
        const p = b.clone().add(new Vector3((azar() - 0.5) * 0.8, h + 0.7, (azar() - 0.5) * 0.8));
        t.hoja(b, p, [0.17, 0.4, 0.95][nivel], c);
        if (nivel === 0 && i % 2 === 0) {
          t.hoja(p.clone().add(new Vector3(0, -0.35, 0)), p.clone().add(new Vector3(0.12, 0.35, 0.05)), 0.16, () => penacho);
        }
      }
      break;
    }
    case 'hierba': {
      const c = tono(base, 0, 0.5, 0.62, 1.12);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + azar();
        const b = new Vector3(Math.sin(a) * 0.13, -0.05, Math.cos(a) * 0.13);
        t.hoja(b, new Vector3(Math.sin(a) * (0.25 + azar() * 0.2), 0.3 + azar() * 0.25, Math.cos(a) * (0.25 + azar() * 0.2)), 0.13, c);
      }
      break;
    }
    case 'espigas': {
      const c = tono(base, 0, 0.9, 0.6, 1.05);
      const grano = base.clone().multiplyScalar(1.12);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + azar();
        const b = new Vector3(Math.sin(a) * 0.14, -0.05, Math.cos(a) * 0.14);
        const p = new Vector3(Math.sin(a) * (0.2 + azar() * 0.14), 0.65 + azar() * 0.25, Math.cos(a) * 0.28);
        t.hoja(b, p, 0.045, c);
        t.hoja(p.clone().add(new Vector3(0, -0.08, 0)), p.clone().add(new Vector3(Math.sin(a) * 0.1, 0.17, Math.cos(a) * 0.1)), 0.085, () => grano);
      }
      break;
    }
    case 'artemisia':
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4;
        const r = 0.12 + 0.33 * Math.sqrt(i / 11);
        const b = new Vector3(Math.sin(a) * r * 0.35, -0.05, Math.cos(a) * r * 0.35);
        t.hoja(b, new Vector3(Math.sin(a) * r * 1.35, 0.62 - r * 0.6 + azar() * 0.14, Math.cos(a) * r * 1.35), 0.2, tono(base, 0, 0.55, 0.6, 1.2));
      }
      break;
    case 'rama':
      t.pieza(new CylinderGeometry(0.022, 0.045, 1.15, 5), new Matrix4().makeRotationZ(Math.PI / 2 - 0.04).setPosition(0, 0.06, 0), tono(base, 0, 0.12, 1, 1.35));
      t.pieza(new CylinderGeometry(0.014, 0.024, 0.45, 4), new Matrix4().makeRotationY(0.7).multiply(new Matrix4().makeRotationZ(1.1)).setPosition(-0.25, 0.12, -0.14), tono(base, 0, 0.12, 1, 1.35));
      t.pieza(new CylinderGeometry(0.01, 0.02, 0.32, 4), new Matrix4().makeRotationY(-0.8).multiply(new Matrix4().makeRotationZ(1.2)).setPosition(-0.1, 0.1, 0.13), tono(base, 0, 0.12, 1, 1.35));
      break;
    case 'canto':
      t.pieza(mata(0, sem, 0.2), mat(0, 0.09, 0, 0.21, 0.15, 0.17, 0.6), tono(base, -0.05, 0.22, 0.75, 1.2));
      t.pieza(mata(0, sem + 5, 0.2), mat(0.24, 0.04, 0.1, 0.09, 0.07, 0.08, 1.9), tono(base, -0.05, 0.22, 0.75, 1.2));
      break;
    case 'penasco':
      revolucion(t, nivel === 2 ? [PERFIL_PENASCO[0], PERFIL_PENASCO[2], PERFIL_PENASCO[3]] : PERFIL_PENASCO, [9, 7, 5][nivel], tono(base, -0.3, 1.1, 0.7, 1.08), azar, nivel === 2 ? 0 : 0.22);
      break;
    case 'aguja':
      revolucion(t, PERFIL_AGUJA, [9, 8, 6][nivel], tono(base, -0.3, 4.6, 0.72, 1.08), azar, nivel === 2 ? 0 : 0.22);
      break;
    case 'abrigo':
      abrigo(t, tono(base, -1, 5.6, 0.72, 1.05));
      break;
  }
  return t.terminar();
}
