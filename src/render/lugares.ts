import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CircleGeometry, Color, DoubleSide, Float32BufferAttribute, ShaderMaterial, UniformsLib, UniformsUtils, ConeGeometry, CylinderGeometry, Euler, Group, IcosahedronGeometry, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, PointLight, Quaternion, Vector3,
} from 'three';
import type { TipoLugar } from '../sim/datos/tipos';
import type { Lugar, Lugares } from '../sim/lugares';
import { crearAzar } from '../sim/nucleo/azar';
import { U } from './comunes';
import type { Vitrina } from './objetos';
import type { Proyectil } from '../sim/vida';
import { Taller } from './modelos';

const M = (x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1], rx = 0, ry = 0, rz = 0) =>
  new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YXZ')), new Vector3(...s));
const de = (h: string, k = 1) => { const c = new Color(h).multiplyScalar(k); return () => c; };

type Alto = (x: number, z: number) => number;
/** Un palo de un punto a otro. */
function palo(t: Taller, a: Vector3, b: Vector3, r: number, c: () => Color): void {
  const d = b.clone().sub(a), l = d.length();
  t.pieza(new CylinderGeometry(r * 0.8, r, l, 6), new Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), new Vector3(1, 1, 1)), c);
}
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** La zanja sigue el terreno: dos lomos de tierra y el fondo oscuro. Va por tramos, del agua hacia casa, para poder verla crecer. */
function zanja(cauce: [number, number, number][], x0: number, y0: number, z0: number, alto: Alto): { tierra: BufferGeometry; agua: BufferGeometry; tramos: number } {
  const p: { x: number; z: number; s: number }[] = [];
  let s = 0;
  cauce.forEach((b, i) => {
    if (!i) { p.push({ x: b[0], z: b[1], s }); return; }
    const a = cauce[i - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / 0.9));
    for (let k = 1; k <= n; k++) p.push({ x: a[0] + ((b[0] - a[0]) * k) / n, z: a[1] + ((b[1] - a[1]) * k) / n, s: (s += d / n) });
  });
  // Se redondean las esquinas: el agua no gira en seco.
  for (let v = 0; v < 3; v++) for (let i = 1; i < p.length - 1; i++) { p[i].x = (p[i - 1].x + p[i].x * 2 + p[i + 1].x) / 4; p[i].z = (p[i - 1].z + p[i].z * 2 + p[i + 1].z) / 4; }
  const r = crearAzar(5), PERFIL = [[-1.35, -0.06], [-0.92, 0.27], [-0.5, 0.05], [0.5, 0.05], [0.92, 0.27], [1.35, -0.06]] as const;
  const col = ['#8b6a46', '#a07c52', '#4a3524', '#4a3524', '#a07c52', '#8b6a46'].map((c) => new Color(c));
  const pos: number[] = [], cor: number[] = [], ind: number[] = [], ap: number[] = [], ad: number[] = [], ai: number[] = [];
  p.forEach((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], d = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / d, nz = (b.x - a.x) / d;
    const eje = alto(q.x, q.z), fin = Math.min(1, 0.12 + (p.length - 1 - i) * 0.4);
    PERFIL.forEach(([l, h], k) => {
      const m = l * fin * (0.9 + r() * 0.2), x = q.x + nx * m, z = q.z + nz * m, suelo = alto(x, z), borde = k === 0 || k === 5;
      pos.push(x - x0, (borde ? suelo : Math.max(suelo, eje)) + h * (borde ? 1 : 0.85 + r() * 0.3) - y0, z - z0);
      const c = col[k].clone().multiplyScalar(0.88 + r() * 0.24);
      cor.push(c.r, c.g, c.b);
      if (i && k < 5) { const f = (i - 1) * 6 + k, g = i * 6 + k; ind.push(f, f + 1, g, g, f + 1, g + 1); }
    });
    for (const s of [-0.56, 0.56]) { const l = s * fin; ap.push(q.x + nx * l - x0, Math.max(eje, alto(q.x + nx * l, q.z + nz * l)) + 0.15 - y0, q.z + nz * l - z0); ad.push(s / 0.56, q.s); }
    if (i) { const f = (i - 1) * 2, g = i * 2; ai.push(f, f + 1, g, g, f + 1, g + 1); }
  });
  const g = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(pos, 3)).setAttribute('color', new Float32BufferAttribute(cor, 3));
  g.setIndex(ind);
  g.computeVertexNormals();
  const w = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(ap, 3)).setAttribute('uv', new Float32BufferAttribute(ad, 2));
  w.setIndex(ai);
  return { tierra: g, agua: w, tramos: p.length - 1 };
}
/** Surcos y, según la época, brotes o espigas. Cada mata pisa su trozo de suelo. */
function huerto(l: Lugar, alto: Alto): BufferGeometry {
  const t = new Taller(), r = crearAzar(11), c = l.dato?.crece ?? 0, fase = l.dato?.fase ?? 'tierra', cs = Math.cos(l.giro), sn = Math.sin(l.giro);
  const y = (x: number, z: number) => alto(l.x + x * cs + z * sn, l.z - x * sn + z * cs) - l.y;
  for (let f = -4; f <= 4; f++) for (let k = -5; k < 5; k++) {
    const x = f * 0.72, z = k * 0.62 + 0.31, a = y(x, z - 0.34), b = y(x, z + 0.34);
    if (Math.hypot(x, z) > 3.7) continue;
    t.pieza(new BoxGeometry(0.42, 0.16, 0.7), M(x + (r() - 0.5) * 0.06, (a + b) / 2 + 0.03, z, [1, 1, 1], Math.atan2(a - b, 0.68)), de(r() > 0.5 ? '#6f4e33' : '#7d5a3a', 0.85 + r() * 0.3));
    if (fase === 'tierra') continue;
    const h = fase === 'maduro' ? 0.85 : 0.12 + c * 0.6, verde = fase === 'maduro' ? '#dcb552' : c > 0.7 ? '#9db04a' : '#7fae45';
    for (let q = 0; q < 4; q++) {
      const px = x + (r() - 0.5) * 0.3, pz = z + (r() - 0.5) * 0.6, py = y(px, pz) + 0.08, dx = (r() - 0.5) * 0.24, dz = (r() - 0.5) * 0.24, alt = h * (0.8 + r() * 0.35);
      t.hoja(V(px, py, pz), V(px + dx, py + alt, pz + dz), 0.05 + c * 0.03, de(verde, 0.8 + r() * 0.35));
      if (fase === 'maduro') t.pieza(new IcosahedronGeometry(1, 0), M(px + dx, py + alt, pz + dz, [0.045, 0.13, 0.045], dx * 2, 0, dz * 2), de('#efd07a', 0.85 + r() * 0.25));
    }
  }
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, x = Math.sin(a) * 3.75, z = Math.cos(a) * 3.55; if (i !== 0) palo(t, V(x, y(x, z), z), V(x * 1.02, y(x, z) + 0.42 + r() * 0.18, z * 1.02), 0.035, de('#6a4c33', 0.8 + r() * 0.4)); }
  return t.terminar();
}

