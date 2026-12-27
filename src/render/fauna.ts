import {
  BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DynamicDrawUsage, Euler, Group, IcosahedronGeometry, InstancedBufferAttribute,
  InstancedMesh, Matrix4, MeshDepthMaterial, MeshLambertMaterial, Quaternion, RGBADepthPacking, TorusGeometry, Vector3, type Material,
} from 'three';
import type { AnimalDef } from '../sim/datos/tipos';
import type { Animal } from '../sim/fauna';
import { limitar, mezclar, normalizarAngulo } from '../sim/nucleo/mates';
import { Taller } from './modelos';

const TOPE = 40;
/** Qué hace cada trozo del modelo: el sombreador lo gira alrededor de su articulación. */
const PIEZA = { cuerpo: 0, pataA: 1, pataB: 2, cabeza: 3, cola: 4 } as const;
type Pieza = keyof typeof PIEZA;

const M = (x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1], rx = 0, ry = 0, rz = 0) =>
  new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(...s));

/** Cuadrúpedo de dibujos animados a partir de sus medidas. Mira hacia +Z. */
export function crearAnimal(def: AnimalDef): BufferGeometry {
  const f = def.forma;
  const trozos: { t: Taller; p: Pieza; piv: Vector3 }[] = [];
  const trozo = (p: Pieza, x: number, y: number, z: number) => { const t = new Taller(); trozos.push({ t, p, piv: new Vector3(x, y, z) }); return t; };
  const lomo = new Color(f.lomo), vientre = new Color(f.vientre), cuerno = new Color(f.colorCuerno), negro = new Color('#1d1613'), blanco = new Color('#fffaf0');
  const de = (c: Color, k = 1) => { const q = c.clone().multiplyScalar(k); return () => q; };
  const bola = (n = 1) => new IcosahedronGeometry(1, n);
  const A = f.alto, L = f.largo, W = f.ancho;
  const yc = A * 0.74, ry = A * 0.27;

  const unir = () => coser(trozos.map(({ t, p, piv }) => ({ g: t.terminar(), p, piv })));
  if (f.ave) {
    // Dos patas largas, cuerpo de bola y un cuello que no se acaba.
    const h = A * 0.98, piel = de(cuerno);
    const cu = trozo('cuerpo', 0, 0, 0);
    cu.pieza(bola(2), M(0, h + A * 0.14, 0, [W * 0.62, A * 0.27, L * 0.5], 0.12), de(lomo));
    for (const s of [1, -1]) cu.pieza(bola(), M(s * W * 0.46, h + A * 0.17, -L * 0.1, [W * 0.24, A * 0.18, L * 0.36], 0.2), (y) => (y > h + A * 0.12 ? lomo : blanco));
    for (const [s, p] of [[1, 'pataA'], [-1, 'pataB']] as const) {
      const t = trozo(p, s * W * 0.3, h, 0);
      t.pieza(bola(), M(s * W * 0.3, h * 0.88, 0, [A * 0.1, A * 0.2, A * 0.11]), piel);
      t.pieza(new CylinderGeometry(A * 0.03, A * 0.026, h * 0.86, 6), M(s * W * 0.3, h * 0.43, 0), piel);
      t.pieza(bola(), M(s * W * 0.3, A * 0.025, A * 0.07, [A * 0.05, A * 0.03, A * 0.12]), de(cuerno, 0.7));
    }
    const ny = h + A * 0.28, nz = L * 0.4, hy = ny + f.cuello * A, hz = nz + A * 0.16, r = 0.2 * A ** 0.8 * f.cabeza;
    const c = trozo('cabeza', 0, ny, nz);
    c.pieza(new CylinderGeometry(A * 0.04, A * 0.075, hy - ny + A * 0.06, 7), M(0, (ny + hy) / 2, (nz + hz) / 2, [1, 1, 1], Math.atan2(hz - nz, hy - ny)), piel);
    c.pieza(bola(), M(0, hy, hz, [r * 0.85, r * 0.75, r]), piel);
    c.pieza(new ConeGeometry(r * 0.5, r * 1.5, 5), M(0, hy - r * 0.1, hz + r * 1.35, [1.1, 1, 0.5], Math.PI / 2), de(cuerno, 0.75));
    for (const s of [1, -1]) {
      c.pieza(bola(), M(s * r * 0.66, hy + r * 0.22, hz + r * 0.35, [r * 0.24, r * 0.3, r * 0.24]), de(blanco));
      c.pieza(bola(), M(s * r * 0.78, hy + r * 0.22, hz + r * 0.46, [r * 0.15, r * 0.2, r * 0.15]), de(negro));
    }
    trozo('cola', 0, h + A * 0.2, -L * 0.45).pieza(bola(), M(0, h + A * 0.24, -L * 0.52, [W * 0.3, A * 0.14, A * 0.14], -0.5), de(blanco));
    return unir();
  }
  const cuerpo = trozo('cuerpo', 0, 0, 0);
  const dos = (y: number) => (y > yc - ry * 0.35 ? lomo : vientre);
  cuerpo.pieza(bola(2), M(0, yc, 0, [W * 0.56, ry, L * 0.56]), dos);
  cuerpo.pieza(bola(), M(0, yc + ry * 0.12, L * 0.26, [W * 0.54, ry * 1.02, L * 0.27]), dos);
  if (f.giba) cuerpo.pieza(bola(), M(0, yc + ry * 0.6 + f.giba * A * 0.4, L * 0.2, [W * 0.36, ry * 0.6, L * 0.32]), de(lomo, 0.88));

  const g = Math.max(0.022, A * 0.062 * (W / A > 0.42 ? 1.35 : 1));
  for (const [x, z, p] of [[1, 1, 'pataA'], [-1, 1, 'pataB'], [1, -1, 'pataB'], [-1, -1, 'pataA']] as const) {
    const px = x * W * 0.3, pz = z * L * 0.36, h = A * 0.62;
    const t = trozo(p, px, h, pz);
    t.pieza(bola(), M(px, h, pz, [g * 1.9, A * 0.16, g * 2.2]), de(lomo, 0.96));
    t.pieza(new CylinderGeometry(g * 1.15, g * 0.85, h, 6), M(px, h / 2, pz), (y) => (y < h * 0.45 ? vientre : lomo));
    t.pieza(new CylinderGeometry(g * 0.95, g * 1.2, A * 0.09, 6), M(px, A * 0.045, pz + g * 0.2), de(negro, 1.6));
  }

  // Cabezón, que para eso son dibujos.
  const r = 0.2 * A ** 0.8 * f.cabeza;
  const ny = yc + ry * 0.35, nz = L * 0.44;
  const c = trozo('cabeza', 0, ny, nz);
  const hy = ny + f.cuello * A + r * 0.35, hz = nz + r * 0.7 + f.cuello * A * 0.35;
  const cuello = Math.hypot(hy - ny, hz - nz);
  c.pieza(new CylinderGeometry(r * 0.62, Math.max(r * 0.75, W * 0.34), cuello * 1.25, 8), M(0, (ny + hy) / 2, (nz + hz) / 2, [1, 1, 1], Math.atan2(hz - nz, hy - ny)), de(lomo));
  c.pieza(bola(2), M(0, hy, hz, [r * 0.86, r * 0.92, r]), de(lomo));
  const hoc = f.hocico ?? 1;
  c.pieza(bola(), M(0, hy - r * 0.28, hz + r * 0.78 * hoc, [r * 0.5, r * 0.44, r * 0.62 * hoc]), de(vientre));
  c.pieza(bola(), M(0, hy - r * 0.18, hz + r * (0.78 * hoc + 0.55 * hoc), [r * (f.cuernos === 'colmillos' ? 0.32 : 0.18), r * 0.17, r * 0.14]), de(f.cuernos === 'colmillos' ? new Color('#a0705e') : negro));
  for (const s of [1, -1]) {
    c.pieza(bola(), M(s * r * 0.62, hy + r * 0.18, hz + r * 0.55, [r * 0.22, r * 0.27, r * 0.2]), de(blanco));
    c.pieza(bola(), M(s * r * 0.7, hy + r * 0.16, hz + r * 0.66, [r * 0.14, r * 0.19, r * 0.13]), de(negro));
    if (def.caracter !== 'huye') c.pieza(new CylinderGeometry(r * 0.05, r * 0.05, r * 0.5, 4), M(s * r * 0.6, hy + r * 0.48, hz + r * 0.62, [1, 1, 1], 0, 0, Math.PI / 2 + s * 0.5), de(lomo, 0.4));
    const eo = r * 0.62 * f.orejas;
    const alta = f.orejas > 2;
    c.pieza(new ConeGeometry(r * 0.24, eo, 5), M(s * r * (alta ? 0.36 : 0.86), hy + r * 0.55 + (alta ? eo * 0.42 : r * 0.1), hz - r * 0.2, [1, 1, 0.45], alta ? -0.3 : 0, 0, s * (alta ? -0.12 : -0.95)), de(lomo, 0.85));
    const hx = s * r * 0.34, hh = hy + r * 0.72;
    if (f.cuernos === 'lira') {
      c.pieza(new CylinderGeometry(r * 0.09, r * 0.14, r * 1.3, 5), M(hx * 1.25, hh + r * 0.5, hz - r * 0.3, [1, 1, 1], -0.35, 0, -s * 0.2), de(cuerno));
      c.pieza(new ConeGeometry(r * 0.09, r * 0.8, 5), M(hx * 1.5, hh + r * 1.42, hz - r * 0.48, [1, 1, 1], 0.12, 0, s * 0.1), de(cuerno, 0.8));
    } else if (f.cuernos === 'sable') {
      for (let i = 0; i < 5; i++) c.pieza(new CylinderGeometry(r * (0.15 - i * 0.026), r * (0.18 - i * 0.026), r * 0.56, 5), M(hx * (1 + i * 0.12), hh + r * [0.2, 0.62, 0.98, 1.22, 1.32][i], hz - r * [0.12, 0.3, 0.6, 0.98, 1.42][i], [1, 1, 1], [-0.25, -0.55, -0.88, -1.2, -1.5][i]), de(cuerno, 1 - (i % 2) * 0.18));
    } else if (f.cuernos === 'caracol') {
      c.pieza(new TorusGeometry(r * 0.5, r * 0.19, 6, 11, 4.6), M(s * r * 0.95, hy + r * 0.32, hz - r * 0.28, [1, 1, 1], 0, Math.PI / 2 + s * 0.35, 2.3), de(cuerno));
    } else if (f.cuernos === 'toro') {
      c.pieza(new CylinderGeometry(r * 0.12, r * 0.17, r * 0.95, 6), M(s * r * 0.95, hh - r * 0.05, hz, [1, 1, 1], 0, 0, -s * 1.2), de(cuerno));
      c.pieza(new ConeGeometry(r * 0.12, r * 0.95, 6), M(s * r * 1.5, hh + r * 0.42, hz + r * 0.22, [1, 1, 1], 0.45, 0, -s * 0.12), de(cuerno, 0.45));
    } else if (f.cuernos === 'recto') {
      c.pieza(new ConeGeometry(r * 0.12, r * 3.4, 6), M(hx * 1.15, hh + r * 1.45, hz - r * 0.75, [1, 1, 1], -0.42, 0, -s * 0.07), de(cuerno));
    } else if (f.cuernos === 'astas') {
      const vara = (x: number, y: number, z: number, l: number, g: number, rx: number, rz: number) => c.pieza(new CylinderGeometry(r * g * 0.45, r * g, r * l, 5), M(hx + s * r * x, hh + r * y, hz + r * z, [1, 1, 1], rx, 0, -s * rz), de(cuerno));
      vara(0.3, 0.55, -0.15, 1.4, 0.13, -0.3, 0.55);
      vara(0.8, 1.6, -0.35, 1.3, 0.1, -0.05, 0.25);
      vara(0.25, 0.55, 0.35, 0.8, 0.09, 0.95, 0.2);
      vara(0.65, 1.25, 0.12, 0.8, 0.08, 0.8, 0.1);
      vara(1.15, 2.05, -0.3, 0.7, 0.08, 0.1, 0.95);
    } else if (f.cuernos === 'palas') {
      c.pieza(new CylinderGeometry(r * 0.09, r * 0.13, r * 1.2, 5), M(hx + s * r * 0.3, hh + r * 0.5, hz - r * 0.2, [1, 1, 1], -0.35, 0, -s * 0.6), de(cuerno));
      c.pieza(bola(), M(hx + s * r * 0.8, hh + r * 1.45, hz - r * 0.5, [r * 0.12, r * 0.75, r * 0.45], -0.3, 0, -s * 0.35), de(cuerno, 1.1));
      c.pieza(new ConeGeometry(r * 0.08, r * 0.7, 5), M(hx + s * r * 0.15, hh + r * 0.4, hz + r * 0.35, [1, 1, 1], 1, 0, 0), de(cuerno));
    } else if (f.cuernos === 'colmillos') {
      c.pieza(new ConeGeometry(r * 0.13, r * 0.6, 5), M(s * r * 0.5, hy - r * 0.1, hz + r * 1.05 * hoc, [1, 1, 1], 0.2, 0, -s * 0.45), de(cuerno));
    }
  }
  if (f.barba) c.pieza(new ConeGeometry(r * 0.2, r * 0.75, 5), M(0, hy - r * 0.95, hz + r * 0.62, [1, 1, 0.7], Math.PI), de(lomo, 0.6));

  const cz = -L * 0.52, cy = yc + ry * 0.35;
  const q = trozo('cola', 0, cy, cz);
  if (f.cola === 'pincel') {
    q.pieza(bola(), M(0, cy - A * 0.14, cz - A * 0.16, [A * 0.09, A * 0.09, A * 0.26], -0.75), de(lomo));
    q.pieza(bola(), M(0, cy - A * 0.3, cz - A * 0.33, [A * 0.065, A * 0.065, A * 0.11], -0.75), de(vientre));
  } else if (f.cola === 'larga') {
    q.pieza(new CylinderGeometry(A * 0.018, A * 0.026, A * 0.5, 5), M(0, cy - A * 0.24, cz - A * 0.03, [1, 1, 1], 0.12), de(lomo));
    q.pieza(bola(), M(0, cy - A * 0.52, cz - A * 0.06, [A * 0.045, A * 0.09, A * 0.045]), de(negro));
  } else q.pieza(bola(), M(0, cy, cz - A * 0.03, [A * 0.05, f.cola === 'borla' ? A * 0.07 : A * 0.1, A * 0.05]), de(f.cola === 'borla' ? blanco : lomo));

  return unir();
}

