import type { Generador } from './generador';

/** Trozo de superficie de agua listo para dibujar. */
export interface LaminaAgua {
  posiciones: Float32Array;
  /** Por vértice: profundidad (m), corriente x, corriente z. */
  datos: Float32Array;
  indices: Uint16Array;
}

const TRAMOS = 48;
/** Más juntas hacia las orillas: ahí el fondo se curva y la línea del agua tiene que caer en su sitio. */
const A_LO_ANCHO = [-1, -0.94, -0.88, -0.82, -0.74, -0.5, 0, 0.5, 0.74, 0.82, 0.88, 0.94, 1];

/** Cintas de los ríos: siguen el cauce y su desnivel. */
export function laminasDeRios(gen: Generador): LaminaAgua[] {
  const salida: LaminaAgua[] = [];
  for (const r of gen.rios) {
    // En la marisma el agua ya está a cota 0 y la cubre la lámina plana.
    let fin = r.x.length - 1;
    while (fin > 0 && r.nivel[fin - 1] < 0.06) fin--;
    for (let i0 = 0; i0 < fin; i0 += TRAMOS) {
      const i1 = Math.min(fin, i0 + TRAMOS);
      const n = i1 - i0 + 1;
      const W = A_LO_ANCHO.length;
      const posiciones = new Float32Array(n * W * 3);
      const datos = new Float32Array(n * W * 3);
      const indices: number[] = [];
      for (let k = 0; k < n; k++) {
        const i = i0 + k;
        const a = Math.max(0, i - 1);
        const b = Math.min(r.x.length - 1, i + 1);
        const l = Math.hypot(r.x[b] - r.x[a], r.z[b] - r.z[a]);
        const dx = (r.x[b] - r.x[a]) / l;
        const dz = (r.z[b] - r.z[a]) / l;
        for (let j = 0; j < W; j++) {
          const d = A_LO_ANCHO[j] * (r.ancho[i] + 2.6);
          const x = r.x[i] - dz * d;
          const z = r.z[i] + dx * d;
          const v = (k * W + j) * 3;
          posiciones[v] = x;
          posiciones[v + 1] = r.nivel[i];
          posiciones[v + 2] = z;
          datos[v] = r.nivel[i] - gen.altura(x, z);
          const vel = 0.6 + Math.min(1.4, ((r.nivel[a] - r.nivel[b]) / l) * 25);
          datos[v + 1] = dx * vel;
          datos[v + 2] = dz * vel;
          if (k < n - 1 && j < W - 1) {
            const o = k * W + j;
            indices.push(o, o + 1, o + W, o + 1, o + W + 1, o + W);
          }
        }
      }
      salida.push({ posiciones, datos, indices: Uint16Array.from(indices) });
    }
  }
  return salida;
}

/** Láminas planas a cota 0: la marisma y el tramo final del río. */
export function laminasDeMarisma(gen: Generador): LaminaAgua[] {
  const PASO = 10;
  const LADO = 16;
  const T = PASO * LADO;
  const m = gen.def.marisma;
  const zonas = new Set<string>();
  const R = m.radio * 1.35;
  for (let x = m.x - R; x <= m.x + R; x += T) for (let z = m.z - R; z <= m.z + R; z += T) {
    zonas.add(`${Math.floor(x / T)},${Math.floor(z / T)}`);
  }
  for (const r of gen.rios) for (let i = 0; i < r.x.length; i++) {
    if (r.nivel[i] >= 0.06 || Math.max(Math.abs(r.x[i]), Math.abs(r.z[i])) > 5200) continue;
    for (const [dx, dz] of [[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40]]) {
      zonas.add(`${Math.floor((r.x[i] + dx) / T)},${Math.floor((r.z[i] + dz) / T)}`);
    }
  }
  const salida: LaminaAgua[] = [];
  const W = LADO + 1;
  for (const zona of zonas) {
    const [tx, tz] = zona.split(',').map(Number);
    const posiciones = new Float32Array(W * W * 3);
    const datos = new Float32Array(W * W * 3);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const v = (j * W + i) * 3;
      const x = tx * T + i * PASO;
      const z = tz * T + j * PASO;
      posiciones[v] = x;
      posiciones[v + 2] = z;
      datos[v] = -gen.altura(x, z);
      datos[v + 1] = 0.12;
      datos[v + 2] = 0.08;
    }
    const indices: number[] = [];
    for (let j = 0; j < LADO; j++) for (let i = 0; i < LADO; i++) {
      const a = j * W + i;
      const hondo = Math.max(datos[a * 3], datos[(a + 1) * 3], datos[(a + W) * 3], datos[(a + W + 1) * 3]);
      if (hondo < -1.2) continue;
      indices.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
    }
    if (indices.length) salida.push({ posiciones, datos, indices: Uint16Array.from(indices) });
  }
  return salida;
}
