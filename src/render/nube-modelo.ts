import { BufferGeometry, Color, IcosahedronGeometry, Matrix4, Vector3 } from 'three';
import { Taller } from './modelos';

export function ladoDeNube(): BufferGeometry {
  const t = new Taller();
  const col = (y: number) => new Color().setScalar(0.72 + 0.28 * Math.min(1, Math.max(0, (y + 0.5) / 1.1)));
  const bolas: [number, number, number, number][] = [[0, 0, 0, 1], [0.95, -0.12, 0.2, 0.7], [-0.95, -0.15, -0.1, 0.75], [0.3, -0.1, -0.75, 0.6]];
  for (const [x, y, z, r] of bolas) {
    t.pieza(new IcosahedronGeometry(1, 1), new Matrix4().makeScale(r, r, r).setPosition(new Vector3(x, y, z)), col);
  }
  return t.terminar();
}