function crearLugar(tipo: TipoLugar): BufferGeometry {
  const t = new Taller();
  const r = crearAzar(7);
  const bola = () => new IcosahedronGeometry(1, 0);
  if (tipo === 'hoguera') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283;
      t.pieza(bola(), M(Math.sin(a) * 0.52, 0.05, Math.cos(a) * 0.52, [0.13 + r() * 0.05, 0.1 + r() * 0.04, 0.12], r(), a), de('#8d8478', 0.8 + r() * 0.35));
    }
    t.pieza(new CylinderGeometry(0.44, 0.5, 0.04, 10), M(0, 0.02, 0), de('#2b2320'));
    for (let i = 0; i < 5; i++) t.pieza(new CylinderGeometry(0.035, 0.05, 0.62, 6), M(Math.sin(i * 1.257) * 0.15, 0.2, Math.cos(i * 1.257) * 0.15, [1, 1, 1], -0.7, i * 1.257), de('#5e4330', 0.7 + r() * 0.5));
  } else if (tipo === 'cama') {
    t.pieza(new BoxGeometry(1.05, 0.12, 1.95, 3, 1, 5), M(0, 0.05, 0), de('#a8a052', 0.85));
    for (let i = 0; i < 90; i++) {
      const x = (r() - 0.5) * 1.1, z = (r() - 0.5) * 2, g = r() * 6.28;
      t.hoja(new Vector3(x, 0.08, z), new Vector3(x + Math.sin(g) * 0.3, 0.12 + r() * 0.13, z + Math.cos(g) * 0.3), 0.07, de(r() > 0.5 ? '#c2b565' : '#9aa24c', 0.8 + r() * 0.35));
    }
    t.pieza(bola(), M(0, 0.16, -0.75, [0.4, 0.12, 0.2]), de('#c9bd72'));
  } else if (tipo === 'cesto') {
    // Panza de fibra trenzada en anillos, con las ramas del armazón asomando y una tapa.
    const anillo = [0.34, 0.41, 0.46, 0.47, 0.44, 0.38];
    for (let i = 0; i < 5; i++) t.pieza(new CylinderGeometry(anillo[i + 1], anillo[i], 0.135, 14), M(0, 0.07 + i * 0.13, 0), de(i % 2 ? '#a8894a' : '#c2a55c', 0.95 + r() * 0.1));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283;
      t.pieza(new CylinderGeometry(0.018, 0.024, 0.66, 5), M(Math.sin(a) * 0.45, 0.35, Math.cos(a) * 0.45), de('#6a4c33', 0.8 + r() * 0.4));
    }
    t.pieza(new CylinderGeometry(0.1, 0.41, 0.09, 14), M(0, 0.72, 0), de('#b5964f'));
    t.pieza(bola(), M(0, 0.79, 0, [0.07, 0.05, 0.07]), de('#6a4c33'));
  } else if (tipo === 'hoyo') {
    // Tierra removida alrededor, forro de hierba que asoma y una tapa de piedras.
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * 6.283;
      t.pieza(bola(), M(Math.sin(a) * 0.68, 0.02, Math.cos(a) * 0.68, [0.2 + r() * 0.06, 0.09 + r() * 0.05, 0.17], 0, a), de('#7a5a3c', 0.8 + r() * 0.35));
    }
    t.pieza(new CylinderGeometry(0.6, 0.62, 0.03, 14), M(0, 0.03, 0), de('#33251a'));
    for (let i = 0; i < 34; i++) {
      const a = r() * 6.283;
      t.hoja(new Vector3(Math.sin(a) * 0.46, 0.04, Math.cos(a) * 0.46), new Vector3(Math.sin(a + 0.2) * 0.68, 0.13 + r() * 0.07, Math.cos(a + 0.2) * 0.68), 0.06, de('#b8ab5e', 0.8 + r() * 0.35));
    }
    for (const [x, z, s, g] of [[0.2, 0.06, 0.34, 0.3], [-0.2, 0.16, 0.31, 1.4], [-0.04, -0.24, 0.32, 2.3]]) t.pieza(bola(), M(x, 0.1, z, [s, 0.075, s * 0.8], 0.05, g), de('#94897a', 0.85 + r() * 0.25));
  } else if (tipo === 'odres') {
    for (const s of [-1, 1]) { palo(t, V(s * 0.75, 0, 0.32), V(s * 0.62, 1.25, 0), 0.035, de('#6a4c33')); palo(t, V(s * 0.75, 0, -0.32), V(s * 0.62, 1.25, 0), 0.035, de('#5e4330')); }
    palo(t, V(-0.85, 1.2, 0), V(0.85, 1.2, 0), 0.035, de('#7a5a3c'));
    for (const [x, k] of [[-0.38, 1], [0.05, 1.12], [0.44, 0.9]]) {
      t.pieza(new IcosahedronGeometry(1, 1), M(x, 0.72, 0, [0.17 * k, 0.33 * k, 0.15 * k], 0, x), de(k > 1 ? '#a8743f' : '#8f5f36', 0.95 + r() * 0.15));
      t.pieza(new CylinderGeometry(0.03, 0.06, 0.16, 6), M(x, 1.08, 0), de('#5e4330'));
      t.pieza(new CylinderGeometry(0.05, 0.05, 0.03, 6), M(x, 1.02, 0), de('#e6d6b0'));
    }
  } else if (tipo === 'pozo') {
    for (let f = 0; f < 2; f++) for (let i = 0; i < 12; i++) { const a = ((i + f * 0.5) / 12) * 6.283; t.pieza(bola(), M(Math.sin(a) * 0.82, 0.1 + f * 0.17, Math.cos(a) * 0.82, [0.23 + r() * 0.05, 0.13, 0.18], 0, a), de('#a89c8a', 0.8 + r() * 0.35)); }
    t.pieza(new CylinderGeometry(0.66, 0.66, 0.03, 16), M(0, 0.06, 0), de('#14181b'));
    for (const s of [-1, 1]) palo(t, V(s * 1.02, 0, 0), V(s * 0.95, 1.45, 0), 0.05, de('#6a4c33'));
    palo(t, V(-1.1, 1.38, 0), V(1.1, 1.38, 0), 0.045, de('#7a5a3c'));
    palo(t, V(0.1, 1.38, 0), V(0.1, 0.62, 0), 0.014, de('#d8c48a'));
    t.pieza(new CylinderGeometry(0.15, 0.11, 0.2, 8), M(0.1, 0.55, 0), de('#8f5f36'));
  } else if (tipo === 'balsa') {
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, q = 2.45 + r() * 0.16; t.pieza(bola(), M(Math.sin(a) * q, 0.06, Math.cos(a) * q, [0.42 + r() * 0.12, 0.22 + r() * 0.08, 0.34], 0, a), de(r() > 0.75 ? '#a39a8c' : '#8b6a46', 0.85 + r() * 0.3)); }
    t.pieza(new CylinderGeometry(2.4, 2.5, 0.05, 22), M(0, 0.03, 0), de('#7a6249'));
  } else if (tipo === 'trampas') {
    for (const [x, z, g] of [[0, 0, 0.3], [1.25, 0.6, 1.9], [-1, 0.95, -0.8]]) {
      const cx = Math.cos(g), sx = Math.sin(g), arco = [V(-0.4, 0, 0), V(-0.36, 0.62, 0), V(-0.08, 0.92, 0), V(0.25, 0.8, 0)].map((v) => V(x + v.x * cx, v.y, z + v.x * sx));
      for (let i = 0; i < 3; i++) palo(t, arco[i], arco[i + 1], 0.024, de('#7a5a3c'));
      palo(t, arco[3], V(x + 0.25 * cx, 0.42, z + 0.25 * sx), 0.012, de('#e0cf98'));
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, b = ((i + 1) / 8) * 6.283, pt = (q: number) => V(x + (0.25 + Math.cos(q) * 0.17) * cx, 0.25 + Math.sin(q) * 0.17, z + (0.25 + Math.cos(q) * 0.17) * sx); palo(t, pt(a), pt(b), 0.013, de('#e0cf98')); }
      palo(t, V(x + 0.4 * cx, 0, z + 0.4 * sx), V(x + 0.38 * cx, 0.3, z + 0.38 * sx), 0.03, de('#5e4330'));
    }
  } else if (tipo === 'secadero') {
    for (const s of [-1, 1]) { palo(t, V(s * 1.05, 0, 0.5), V(s * 0.95, 1.6, -0.03), 0.04, de('#6a4c33')); palo(t, V(s * 1.05, 0, -0.5), V(s * 0.95, 1.6, 0.03), 0.04, de('#5e4330')); }
    for (const [y, z] of [[1.5, 0], [1.02, 0.18], [1.02, -0.18]]) {
      palo(t, V(-1.2, y, z), V(1.2, y, z), 0.028, de('#8a6a46'));
      for (let i = 0; i < 9; i++) { const l = 0.26 + r() * 0.14; t.pieza(new BoxGeometry(0.13, l, 0.03), M(-0.92 + i * 0.23, y - l / 2, z, [1, 1, 1], r() * 0.2, r() * 0.5), de(['#b0523c', '#9c4632', '#c77a55'][Math.floor(r() * 3)], 0.85 + r() * 0.3)); }
    }
  } else if (tipo === 'granero') {
    for (const x of [-0.95, 0.95]) for (const z of [-0.7, 0.7]) { t.pieza(bola(), M(x, 0.12, z, [0.26, 0.2, 0.26]), de('#a39a8c')); palo(t, V(x, 0.2, z), V(x, 0.72, z), 0.07, de('#6a4c33')); }
    for (let i = 0; i < 9; i++) palo(t, V(-1.15, 0.74, -0.8 + i * 0.2), V(1.15, 0.74, -0.8 + i * 0.2), 0.055, de('#7a5a3c', 0.8 + r() * 0.35));
    t.pieza(new BoxGeometry(1.95, 0.95, 1.4), M(0, 1.26, 0), de('#c2a55c', 0.95));
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) palo(t, V(-0.92 + i * 0.23, 0.8, s * 0.72), V(-0.92 + i * 0.23, 1.74, s * 0.72), 0.022, de('#8a6a46', 0.8 + r() * 0.4));
    t.pieza(new BoxGeometry(0.42, 0.5, 0.05), M(0, 1.2, 0.73), de('#3a2a20'));
    for (const s of [-1, 1]) for (let f = 0; f < 3; f++) t.pieza(new BoxGeometry(2.4, 0.1, 0.52), M(0, 1.72 + f * 0.25, s * (0.82 - f * 0.29), [1, 1, 1], s * 0.72), de(['#b5a55a', '#a19449', '#c4b46a'][f], 0.9 + r() * 0.15));
  } else if (tipo === 'lenera') {
    for (const [x, z, h] of [[-1.05, 0.5, 1.15], [1.05, 0.5, 1.15], [-1.05, -0.5, 0.85], [1.05, -0.5, 0.85]]) palo(t, V(x, 0, z), V(x, h, z), 0.045, de('#6a4c33'));
    for (let f = 0; f < 5; f++) for (let i = 0; i < 6 - (f % 2); i++) t.pieza(new CylinderGeometry(0.075, 0.08, 1.75 + r() * 0.2, 7), M((r() - 0.5) * 0.1, 0.09 + f * 0.135, -0.38 + i * 0.155 + (f % 2) * 0.07, [1, 1, 1], 0, 0, Math.PI / 2), de(['#8a5a3a', '#7a5236', '#9c7048'][Math.floor(r() * 3)], 0.8 + r() * 0.4));
    for (let i = 0; i < 9; i++) t.pieza(new BoxGeometry(0.3, 0.07, 1.4), M(-1.12 + i * 0.28, 1.06, 0, [1, 1, 1], -0.29), de('#b5a55a', 0.8 + r() * 0.35));
  } else if (tipo === 'cantera') {
    for (const [x, z, s, h] of [[-0.9, -0.9, 0.8, 0.75], [0.2, -1.15, 0.95, 0.95], [1.1, -0.7, 0.7, 0.6]]) t.pieza(bola(), M(x, h * 0.4, z, [s, h, s * 0.75], 0.1, x * 2), de('#a89c8a', 0.85 + r() * 0.2));
    t.pieza(new CylinderGeometry(1.15, 1.35, 0.05, 12), M(0, 0.02, 0.15), de('#8f7f69'));
    for (let i = 0; i < 24; i++) { const a = r() * 6.283, q = 0.4 + r() * 1.3, s = 0.07 + r() * 0.13; t.pieza(bola(), M(Math.sin(a) * q, s * 0.5, 0.3 + Math.cos(a) * q * 0.8, [s, s * 0.7, s * 0.9], r(), a), de(r() > 0.6 ? '#5c5650' : '#b5aa9a', 0.85 + r() * 0.3)); }
    palo(t, V(0.7, 0.02, 0.9), V(-0.1, 0.5, -0.5), 0.035, de('#6a4c33'));
  } else if (tipo === 'tumba') {
    t.pieza(bola(), M(0, 0.02, 0, [0.72, 0.2, 0.52]), de('#7a5a3c'));
    for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.283; t.pieza(bola(), M(Math.sin(a) * 0.72, 0.06, Math.cos(a) * 0.52, [0.15 + r() * 0.04, 0.1, 0.13], 0, a), de('#b5aa9a', 0.85 + r() * 0.3)); }
    for (const [x, z] of [[-0.2, 0.05], [0.18, -0.08], [0.02, 0.16]]) t.pieza(bola(), M(x, 0.2, z, [0.17, 0.09, 0.14], 0, x * 9), de('#a89c8a', 0.9 + r() * 0.2));
    for (let i = 0; i < 6; i++) { const a = i * 1.05; t.hoja(V(Math.sin(a) * 0.1, 0.24, Math.cos(a) * 0.1), V(Math.sin(a) * 0.3, 0.42, Math.cos(a) * 0.3), 0.05, de(i % 2 ? '#e2583e' : '#f6d24a')); }
  } else {
    // Ramas en círculo que se juntan arriba, con la boca hacia +Z, y manojos de hierba por fuera.
    const R = 1.65, H = 2.3;
    for (let i = 0; i < 22; i++) {
      const a = 0.62 + (i / 21) * (6.283 - 1.24);
      const inclina = Math.atan2(R * 0.82, H);
      t.pieza(new CylinderGeometry(0.025, 0.045, H * 1.08, 5), M(Math.sin(a) * R * 0.6, H * 0.49, Math.cos(a) * R * 0.6, [1, 1, 1], -inclina, a), de('#6a4c33', 0.75 + r() * 0.5));
    }
    for (let fila = 0; fila < 4; fila++) for (let i = 0; i < 26 - fila * 5; i++) {
      const n = 26 - fila * 5;
      const a = 0.68 + ((i + 0.5 * (fila % 2)) / n) * (6.283 - 1.3);
      const y0 = 0.05 + fila * 0.52, y1 = y0 + 0.75;
      const q = (y: number) => R * (1 - (0.82 * y) / H) + 0.07;
      const f = (y: number, s = 0) => new Vector3(Math.sin(a + s) * q(y), y, Math.cos(a + s) * q(y));
      const c = de(['#b5a55a', '#a19449', '#c4b46a'][Math.floor(r() * 3)], 0.8 + r() * 0.3);
      const w = 0.17;
      const v = [f(y0, -w), f(y0, w), f(y1, w * 1.2), f(y1, -w * 1.2)];
      t.tri(v[0], v[1], v[2], c); t.tri(v[0], v[2], v[3], c);
      t.tri(v[2], v[1], v[0], c); t.tri(v[3], v[2], v[0], c);
    }
    t.pieza(bola(), M(0, H * 0.98, 0, [0.26, 0.16, 0.26]), de('#a19449'));
    for (const s of [1, -1]) t.pieza(new CylinderGeometry(0.04, 0.055, 1.75, 5), M(s * 0.86, 0.82, 1.12, [1, 1, 1], -0.38, 0, s * 0.25), de('#5a3f2a'));
  }
  return t.terminar();
}

