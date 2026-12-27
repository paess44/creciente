import { cuerpoSano } from '../src/sim/cuerpo';
import { inventarioVacio } from '../src/sim/datos/inventario';
import { Lugares, LUGARES } from '../src/sim/lugares';
import { Exploracion, mapaVacio } from '../src/sim/mapa';
import { CAPAS, type Capa } from '../src/sim/mundo/plantas';
import { Recursos } from '../src/sim/mundo/recursos';
import { crearAzar } from '../src/sim/nucleo/azar';
import { envejecer } from '../src/sim/objetos/comida';
import { Catalogo } from '../src/sim/objetos/mochila';
import { Reloj } from '../src/sim/tiempo';
import { Sociedad, sociedadNueva, type SucesoSociedad } from '../src/sim/tribu/sociedad';
import { Tribu, type SucesoTribu } from '../src/sim/tribu/tribu';
import * as real from './ayuda-real';
import * as antiguo from './ayuda';

/** Una tribu entera con su mundo alrededor, lista para dejar pasar días sin pantalla. */
export function aldea(semilla: number, { desde = 0.33, mapa = 'real' as 'real' | 'antiguo' } = {}) {
  const { epoca, LIMITE, montar } = mapa === 'real' ? real : antiguo;
  const m = montar(semilla), reloj = new Reloj(epoca.info.tiempo, desde), i = epoca.mundo.inicio;
  const lugares = new Lugares([], () => reloj.dias), recursos = new Recursos(m.sembrador.elementos, {}, () => reloj.dias);
  for (const capa of ['alta', 'baja'] as Capa[]) {
    const L = CAPAS[capa].lado, n = Math.ceil(170 / L);
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
      const c = m.sembrador.generar(capa, Math.floor(i.x / L) + a, Math.floor(i.z / L) + b);
      recursos.poner(c);
      if (capa === 'alta') m.solido.poner(c);
    }
  }
  const catalogo = new Catalogo(epoca), azar = crearAzar(semilla + 1);
  const t = new Tribu({ epoca, entorno: m.solido, reloj, lugares, recursos, catalogo, limite: LIMITE, animales: () => [], azar }, { yo: { e: m.nacer(i.x, i.z).e, inv: inventarioVacio(), cuerpo: cuerpoSano() }, centro: i });
  const s = new Sociedad({
    epoca, gen: m.gen, reloj, tribu: t, mapa: new Exploracion(epoca.mundo.lado, mapaVacio()), catalogo, suelo: (x, z) => m.suelo.en(x, z),
    vistos: () => [], descubre: () => undefined, foco: () => t.campamento, limite: LIMITE, azar,
  }, sociedadNueva(reloj.dias));
  const sucesos: SucesoSociedad[] = [], deTribu: SucesoTribu[] = [];
  s.alSuceso = (q) => sucesos.push(q);
  t.alSuceso = (q) => deTribu.push(q);
  t.ingenio.alSuceso = (q) => s.invento(q);
  let dia = reloj.dias;
  /** Lo que en el juego hace la partida: la comida guardada se va pasando. */
  const repasar = () => {
    const d = reloj.dias - dia;
    dia = reloj.dias;
    for (const l of t.almacenes) t.ingenio.pierde(envejecer(l.guarda!, d, LUGARES[l.tipo].guarda!.ritmo, catalogo).length * 2);
    lugares.limpiar();
  };
  const vivir = (dias: number, cada?: () => void) => {
    const fin = reloj.dias + dias;
    for (let k = 0; reloj.dias < fin; k++) {
      t.paso(1 / 30);
      s.paso(1 / 30);
      reloj.avanzar(1 / 30);
      if (k % 18 === 0) { repasar(); cada?.(); }
    }
  };
  const dar = (objeto: string, material: string, n: number) => t.dejar(Array.from({ length: n }, () => catalogo.simple(objeto, material)));
  return { m, t, s, reloj, lugares, recursos, catalogo, sucesos, deTribu, repasar, vivir, dar };
}
