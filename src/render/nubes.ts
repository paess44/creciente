import { Color, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { crearAzar } from '../sim/nucleo/azar';
import { ladoDeNube } from './nube-modelo';
import { U } from './comunes';

const N = 26;
const RADIO = 2600;

/** Nubes bajas de adorno que derivan con el viento. El clima de verdad llegará más adelante. */
export class Nubes {
  readonly malla: InstancedMesh;
  private base: { x: number; z: number; y: number; e: number; g: number }[] = [];
  private m = new Matrix4();
  private color = new Color();

  constructor() {
    this.malla = new InstancedMesh(ladoDeNube(), new MeshBasicMaterial({ vertexColors: true }), N);
    this.malla.frustumCulled = false;
    const azar = crearAzar(31);
    for (let i = 0; i < N; i++) {
      this.base.push({ x: (azar() - 0.5) * 2 * RADIO, z: (azar() - 0.5) * 2 * RADIO, y: 560 + azar() * 190, e: 45 + azar() * 75, g: azar() * 6 });
    }
  }

  actualizar(dias: number): void {
    const ojo = U.uOjo.value;
    // Desde muy arriba se pondrían delante.
    this.malla.visible = ojo.y < 330;
    const deriva = dias * 9000;
    const q = new Quaternion();
    const eje = new Vector3(0, 1, 0);
    const envolver = (v: number, c: number) => c + ((((v - c + RADIO) % (2 * RADIO)) + 2 * RADIO) % (2 * RADIO)) - RADIO;
    this.base.forEach((b, i) => {
      const x = envolver(b.x + deriva * 0.8, ojo.x);
      const z = envolver(b.z + deriva * 0.5, ojo.z);
      // Encogen al acercarse al borde para que no aparezcan de golpe.
      const d = Math.max(Math.abs(x - ojo.x), Math.abs(z - ojo.z)) / RADIO;
      const e = b.e * Math.min(1, Math.max(0.001, (1 - d) * 6));
      this.m.compose(new Vector3(x, b.y, z), q.setFromAxisAngle(eje, b.g), new Vector3(e * 1.5, e * 0.42, e));
      this.malla.setMatrixAt(i, this.m);
    });
    this.malla.instanceMatrix.needsUpdate = true;
    this.color.copy(U.uHorizonte.value).lerp(U.uSolColor.value, 0.35).multiplyScalar(0.6 + 0.5 * U.uLuz.value);
    (this.malla.material as MeshBasicMaterial).color.copy(this.color);
  }
}
