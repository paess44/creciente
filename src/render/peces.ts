import { BufferAttribute, BufferGeometry, Group, IcosahedronGeometry, Line, LineBasicMaterial, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, RingGeometry, Vector3, Color } from 'three';
import type { PezDef } from '../sim/datos/tipos';
import type { Pez } from '../sim/peces';
import type { Sedal } from '../sim/vida';
import { mezclar, normalizarAngulo } from '../sim/nucleo/mates';
import { Taller } from './modelos';

/** Un pez de un metro que mira hacia +Z, con el lomo más oscuro que la panza. */
function crearPez(d: PezDef): BufferGeometry {
  const t = new Taller();
  const lomo = new Color(d.lomo), vientre = new Color(d.vientre), aleta = lomo.clone().multiplyScalar(0.7);
  const cuerpo = (y: number) => (y > 0.01 ? lomo : vientre);
  t.pieza(new IcosahedronGeometry(1, 1), new Matrix4().makeScale(0.075, 0.105, 0.36).setPosition(0, 0, 0.08), cuerpo);
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
  for (const [a, b, c] of [[v(0, 0, -0.24), v(0, 0.14, -0.46), v(0, 0, -0.4)], [v(0, 0, -0.24), v(0, 0, -0.4), v(0, -0.13, -0.46)], [v(0, 0.09, 0.16), v(0, 0.17, -0.02), v(0, 0.08, -0.08)]]) {
    t.tri(a, b, c, () => aleta); t.tri(c, b, a, () => aleta);
  }
  for (const s of [1, -1]) { t.tri(v(0.05 * s, -0.03, 0.2), v(0.16 * s, -0.06, 0.06), v(0.05 * s, -0.04, 0.1), () => aleta); t.tri(v(0.05 * s, -0.04, 0.1), v(0.16 * s, -0.06, 0.06), v(0.05 * s, -0.03, 0.2), () => aleta); }
  return t.terminar();
}

/** Los peces bajo el agua, el sedal y los anillos donde pican. */
export class PecesRender {
  readonly grupo = new Group();
  private formas = new Map<string, BufferGeometry>();
  // Se pintan después del agua: así se distinguen aunque baje turbia.
  private mat = new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.82 });
  private mallas: Mesh[] = [];
  private hilo: Line;
  private aro = new RingGeometry(0.86, 1, 20).rotateX(-Math.PI / 2);
  private anillo: Mesh;
  private ondas: Mesh[] = [];

  constructor(defs: PezDef[]) {
    for (const d of defs) this.formas.set(d.id, crearPez(d));
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(9 * 3), 3));
    this.hilo = new Line(g, new LineBasicMaterial({ color: '#efe6cf' }));
    this.hilo.frustumCulled = false;
    this.hilo.renderOrder = 3;
    this.anillo = this.onda();
    this.grupo.add(this.hilo);
  }
  private onda(): Mesh {
    const m = new Mesh(this.aro, new MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }));
    m.renderOrder = 4;
    this.grupo.add(m);
    return m;
  }

  actualizar(peces: Pez[], sedal: Sedal | null, k: number, t: number, mano: Vector3): void {
    while (this.mallas.length < peces.length) {
      const m = new Mesh(undefined, this.mat);
      m.rotation.order = 'YXZ';
      m.renderOrder = 3;
      this.mallas.push(m);
      this.grupo.add(m);
    }
    this.mallas.forEach((m, i) => {
      const p = peces[i];
      m.visible = !!p;
      if (!p && this.ondas[i]) this.ondas[i].visible = false;
      if (!p) return;
      m.geometry = this.formas.get(p.def.id)!;
      m.position.set(mezclar(p.ax, p.x, k), mezclar(p.ay, p.y, k), mezclar(p.az, p.z, k));
      // Todo el cuerpo culebrea, más cuanto más corre.
      const ritmo = 5 + p.vel * 6;
      m.rotation.set(0, p.ar + normalizarAngulo(p.rumbo - p.ar) * k + Math.sin(t * ritmo + p.id) * (0.1 + Math.min(0.2, p.vel * 0.08)), 0);
      // Algo más grandes de lo que miden: a esta distancia, si no, no se ven.
      m.scale.setScalar(p.largo * 1.7);
      // De vez en cuando rozan la superficie y dejan un anillo.
      const o = (this.ondas[i] ??= this.onda());
      const f = (t * 0.7 + p.id * 0.37) % 4;
      o.visible = f < 1 || p.huye > 0;
      const g = p.huye > 0 ? (t * 3) % 1 : f;
      o.position.set(m.position.x, p.nivel + 0.03, m.position.z);
      o.scale.setScalar(0.1 + g * 0.55);
      (o.material as MeshBasicMaterial).opacity = (1 - g) * 0.7;
    });
    this.hilo.visible = this.anillo.visible = !!sedal;
    if (!sedal) return;
    const pica = sedal.pica > 0;
    const y = sedal.y + 0.02 - (pica ? 0.1 + Math.abs(Math.sin(t * 16)) * 0.08 : 0);
    const q = this.hilo.geometry.getAttribute('position') as BufferAttribute;
    const flojo = pica ? 0.02 : 0.3;
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      q.setXYZ(i, mezclar(mano.x, sedal.x, u), mezclar(mano.y, y, u) - Math.sin(u * Math.PI) * flojo, mezclar(mano.z, sedal.z, u));
    }
    q.needsUpdate = true;
    const f = (t * (pica ? 2.6 : 0.5)) % 1;
    this.anillo.position.set(sedal.x, sedal.y + 0.03, sedal.z);
    this.anillo.scale.setScalar(0.12 + f * (pica ? 0.95 : 0.4));
    (this.anillo.material as MeshBasicMaterial).opacity = (1 - f) * (pica ? 1 : 0.5);
  }

  liberar(): void {
    for (const g of this.formas.values()) g.dispose();
    this.mat.dispose();
    this.hilo.geometry.dispose();
    (this.hilo.material as LineBasicMaterial).dispose();
    this.aro.dispose();
    for (const o of this.ondas) (o.material as MeshBasicMaterial).dispose();
    (this.anillo.material as MeshBasicMaterial).dispose();
  }
}
