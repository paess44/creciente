import type { Inventario } from './tipos';

export const HUECOS_BARRA = 5;

export const inventarioVacio = (): Inventario => ({
  carga: [], mano: null, barra: Array<string | null>(HUECOS_BARRA).fill(null), puesto: null,
});
