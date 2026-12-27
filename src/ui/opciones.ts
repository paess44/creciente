import type { NivelCalidad } from '../render/calidad';
import type { NombreEstilo } from '../render/vestuario';

export interface Opciones {
  sensibilidad: number;
  tamano: number;
  zurdo: boolean;
  invertirY: boolean;
  seguir: boolean;
  calidad: NivelCalidad;
  depuracion: boolean;
  sonido: boolean;
  /** Desde fuera, o como antes, detrás de una persona y con su guía. */
  vista: 'alta' | 'persona';
  /** Encargos dados: los primeros se acompañan con una pista. */
  encargos: number;
  /** Proporciones de la gente. */
  estilo: NombreEstilo;
}

const CLAVE = 'creciente.opciones';
export const POR_DEFECTO: Opciones = {
  sensibilidad: 1, tamano: 1, zurdo: false, invertirY: false, seguir: true, calidad: 'media', depuracion: false, sonido: true, vista: 'alta', encargos: 0, estilo: 'redondos',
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
