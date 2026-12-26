import { Color, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial } from 'three';

const N = 20;
const ALTO = 190;
const GRIS = new Color('#85807c');

/** Columna de humo de una hoguera lejana: se ve por encima de los árboles desde muy lejos. */
export class Humo {
  readonly grupo = new Group();
  private forma = new IcosahedronGeometry(1, 1);
  private bolas: Mesh<IcosahedronGeometry, MeshBasicMaterial>[] = [];
  private sitio = '';

  constructor() {
    for (let i = 0; i < N; i++) {
      const m = new Mesh(this.forma, new MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }));
      m.renderOrder = 2;
      this.bolas.push(m);
      this.grupo.add(m);
    }
    this.grupo.visible = false;
  }

  actualizar(h: { x: number; z: number } | null, altura: (x: number, z: number) => number, t: number, luz: number, x: number, z: number): void {
    this.grupo.visible = !!h;
    if (!h) return;
    const k = `${h.x},${h.z}`;
    if (k !== this.sitio) {
      this.sitio = k;
      this.grupo.position.set(h.x, altura(h.x, h.z), h.z);
    }
    // De cerca es un hilo; de lejos se engorda para que no se pierda en el horizonte.
    const lejos = Math.min(1, Math.max(0, (Math.hypot(h.x - x, h.z - z) - 40) / 260));
    this.bolas.forEach((m, i) => {
      const f = (i / N + t * 0.012) % 1;
      const s = 0.35 + f * 7 + lejos * (3 + f * 11);
      m.position.set(Math.sin(f * 5 + i) * f * 5 + f * f * 46, 1.2 + f * ALTO, Math.cos(f * 4 + i * 2) * f * 4);
      m.scale.set(s, s * 1.25, s);
      m.rotation.set(i + t * 0.05, i * 2, 0);
      m.material.color.copy(GRIS).multiplyScalar(luz);
      m.material.opacity = Math.min(1, f * 9) * (1 - f) ** 0.8 * (0.3 + lejos * 0.62);
    });
  }

  liberar(): void {
    this.forma.dispose();
    for (const m of this.bolas) m.material.dispose();
  }
}