function estorba(q: Lugar, ojo: Vector3, x: number, z: number): boolean {
  const dx = x - ojo.x, dz = z - ojo.z;
  const k = Math.max(0, Math.min(1, ((q.x - ojo.x) * dx + (q.z - ojo.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(ojo.x + dx * k - q.x, ojo.z + dz * k - q.z) < 1.75;
}

/** Agua que corre por la zanja o descansa en el pozo y la balsa. `uv.y` son metros aguas abajo. */
const aguaMaterial = () => {
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, side: DoubleSide,
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), uCorre: { value: 1 }, uTurbia: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vP; #include <fog_pars_vertex>
      void main() { vUv = uv; vec4 w = modelMatrix * vec4( position, 1.0 ); vP = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`.replace('vP; #include', 'vP;\n#include'),
    fragmentShader: `uniform float uTiempo; uniform float uLuz; uniform vec3 uHorizonte; uniform float uCorre; uniform float uTurbia; varying vec2 vUv; varying vec3 vP;
      #include <fog_pars_fragment>
      void main() {
        float t = uTiempo * uCorre, c = abs( vUv.x );
        float a = sin( vUv.y * 5.0 - t * 5.5 + sin( vUv.x * 3.0 + vUv.y * 1.3 ) * 1.4 ) * 0.5 + 0.5;
        float b = sin( ( vP.x * 1.7 + vP.z * 2.3 ) * 1.6 + uTiempo * 1.7 ) * 0.5 + 0.5;
        vec3 col = mix( vec3( 0.09, 0.29, 0.36 ), vec3( 0.27, 0.53, 0.58 ), a * 0.5 * uCorre + b * 0.3 );
        col = mix( col, vec3( 0.36, 0.29, 0.18 ), uTurbia );
        col += smoothstep( 0.82, 1.0, a ) * 0.13 * uCorre * ( 1.0 - uTurbia );
        col = mix( col, uHorizonte, 0.16 ) * uLuz;
        gl_FragColor = vec4( col, 0.92 * ( 1.0 - smoothstep( 0.86, 1.0, c ) * uCorre ) );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  Object.assign(m.uniforms, { uTiempo: U.uTiempo, uLuz: U.uLuz, uHorizonte: U.uHorizonte });
  return m;
};

/** Hogueras, camas y chozas, con sus llamas, y una sola luz para el fuego más cercano. */
export class LugaresRender {
  readonly grupo = new Group();
  private formas = new Map<TipoLugar, BufferGeometry>();
  private mat = new MeshLambertMaterial({ vertexColors: true });
  private puestos = new Map<Lugar, { m: Mesh; llamas?: Mesh[]; agua?: Mesh; firma?: string }>();
  private quieta = aguaMaterial();
  private llama = new ConeGeometry(0.2, 0.7, 6).translate(0, 0.35, 0);
  private colores = ['#ff6a1f', '#ffa52e', '#ffe07a'].map((c) => new MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, fog: false }));
  // Siempre en escena: encender y apagar luces obligaría a recompilar los materiales.
  private luz = new PointLight('#ff9a4a', 0, 17, 1.5);
  private vuelan: Mesh[] = [];
  private obra: Mesh | null = null;

  constructor(private vitrina: Vitrina, private alto: Alto) {
    this.grupo.add(this.luz);
    this.quieta.uniforms.uCorre.value = 0;
  }

  /** `ojo`: dónde está la cámara de quien se maneja; una choza que se ponga en medio no se dibuja. */
  actualizar(l: Lugares, x: number, z: number, t: number, oscuro: number, ojo: Vector3 | null = null): void {
    for (const [q, p] of this.puestos) if (!l.lista.includes(q)) {
      this.quitar(p);
      this.puestos.delete(q);
    }
    let cerca: Lugar | null = null;
    let d0 = 70;
    for (const q of l.lista) {
      let p = this.puestos.get(q);
      if (!p) {
        const m = new Mesh(this.forma(q), this.mat);
        m.position.set(q.x, q.y, q.z);
        m.rotation.y = q.giro;
        m.castShadow = m.receiveShadow = true;
        p = { m };
        this.mojar(q, p);
        if (q.tipo === 'hoguera') {
          p.llamas = this.colores.map((c) => new Mesh(this.llama, c));
          m.add(...p.llamas);
        }
        this.puestos.set(q, p);
        this.grupo.add(m);
      }
      const d = Math.hypot(q.x - x, q.z - z);
      p.m.visible = d < 600 && !(ojo && q.tipo === 'choza' && ojo.y < q.y + 3.4 && estorba(q, ojo, x, z));
      if (p.agua && p.m.visible) this.correr(q, p.agua);
      if (q.tipo === 'huerto') { const f = `${q.dato?.fase}${Math.round((q.dato?.crece ?? 0) * 5)}`; if (f !== p.firma) { if (p.firma) { p.m.geometry.dispose(); p.m.geometry = huerto(q, this.alto); } p.firma = f; } }
      if (!p.llamas) continue;
      const k = l.llama(q);
      p.llamas.forEach((f, i) => {
        f.visible = k > 0;
        const v = t * (7 + i * 2.3) + i * 2 + q.x;
        const s = (1.35 - i * 0.33) * k;
        f.scale.set(s * (1 + Math.sin(v) * 0.13), s * (1.05 + Math.sin(v * 1.7) * 0.22), s * (1 + Math.cos(v * 1.3) * 0.13));
        f.rotation.set(Math.sin(v * 0.8) * 0.13, v * 0.3, Math.cos(v * 0.9) * 0.13);
        f.position.y = 0.06;
      });
      if (k > 0 && d < d0) { cerca = q; d0 = d; }
    }
    if (cerca) {
      this.luz.position.set(cerca.x + Math.sin(t * 9) * 0.05, cerca.y + 0.95, cerca.z);
      this.luz.intensity = l.llama(cerca) * (4 + 20 * oscuro) * (0.92 + Math.sin(t * 13) * 0.05 + Math.sin(t * 7.3) * 0.05);
    } else this.luz.intensity = 0;
  }

  /** Las formas iguales se comparten; la zanja y el sembrado son cada uno como su terreno. */
  private forma(q: Lugar): BufferGeometry {
    if (q.tipo === 'zanja' && q.dato?.cauce) { const z = zanja(q.dato.cauce, q.x, q.y, q.z, this.alto); z.tierra.userData = { agua: z.agua, tramos: z.tramos }; return z.tierra; }
    if (q.tipo === 'huerto') return huerto(q, this.alto);
    let g = this.formas.get(q.tipo);
    if (!g) this.formas.set(q.tipo, (g = crearLugar(q.tipo)));
    return g;
  }
  private mojar(q: Lugar, p: { m: Mesh; agua?: Mesh }): void {
    if (q.tipo === 'zanja') p.agua = new Mesh(p.m.geometry.userData.agua, aguaMaterial());
    else if (q.tipo === 'pozo' || q.tipo === 'balsa') { p.agua = new Mesh(new CircleGeometry(q.tipo === 'pozo' ? 0.6 : 2.3, 22).rotateX(-Math.PI / 2), this.quieta); p.agua.position.y = q.tipo === 'pozo' ? 0.09 : 0.14; }
    if (!p.agua) return;
    p.agua.renderOrder = 2;
    p.m.add(p.agua);
  }
  private correr(q: Lugar, a: Mesh): void {
    if (q.tipo === 'balsa') { const n = q.dato?.agua ?? 0; a.visible = n > 0.08; a.scale.setScalar(0.45 + 0.55 * Math.min(1, n * 1.3)); return; }
    if (q.tipo !== 'zanja') return;
    const c = q.dato?.limpia ?? 1, u = (a.material as ShaderMaterial).uniforms;
    a.visible = c > 0.15;
    u.uCorre.value = 0.35 + 0.65 * Math.min(1, c * 1.4);
    u.uTurbia.value = Math.max(0, 0.75 - c) * 0.9;
  }
  private quitar(p: { m: Mesh; agua?: Mesh }): void {
    this.grupo.remove(p.m);
    if (![...this.formas.values()].includes(p.m.geometry)) p.m.geometry.dispose();
    if (p.agua) { p.agua.geometry.dispose(); if (p.agua.material !== this.quieta) (p.agua.material as ShaderMaterial).dispose(); }
  }

  private deObra = '';
  /** Lo que se está montando crece del suelo según avanza el trabajo. */
  levantar(l: Lugar | null, avance: number): void {
    if (!l) { if (this.obra) this.obra.visible = false; return; }
    if (!this.obra) { this.obra = new Mesh(undefined, this.mat); this.obra.castShadow = true; this.grupo.add(this.obra); }
    const firma = `${l.tipo}${l.x.toFixed(1)},${l.z.toFixed(1)}`;
    if (firma !== this.deObra) {
      this.deObra = firma;
      if (this.obra.geometry && ![...this.formas.values()].includes(this.obra.geometry)) this.obra.geometry.dispose();
      this.obra.geometry = this.forma(l);
    }
    this.obra.visible = true;
    this.obra.position.set(l.x, l.y, l.z);
    this.obra.rotation.y = l.giro;
    // Una zanja no crece hacia arriba: se alarga desde el río.
    if (l.tipo === 'zanja') { this.obra.scale.set(1, 1, 1); this.obra.geometry.setDrawRange(0, Math.ceil(this.obra.geometry.userData.tramos * avance) * 30); return; }
    if (l.tipo === 'huerto') { this.obra.scale.set(0.35 + 0.65 * avance, 1, 0.35 + 0.65 * avance); return; }
    const k = 0.72 + 0.28 * Math.min(1, avance * 1.6);
    this.obra.scale.set(k, 0.06 + 0.94 * avance, k);
  }

  volar(ps: Proyectil[]): void {
    while (this.vuelan.length < ps.length) {
      const m = new Mesh(undefined, this.mat);
      m.castShadow = true;
      this.vuelan.push(m);
      this.grupo.add(m);
    }
    this.vuelan.forEach((m, i) => {
      const p = ps[i];
      m.visible = !!p;
      if (!p) return;
      m.geometry = this.vitrina.de(p.o);
      m.position.set(p.x, p.y, p.z);
      m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(p.vx, p.vy, p.vz).normalize());
    });
  }

  liberar(): void {
    for (const g of this.formas.values()) g.dispose();
    for (const p of this.puestos.values()) this.quitar(p);
    this.quieta.dispose();
    this.llama.dispose();
    this.mat.dispose();
    for (const c of this.colores) c.dispose();
  }
}