/** Junta los trozos en una sola malla y anota de cada uno por dónde gira. */
function coser(gs: { g: BufferGeometry; p: Pieza; piv: Vector3 }[]): BufferGeometry {
  const n = gs.reduce((s, x) => s + x.g.getAttribute('position').count, 0);
  const salida = new BufferGeometry();
  for (const k of ['position', 'normal', 'color']) {
    const a = new Float32Array(n * 3);
    let o = 0;
    for (const x of gs) { a.set(x.g.getAttribute(k).array, o); o += x.g.getAttribute(k).array.length; }
    salida.setAttribute(k, new BufferAttribute(a, 3));
  }
  const art = new Float32Array(n * 4);
  let o = 0;
  for (const x of gs) for (let i = x.g.getAttribute('position').count; i > 0; i--, o += 4) art.set([x.piv.x, x.piv.y, x.piv.z, PIEZA[x.p]], o);
  salida.setAttribute('aArt', new BufferAttribute(art, 4));
  for (const x of gs) x.g.dispose();
  return salida;
}

const DECLARA = `attribute vec4 aArt; attribute vec4 aAnim;
float girar() {
  if ( aArt.w < 0.5 ) return 0.0;
  if ( aArt.w < 2.5 ) return sin( aAnim.x + ( aArt.w < 1.5 ? 0.0 : 3.14159 ) ) * aAnim.y;
  if ( aArt.w < 3.5 ) return aAnim.z;
  return sin( aAnim.x * 0.5 ) * 0.2 - aAnim.y * 0.5;
}
#include <common>`;
/** Mueve patas, cabeza y cola en la tarjeta gráfica: un solo dibujado por especie. */
function animar(m: Material): void {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', DECLARA)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat gA = girar(); mat2 gM = mat2( cos( gA ), sin( gA ), -sin( gA ), cos( gA ) ); objectNormal.yz = gM * objectNormal.yz;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float a = girar(); mat2 m2 = mat2( cos( a ), sin( a ), -sin( a ), cos( a ) ); transformed.yz = m2 * ( transformed.yz - aArt.yz ) + aArt.yz; }
        transformed.y += abs( sin( aAnim.x ) ) * aAnim.y * 0.07 * step( 0.02, aAnim.y );
        transformed *= 1.0 + vec3( 0.16, -0.14, 0.1 ) * aAnim.w;`);
  };
  m.customProgramCacheKey = () => 'fauna';
}

export class FaunaRender {
  readonly grupo = new Group();
  private mallas = new Map<string, { m: InstancedMesh; anim: InstancedBufferAttribute }>();
  private cabezas = new Map<number, number>();

  constructor(defs: AnimalDef[]) {
    for (const d of defs) {
      const g = crearAnimal(d);
      const anim = new InstancedBufferAttribute(new Float32Array(TOPE * 4), 4);
      anim.setUsage(DynamicDrawUsage);
      g.setAttribute('aAnim', anim);
      const mat = new MeshLambertMaterial({ vertexColors: true });
      animar(mat);
      const m = new InstancedMesh(g, mat, TOPE);
      const hondo = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
      animar(hondo);
      m.customDepthMaterial = hondo;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      m.visible = false;
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      this.mallas.set(d.id, { m, anim });
      this.grupo.add(m);
    }
  }

  actualizar(vivos: Animal[], t: number, reloj: number, dt: number): void {
    for (const { m } of this.mallas.values()) m.count = 0;
    const mat = new Matrix4(), q = new Quaternion(), eu = new Euler(0, 0, 0, 'YXZ'), p = new Vector3(), s = new Vector3();
    for (const a of vivos) {
      const x = this.mallas.get(a.def.id)!;
      if (x.m.count >= TOPE) continue;
      const i = x.m.count++;
      const f = a.def.forma;
      const muerto = a.estado === 'muerto';
      const cae = muerto ? Math.min(1, a.t * 3.2) : 0;
      const giro = a.ar + normalizarAngulo(a.rumbo - a.ar) * t;
      const ralla = a.estado === 'avisa' ? Math.sin(reloj * 26) * 0.035 : 0;
      eu.set(0, giro + ralla, cae * 1.5);
      p.set(mezclar(a.ax, a.x, t), mezclar(a.ay, a.y, t) + cae * f.ancho * 0.45 * a.escala, mezclar(a.az, a.z, t));
      if (a.estado === 'huye' || a.estado === 'embiste') p.y += Math.abs(Math.sin(a.fase * 0.5)) * 0.12 * f.alto * limitar(a.vel / 6, 0, 1);
      x.m.setMatrixAt(i, mat.compose(p, q.setFromEuler(eu), s.setScalar(a.escala)));
      // Pastando, la cabeza baja; en alerta, bien alta; al encararse, agachada y apuntando.
      const meta = muerto ? 0.3 : a.estado === 'pasta' && a.vel < 0.25 ? (a.def.caracter === 'caza' ? 0.2 : 0.95 + Math.sin(reloj * 5 + a.id) * 0.06)
        : a.estado === 'avisa' || a.estado === 'embiste' ? 0.6 : a.estado === 'alerta' ? -0.12 : 0.05;
      const c = (this.cabezas.get(a.id) ?? meta) + (meta - (this.cabezas.get(a.id) ?? meta)) * Math.min(1, dt * 7);
      this.cabezas.set(a.id, c);
      const amp = muerto ? 0 : limitar(0.2 + a.vel * 0.1, 0, 0.85) * limitar(a.vel * 2, 0, 1);
      x.anim.setXYZW(i, muerto ? 0 : a.fase + (a.vel * dt * t) / f.alto, amp, c, a.golpe);
    }
    if (this.cabezas.size > 300) this.cabezas.clear();
    for (const { m, anim } of this.mallas.values()) {
      m.visible = m.count > 0;
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      anim.needsUpdate = true;
    }
  }

  liberar(): void {
    for (const { m } of this.mallas.values()) {
      m.geometry.dispose();
      (m.material as Material).dispose();
      m.customDepthMaterial?.dispose();
      m.dispose();
    }
  }
}
