import { epocaDe } from '../epocas';
import type { Epoca } from '../sim/datos/tipos';
import { crearMundo } from '../sim/mundo/crear';
import type { MundoGenerado } from '../sim/mundo/generador';
import { ConstructorParcelas, SueloVisible } from '../sim/mundo/malla';
import { Sembrador } from '../sim/mundo/plantas';
import { plano } from '../sim/mundo/plano';
import { laminasDeMar, laminasDeMarisma, laminasDeRios, type LaminaAgua } from '../sim/mundo/laminas';
import type { Encargo, Entrega } from './protocolo';

/** Hace el cálculo pesado del mundo. Sirve igual dentro de un Worker o fuera. */
export class Obrero {
  private parcelas!: ConstructorParcelas;
  private sembrador!: Sembrador;
  private gen!: MundoGenerado;
  private epoca!: Epoca;

  atender(e: Encargo): { entrega: Entrega; transferir: ArrayBufferLike[] } | null {
    if (e.tipo === 'iniciar') {
      const epoca = epocaDe(e.epoca, e.atlas ? 'real' : 'antigua')!;
      this.epoca = epoca;
      this.gen = crearMundo(epoca, e.semilla, e.atlas);
      this.parcelas = new ConstructorParcelas(this.gen, epoca);
      this.sembrador = new Sembrador(this.gen, new SueloVisible(this.gen), epoca);
      return null;
    }
    if (e.tipo === 'parcela') {
      const datos = this.parcelas.construir(e.nivel, e.ix, e.iz);
      return {
        entrega: { tipo: 'parcela', id: e.id, datos },
        transferir: [datos.posiciones.buffer, datos.fundido.buffer, datos.colores.buffer],
      };
    }
    if (e.tipo === 'plantas') {
      const celda = this.sembrador.generar(e.capa, e.cx, e.cz);
      return { entrega: { tipo: 'plantas', id: e.id, celda }, transferir: [celda.datos.buffer] };
    }
    if (e.tipo === 'mapa') {
      const pixeles = plano(this.gen, this.epoca, e.i, e.j);
      return { entrega: { tipo: 'mapa', id: e.id, pixeles }, transferir: [pixeles.buffer] };
    }
    const laminas = this.gen.laminas?.() ?? this.deSiempre();
    return { entrega: { tipo: 'agua', id: e.id, laminas }, transferir: laminas.flatMap((l) => [l.posiciones.buffer, l.datos.buffer, l.indices.buffer]) };
  }

  private deSiempre(): LaminaAgua[] {
    const cubiertas = new Set<string>();
    const mar = laminasDeMar(this.gen, cubiertas);
    return [...laminasDeRios(this.gen), ...laminasDeMarisma(this.gen, cubiertas), ...mar];
  }
}
