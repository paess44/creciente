export type NivelCalidad = 'baja' | 'media' | 'alta';

export interface Calidad {
  /** Tope de píxeles por píxel CSS. */
  resolucion: number;
  /** Cuánto se acerca el detalle fino del terreno (factor del árbol de parcelas). */
  detalle: number;
  /** Radio de árboles y de hierba, en metros. */
  arboles: number;
  hierba: number;
  /** Hasta dónde se usan los modelos de árbol detallados y medios. */
  cerca: number;
  medio: number;
  sombras: number;
  radioSombra: number;
  niebla: number;
}

export const CALIDADES: Record<NivelCalidad, Calidad> = {
  baja: { resolucion: 1, detalle: 0.95, arboles: 430, hierba: 34, cerca: 45, medio: 170, sombras: 0, radioSombra: 0, niebla: 0.00052 },
  media: { resolucion: 1.5, detalle: 1.2, arboles: 640, hierba: 52, cerca: 62, medio: 250, sombras: 1024, radioSombra: 42, niebla: 0.00042 },
  alta: { resolucion: 2, detalle: 1.8, arboles: 900, hierba: 74, cerca: 95, medio: 360, sombras: 2048, radioSombra: 62, niebla: 0.00036 },
};
