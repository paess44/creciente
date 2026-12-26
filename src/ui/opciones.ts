import type { NivelCalidad } from '../render/calidad';

export interface Opciones {
  sensibilidad: number;
  tamano: number;
  zurdo: boolean;
  invertirY: boolean;
  seguir: boolean;
  calidad: NivelCalidad;
  depuracion: boolean;
  sonido: boolean;
}

const CLAVE = 'creciente.opciones';
export const POR_DEFECTO: Opciones = {
  sensibilidad: 1, tamano: 1, zurdo: false, invertirY: false, seguir: true, calidad: 'media', depuracion: false, sonido: true,
};

export function leerOpciones(): Opciones {
  try {
    return { ...POR_DEFECTO, ...JSON.parse(localStorage.getItem(CLAVE) ?? '{}') };
  } catch {
    return { ...POR_DEFECTO };
  }
}
export function guardarOpciones(o: Opciones): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(o));
  } catch { /* sin almacenamiento: valen para esta sesión */ }
}
