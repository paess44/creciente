import { crearAzar, hashEnteros } from '../nucleo/azar';
import { climaDe, type Clima } from './clima';
import { bocas, cuantos, EDAD_MAX, lista, manos, pasar, sacar, vacias, vivos } from './gente';
import { apuntar } from './sucesos';
import type { AnioGrupo, Condicion, DatosMotor, EstadoMotor, Grupo, Senal, Sexo, TecnicaMotor, ZonaFija } from './tipos';
import { habitable, LADO, separacion } from './zonas';

const tope = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Los números del juego. No son datos históricos. */
const N = {
  /** Raciones por persona y año con la zona llena, y cuánto tiene que haber para sacar la mitad. */
  caza: 4.7, mediaCaza: 5.5, pesca: 4.1, mediaPesca: 5, plantas: 4.9, mediaPlantas: 6, cultivo: 3, rebano: 3.6,
  /** Lo que rinde ir a la zona de al lado. */
  lejos: 0.72,
  /** Cuánto vuelve cada cosa al año. */
  creceCaza: 0.27, crecePesca: 0.5, crecePlantas: 0.75, creceBosque: 0.022, creceSuelo: 0.012, creceRebano: 0.26,
  campos: 85, gastaSuelo: 0.034, lena: 0.00006,
  nacen: 0.153,
};
const MUERTE: [number, number][] = [[0, 0.24], [1, 0.047], [5, 0.01], [15, 0.012], [45, 0.024], [60, 0.06], [70, 0.14], [80, 0.28]];
const riesgo = new Array(EDAD_MAX + 1).fill(0).map((_, a) => MUERTE.filter(([d]) => a >= d).at(-1)![1]);
const SE_CUENTAN: Partial<Record<Senal, [string, string]>> = {
  hambre: ['No llega la comida para todos', 'Vuelve a haber comida para todos'],
  'mal-anio': ['Varios años malos seguidos', 'Los años vuelven a ser buenos'],
  'caza-escasa': ['Cada vez cuesta más encontrar caza', 'La caza vuelve'],
  'plantas-escasas': ['Hay que ir más lejos a por grano y frutos', 'Las plantas de siempre se recuperan'],
  'suelo-cansado': ['Los campos dan menos: el suelo se cansa', 'El suelo descansa y vuelve a dar'],
  'bosque-ralo': ['El bosque de alrededor clarea', 'El bosque vuelve a cerrarse'],
  bocas: ['Ya son muchos para un solo sitio', 'El campamento vuelve a ser pequeño'],
};
const POR_ESO: Partial<Record<Senal, string>> = {
  hambre: 'faltaba comida', 'mal-anio': 'venían años malos', 'caza-escasa': 'quedaba poca caza cerca', 'plantas-escasas': 'había que ir cada vez más lejos a recolectar',
  'suelo-cansado': 'los campos daban menos', abundancia: 'sobraban comida y ratos libres', arraigo: 'llevaban muchos años en el mismo sitio', bocas: 'eran muchos',
  vecinos: 'se veían a menudo con otros grupos', campos: 'ya vivían en parte de sembrar',
};

export function nuevoMotor(d: DatosMotor, zonas: ZonaFija[], semilla: number): EstadoMotor {
  const e: EstadoMotor = {
    version: 1, semilla, anio: 0, grupos: [], sucesos: [], iniciales: 0, nacidos: 0, muertos: 0, siguiente: { grupo: 0, suceso: 0, persona: 0 }, nombres: d.tribus.map((t) => t.nombre),
    zonas: zonas.map((z) => ({ caza: z.caza * 0.85, pesca: z.pesca, plantas: z.plantas * 0.85, bosque: 0.85, suelo: 1 })),
  };
  // Cuánta gente hay de cada edad cuando nacen y mueren al ritmo de siempre.
  const queda = [1];
  for (let a = 1; a < 75; a++) queda.push(queda[a - 1] * (1 - riesgo[a - 1]));
  const suma = queda.reduce((a, b) => a + b);
  d.tribus.forEach((t, i) => {
    const azar = crearAzar(hashEnteros(semilla, i, 101)), g = grupoNuevo(e, t.nombre, t.id, t.zona, d.tribus.map((_, k) => +(k === i)));
    for (let n = 0; n < t.gente; n++) {
      // Al menos media tribu en edad de trabajar: con menos no habrían llegado hasta aquí.
      let edad = 16 + Math.floor(azar() * 26);
      if (n >= t.gente / 2) { let v = azar() * suma; edad = 0; while (v > queda[edad]) v -= queda[edad++]; }
      lista(g, n % 2 ? 'h' : 'm')[edad]++;
    }
    e.iniciales += t.gente;
    g.ultimo = apuntar(e, { que: 'empieza', grupo: g.id, zona: g.zona, texto: `${t.nombre}: ${t.gente} personas`, porque: [], causas: [] });
    for (const s of t.saben) { g.sabe[s] = 1; g.origenes[s] = g.ultimo; }
  });
  return e;
}
function grupoNuevo(e: EstadoMotor, nombre: string, pueblo: string, zona: number, raices: number[]): Grupo {
  const g: Grupo = {
    id: e.siguiente.grupo++, nombre, pueblo, zona, desde: e.anio, nacio: e.anio, mujeres: vacias(), hombres: vacias(), conocidas: [], raices, despensa: 0, rebano: 0, mejora: 0,
    sabe: {}, tanteo: {}, trato: {}, senales: {}, avisos: {}, origenes: {}, ultimo: 0, apuros: 0, ano: nadaHecho(),
  };
  e.grupos.push(g);
  return g;
}
/** El nombre dentro de una frase. */
const en = (g: Grupo): string => g.nombre[0].toLowerCase() + g.nombre.slice(1);
const personas = (n: number): string => (n === 1 ? 'una persona' : `${n} personas`);
const nadaHecho = (): AnioGrupo => ({ caza: 0, pesca: 0, plantas: 0, cultivo: 0, rebano: 0, falta: 0, tiempo: 1, nacidos: 0, muertos: 0 });

/** El mundo de lejos. `avanzar(e)` pasa un año; con el mismo estado sale siempre lo mismo. */
export class Motor {
  private climas: Clima[] = [];
  private tecnicas: Map<string, TecnicaMotor>;
  constructor(readonly d: DatosMotor, readonly zonas: ZonaFija[]) { this.tecnicas = new Map(d.tecnicas.map((t) => [t.id, t])); }

  nuevo(semilla: number): EstadoMotor { return nuevoMotor(this.d, this.zonas, semilla); }

  avanzar(e: EstadoMotor): void {
    e.anio++;
    this.climas = [];
    for (let f = 0; f < LADO; f++) this.climas.push(climaDe(this.d, e.semilla, e.anio, f / (LADO - 1)));
    this.cambiaClima(e);
    const azar = (g: Grupo, canal: number) => crearAzar(hashEnteros(e.semilla, e.anio, g.id, canal));
    // Cada año sale primero a por comida un grupo distinto.
    const todos = vivos(e).map((g) => ({ g, k: hashEnteros(e.semilla, e.anio, g.id, 1) })).sort((a, b) => a.k - b.k).map((q) => q.g);
    for (const g of todos) this.cumplen(e, g, azar(g, 2));
    const campos = new Map<number, number>();
    for (const g of todos) this.comida(e, g, campos);
    for (const g of todos) this.reparten(e, g, todos);
    for (const g of todos) this.vida(e, g, azar(g, 3));
    for (const g of todos) this.vecinos(e, g, todos, azar(g, 4));
    for (const g of todos) if (cuantos(g)) { this.sienten(e, g, todos); this.aprenden(e, g, todos, azar(g, 5)); }
    for (const g of todos) this.deciden(e, g, azar(g, 6));
    this.tierra(e, campos);
  }

  clima(z: ZonaFija): Clima { return this.climas[z.fila]; }

  private cambiaClima(e: EstadoMotor): void {
    const antes = climaDe(this.d, e.semilla, e.anio - 1, 0.35), a = climaDe(this.d, e.semilla, e.anio, 0.35);
    if (antes.normal < 0.95 && a.normal >= 0.95) apuntar(e, { que: 'clima', grupo: -1, zona: -1, tema: 'mejora', texto: 'Acaba el frío seco: llueve más y crece todo', porque: ['Cambia el clima de toda la región.'], causas: [] });
    for (const [nombre, sur] of [['norte', 0.25], ['sur', 0.7]] as const) {
      const r = (k: number) => { const c = climaDe(this.d, e.semilla, e.anio - k, sur); return c.lento / c.normal; };
      if (r(1) >= 0.9 && r(0) < 0.9) apuntar(e, { que: 'clima', grupo: -1, zona: -1, tema: nombre, texto: `Empieza una racha seca en el ${nombre}`, porque: ['Llueve menos durante años.'], causas: [] });
    }
  }
  /** La última racha seca que les pilla, si es reciente. */
  private sequia(e: EstadoMotor, g: Grupo): number[] {
    const cual = this.zonas[g.zona].fila < LADO / 2 ? 'norte' : 'sur';
    for (let i = e.sucesos.length - 1; i >= 0 && e.sucesos[i].anio > e.anio - 40; i--) if (e.sucesos[i].que === 'clima' && e.sucesos[i].tema === cual) return [e.sucesos[i].id];
    return [];
  }

  private cumplen(e: EstadoMotor, g: Grupo, azar: () => number): void {
    g.ano = nadaHecho();
    for (const s of ['m', 'h'] as const) {
      const l = lista(g, s);
      while (l[EDAD_MAX]) this.muere(e, g, s, EDAD_MAX, azar, e.anio - 1);
      for (let a = EDAD_MAX; a > 0; a--) l[a] = l[a - 1];
      l[0] = 0;
    }
  }
  private muere(e: EstadoMotor, g: Grupo, s: Sexo, edad: number, azar: () => number, anio = e.anio): void {
    sacar(g, s, edad, anio, azar);
    g.ano.muertos++; e.muertos++;
  }

  // ── Comida ──
  /** Cada cual hace lo que mejor sale: caza, pesca, recolecta, siembra o cuida el rebaño, hasta tener bastante. */
  private comida(e: EstadoMotor, g: Grupo, campos: Map<number, number>): void {
    const casa = this.zonas[g.zona], quiere = bocas(g);
    if (!quiere) return;
    const cl = this.clima(casa), llueve = cl.lluvia, trampas = g.sabe.trampas ? 1.15 : 1, media = N.mediaCaza / (g.sabe.trampas ? 1.2 : 1);
    const zs = [casa, ...casa.vecinas.map((v) => this.zonas[v])];
    const total = manos(g), parte = total / 24, falta = quiere + Math.max(0, this.cabe(g) * quiere - g.despensa);
    let hecho = 0, gastado = 0, resto = g.rebano * 0.2;
    const siembra = g.sabe.siembra ? this.campo(e, g, casa) : 0;
    const agua = llueve + Math.max(0, 1 - llueve) * tope(casa.riego * 1.6);
    const grano = N.cultivo * tope(casa.suelo * 1.25) * e.zonas[g.zona].suelo * agua * (1 + 1.1 * g.mejora);
    while (gastado < total - 1e-6 && hecho < falta) {
      let mejor = 0.35, que = '', donde = -1;
      for (let i = 0; i < zs.length; i++) {
        const v = e.zonas[zs[i].id], d = i ? N.lejos : 1;
        const c = d * N.caza * trampas * (v.caza / (v.caza + media)), p = d * N.pesca * (v.pesca / (v.pesca + N.mediaPesca)), r = d * N.plantas * llueve * (v.plantas / (v.plantas + N.mediaPlantas));
        if (c > mejor) { mejor = c; que = 'caza'; donde = zs[i].id; }
        if (p > mejor) { mejor = p; que = 'pesca'; donde = zs[i].id; }
        if (r > mejor) { mejor = r; que = 'plantas'; donde = zs[i].id; }
      }
      if (siembra) { const v = grano * (1 - (campos.get(casa.id) ?? 0) / siembra); if (v > mejor) { mejor = v; que = 'cultivo'; } }
      if (resto > 0.01 && N.rebano > mejor) { mejor = N.rebano; que = 'rebano'; }
      if (!que) break;
      let saca = mejor * parte;
      if (que === 'rebano') { saca = Math.min(saca, resto); resto -= saca; g.rebano -= saca; }
      else if (que === 'cultivo') campos.set(casa.id, (campos.get(casa.id) ?? 0) + parte);
      else { const v = e.zonas[donde], k = que as 'caza'; saca = Math.min(saca, v[k]); v[k] -= saca; }
      g.ano[que as 'caza'] += saca;
      hecho += saca; gastado += parte;
    }
    g.despensa += hecho;
    g.ano.tiempo = tope(1 - gastado / Math.max(0.01, total));
  }
  /** Cuántos años de comida pueden guardar. */
  private cabe(g: Grupo): number { return g.sabe.granero ? 1.1 : g.sabe.guardar ? 0.4 : 0.1; }
  /** Manos que admite la tierra de labor de una zona. */
  private campo(e: EstadoMotor, g: Grupo, z: ZonaFija): number {
    if (z.cereal < 0.05 && !g.mejora) return 0;
    return N.campos * z.tierra * z.suelo * (1 - (g.sabe['hacha-tala'] ? 0.25 : 0.65) * z.bosque * e.zonas[z.id].bosque);
  }
  private reparten(e: EstadoMotor, g: Grupo, todos: Grupo[]): void {
    const quiere = bocas(g);
    if (!quiere) return;
    if (g.despensa < quiere && g.rebano > 0) { const s = Math.min(g.rebano * 0.5, quiere - g.despensa); g.rebano -= s; g.despensa += s; g.ano.rebano += s; }
    if (g.despensa < quiere * 0.85) for (const o of todos) {
      if (o === g || (g.trato[o.id] ?? 0) < 0.4 || g.despensa >= quiere * 0.95) continue;
      const sobra = (o.despensa - bocas(o) * 1.1) * 0.5;
      if (sobra < quiere * 0.05) continue;
      const da = Math.min(sobra, quiere - g.despensa);
      o.despensa -= da; g.despensa += da;
      if (!e.sucesos.some((s) => s.que === 'ayuda' && s.grupo === g.id && s.anio > e.anio - 25)) {
        const id = apuntar(e, { que: 'ayuda', grupo: g.id, zona: g.zona, tema: String(o.id), texto: `${o.nombre} comparte comida con ${en(g)}`, porque: ['Ese año no les llegaba.', 'Se conocen desde hace tiempo.'], causas: [...this.activos(g, 'hambre', 'mal-anio'), g.ultimo, o.origenes.guardar ?? -1] });
        g.ultimo = id;
      }
    }
    const come = Math.min(quiere, g.despensa);
    g.ano.falta = 1 - come / quiere;
    g.despensa = Math.min((g.despensa - come) * (g.sabe.granero ? 0.82 : 0.6), this.cabe(g) * quiere);
  }
  private activos(g: Grupo, ...s: Senal[]): number[] { return s.map((q) => g.avisos[q]).filter((q) => q !== undefined); }

  // ── Nacer y morir ──
  private vida(e: EstadoMotor, g: Grupo, azar: () => number): void {
    const f = g.ano.falta, n = cuantos(g), casa = !!g.sabe['casa-redonda'], junto = tope((n - 25) / 70) * (casa ? 1 : 0.5);
    for (const s of ['m', 'h'] as const) {
      const l = lista(g, s);
      for (let a = EDAD_MAX; a >= 0; a--) if (l[a]) {
        const fragil = a < 5 || a >= 60;
        const p = Math.min(0.9, riesgo[a] * (1 + f * (fragil ? 5 : 3)) * (fragil ? (casa ? 0.93 : 1) * (1 + 0.4 * junto) : 1));
        for (let k = l[a]; k > 0; k--) if (azar() < p) this.muere(e, g, s, a, azar);
      }
    }
    // Vivir muchos juntos y con animales trae enfermedades.
    if (azar() < 0.03 * tope((n - 30) / 90) * (g.rebano > 2 ? 1.5 : 1)) {
      const dura = 0.06 + azar() * 0.2, antes = g.ano.muertos;
      for (const s of ['m', 'h'] as const) { const l = lista(g, s); for (let a = EDAD_MAX; a >= 0; a--) for (let k = l[a]; k > 0; k--) if (azar() < dura * (a < 5 || a > 55 ? 1.5 : 0.7)) this.muere(e, g, s, a, azar); }
      const caen = g.ano.muertos - antes;
      if (caen > 3) g.ultimo = apuntar(e, { que: 'enfermedad', grupo: g.id, zona: g.zona, texto: `Una enfermedad se lleva a ${caen} de ${n}`, porque: [`Vivían ${n} juntos${casa ? ', en casas pegadas' : ''}.`, ...(g.rebano > 2 ? ['Dormían cerca de los animales.'] : [])], causas: [...this.activos(g, 'bocas', 'hambre'), g.origenes['casa-redonda'] ?? -1, g.ultimo, ...(g.rebano > 2 ? [g.origenes.cabras ?? -1] : [])] });
    }
    // Hace falta un padre, de aquí o de un grupo con trato.
    if (cuantos({ ...g, mujeres: vacias() }, 15, 69) || Object.values(g.trato).some((t) => t > 0.15)) {
      const p = N.nacen * tope(1 - 2.4 * f) * (0.74 + 0.3 * tope(g.ano.tiempo / 0.3)) * (casa ? 1.14 : 1);
      let nacen = 0;
      for (let a = 15; a <= 44; a++) for (let k = 0; k < g.mujeres[a]; k++) if (azar() < p * (a < 18 || a > 38 ? 0.55 : 1.1)) nacen++;
      for (let k = 0; k < nacen; k++) lista(g, azar() < 0.5 ? 'm' : 'h')[0]++;
      g.ano.nacidos = nacen; e.nacidos += nacen;
    }
    if (!cuantos(g)) this.acaba(e, g);
  }
  private acaba(e: EstadoMotor, g: Grupo): void {
    g.fin = e.anio;
    apuntar(e, { que: 'fin', grupo: g.id, zona: g.zona, texto: `Se apaga el último fuego de ${en(g)}`, porque: ['No queda nadie.'], causas: [...this.activos(g, 'hambre', 'caza-escasa', 'mal-anio'), g.ultimo] });
  }

  // ── Trato entre grupos ──
  private vecinos(e: EstadoMotor, g: Grupo, todos: Grupo[], azar: () => number): void {
    if (g.fin !== undefined) return;
    const cerca: Grupo[] = [];
    for (const o of todos) {
      if (o === g || o.fin !== undefined) continue;
      const d = separacion(this.zonas[g.zona], this.zonas[o.zona]), alcance = g.sabe.trueque || o.sabe.trueque ? 5 : 3, antes = g.trato[o.id] ?? 0;
      if (d > alcance && !antes) continue;
      // Compartir sitio cuando falta de todo enfría el trato.
      const roce = d <= 1 && g.ano.falta > 0.06 && o.ano.falta > 0.06 ? 0.09 : 0;
      const t = tope(antes + (d <= alcance ? 0.035 * (1 - antes) * (1.4 - d / 5) : -0.012) - roce);
      if (t > 0) { g.trato[o.id] = t; o.trato[g.id] = t; } else { delete g.trato[o.id]; delete o.trato[g.id]; }
      if (antes < 0.25 && t >= 0.25 && !e.sucesos.some((s) => s.que === 'trato' && ((s.grupo === g.id && s.tema === String(o.id)) || (s.grupo === o.id && s.tema === String(g.id))))) {
        apuntar(e, { que: 'trato', grupo: g.id, zona: g.zona, tema: String(o.id), texto: `${g.nombre} y ${en(o)} empiezan a verse`, porque: [d <= 1 ? 'Viven al lado.' : 'Se encuentran cuando salen lejos.'], causas: [g.ultimo, o.ultimo] });
      }
      if (t > 0.2) cerca.push(o);
    }
    if (!cerca.length) return;
    // Hay quien se junta con alguien de otro grupo y se va a vivir allí.
    for (const s of ['m', 'h'] as const) for (let a = 16; a <= 26; a++) for (let k = lista(g, s)[a]; k > 0; k--) if (azar() < 0.022) {
      const o = cerca[Math.floor(azar() * cerca.length)];
      // Se va quien vive donde son muchos: de un campamento pequeño nadie se marcha sin pensarlo.
      const n = cuantos(g), hueco = tope((n - 13) / 14) * tope((1.6 * n) / Math.max(1, n + cuantos(o)));
      if (azar() < (g.trato[o.id] ?? 0) * hueco) pasar(g, o, s, a, e.anio, azar);
    }
    if (!cuantos(g)) this.acaba(e, g);
  }

  // ── Lo que notan y lo que aprenden ──
  private sienten(e: EstadoMotor, g: Grupo, todos: Grupo[]): void {
    const z = this.zonas[g.zona], v = e.zonas[g.zona], n = cuantos(g), quiere = Math.max(0.1, bocas(g)), cl = this.clima(z);
    let hayCaza = 0, cabeCaza = 0, hayPlantas = 0, cabePlantas = 0;
    for (const k of [g.zona, ...z.vecinas]) {
      const w = k === g.zona ? 2 : 1;
      hayCaza += w * e.zonas[k].caza; cabeCaza += w * this.zonas[k].caza; hayPlantas += w * e.zonas[k].plantas; cabePlantas += w * this.zonas[k].plantas;
    }
    const campo = g.ano.cultivo / quiere;
    const ahora: Record<Senal, number> = {
      hambre: tope(g.ano.falta * 4), 'mal-anio': tope((1 - cl.lluvia / cl.normal) * 4),
      'caza-escasa': tope((0.8 - hayCaza / Math.max(1, cabeCaza)) * 1.7), 'plantas-escasas': tope((0.75 - hayPlantas / Math.max(1, cabePlantas)) * 1.9),
      'suelo-cansado': campo > 0.1 ? tope((1 - v.suelo) * 1.5) : 0, 'bosque-ralo': z.bosque > 0.15 ? tope((0.85 - v.bosque) * 1.8) : 0,
      abundancia: g.ano.falta ? 0 : tope(g.ano.tiempo * 1.2 + (g.despensa / quiere) * 0.3), arraigo: tope((e.anio - g.desde) / (g.sabe['casa-redonda'] ? 30 : 90)),
      bocas: tope(n / this.aguanta(g)), vecinos: tope(Object.entries(g.trato).reduce((a, [k, t]) => a + (todos.some((o) => o.id === +k && o.fin === undefined) ? t : 0), 0) / 2.5), campos: tope(campo * 1.5),
    };
    for (const s of Object.keys(ahora) as Senal[]) {
      const lento = s === 'hambre' || s === 'mal-anio' ? 0.35 : 0.15, a = g.senales[s] ?? 0, b = a + (ahora[s] - a) * lento;
      g.senales[s] = b;
      const t = SE_CUENTAN[s];
      if (!t) continue;
      const sube = s === 'bocas' ? 0.92 : 0.5;
      if (g.avisos[s] === undefined && b > sube) {
        const [porque, causas] = this.porQue(e, g, s, n);
        const id = apuntar(e, { que: 'senal', grupo: g.id, zona: g.zona, tema: s, texto: t[0], porque, causas: [...causas, g.ultimo] });
        g.avisos[s] = id;
        if (s === 'hambre') g.ultimo = id;
      } else if (g.avisos[s] !== undefined && b < sube * 0.5) {
        apuntar(e, { que: 'fin-senal', grupo: g.id, zona: g.zona, tema: s, texto: t[1], porque: [], causas: [g.avisos[s]!, g.ultimo] });
        delete g.avisos[s];
      }
    }
    // De quién se sienten: quien lleva generaciones sin tratarse con los suyos acaba siendo otra gente.
    if ((e.anio - g.nacio) % 60 === 59 && e.anio - g.nacio > 240 && !e.sucesos.some((q) => q.que === 'pueblo' && q.grupo === g.id && q.anio > e.anio - 600)) {
      const suyos = todos.filter((o) => o !== g && o.fin === undefined && o.pueblo === g.pueblo);
      if (suyos.length && !suyos.some((o) => (g.trato[o.id] ?? 0) > 0.15)) {
        g.pueblo = `p${g.id}-${e.anio}`;
        apuntar(e, { que: 'pueblo', grupo: g.id, zona: g.zona, texto: `${g.nombre} ya no se siente parte de su antigua gente`, porque: ['Llevan generaciones sin verse.'], causas: [g.ultimo] });
      } else {
        const o = todos.find((q) => q !== g && q.fin === undefined && q.pueblo !== g.pueblo && (g.trato[q.id] ?? 0) > 0.85 && q.raices.reduce((a, r, i) => a + Math.min(r, g.raices[i]), 0) > 0.85);
        if (o) {
          g.pueblo = o.pueblo;
          apuntar(e, { que: 'pueblo', grupo: g.id, zona: g.zona, tema: String(o.id), texto: `${g.nombre} y ${en(o)} ya son la misma gente`, porque: ['Llevan generaciones casándose entre sí.'], causas: [g.ultimo, o.ultimo] });
        }
      }
    }
  }
  private porQue(e: EstadoMotor, g: Grupo, s: Senal, n: number): [string[], number[]] {
    const o = (t: string) => g.origenes[t] ?? -1, sabe = (t: string) => g.sabe[t] !== undefined;
    switch (s) {
      case 'hambre': {
        const a = this.activos(g, 'mal-anio', 'caza-escasa', 'plantas-escasas', 'suelo-cansado', 'bocas');
        const l = (['mal-anio', 'caza-escasa', 'plantas-escasas', 'suelo-cansado', 'bocas'] as const).filter((q) => g.avisos[q] !== undefined).map((q) => `${POR_ESO[q]![0].toUpperCase()}${POR_ESO[q]!.slice(1)}.`);
        return [l.length ? l : [`Son ${n} y no dan abasto.`], a];
      }
      case 'mal-anio': return [['Llueve menos de lo normal.'], this.sequia(e, g)];
      case 'caza-escasa': return [[`Cazan para ${n} en la misma tierra.`, ...(sabe('trampas') ? ['Con lazos cae más de lo que nace.'] : [])], [o('trampas'), ...this.activos(g, 'bocas', 'mal-anio')]];
      case 'plantas-escasas': return [[`Son ${n} a recolectar.`], [...this.activos(g, 'bocas', 'mal-anio', 'caza-escasa')]];
      case 'suelo-cansado': return [['Se siembra año tras año en la misma tierra.'], [o('siembra'), ...this.activos(g, 'bocas')]];
      case 'bosque-ralo': return [[`Leña para ${personas(n)}.`, ...(sabe('hacha-tala') ? ['Las hachas abren claros.'] : []), ...(g.rebano > 2 ? ['Las cabras se comen los brotes.'] : [])], [o('hacha-tala'), g.rebano > 2 ? o('cabras') : -1, o('casa-redonda'), ...this.activos(g, 'bocas')]];
      default: return [[`Ya son ${n}.`, ...(sabe('guardar') ? ['La comida guardada llega al invierno.'] : [])], [o('guardar'), o('casa-redonda'), o('siembra')]];
    }
  }
  /** Cuánta gente puede vivir junta sin partirse. */
  private aguanta(g: Grupo): number { return 27 + (g.sabe['casa-redonda'] ? 16 : 0) + (g.sabe.granero ? 18 : 0) + 45 * (g.senales.campos ?? 0); }

  private condicion(e: EstadoMotor, g: Grupo, c: Condicion): number {
    const z = this.zonas[g.zona], v = e.zonas[g.zona], cl = this.clima(z);
    const alrededor = (f: (q: ZonaFija) => number) => Math.max(f(z), ...z.vecinas.map((k) => f(this.zonas[k]) * 0.8));
    switch (c) {
      // Con el frío seco, el cereal ralea.
      case 'cereal': return alrededor((q) => q.cereal) * tope((cl.lento - 0.88) / 0.12);
      case 'crias': return alrededor((q) => (e.zonas[q.id].caza > 1.5 ? q.crias : 0));
      case 'bosque': return z.bosque * v.bosque;
      case 'plantas': return tope(g.ano.plantas / Math.max(0.1, bocas(g)) + g.ano.cultivo / Math.max(0.1, bocas(g)));
      case 'cultivo': return g.ano.cultivo / Math.max(0.1, bocas(g));
      case 'arraigo': return g.senales.arraigo ?? 0;
      case 'trato': return Math.max(0, ...Object.values(g.trato));
      case 'tiempo': return g.ano.tiempo;
    }
  }
  private aprenden(e: EstadoMotor, g: Grupo, todos: Grupo[], azar: () => number): void {
    if (g.fin !== undefined) return;
    const adultas = cuantos(g, 15, 69), quiere = Math.max(0.1, bocas(g));
    for (const t of this.d.tecnicas) {
      const suerte = azar(), maestro = todos.filter((o) => o !== g && o.fin === undefined && o.sabe[t.id] > 0.5 && (g.trato[o.id] ?? 0) > 0.25).sort((a, b) => g.trato[b.id] - g.trato[a.id] || a.id - b.id)[0];
      if (g.sabe[t.id] !== undefined) {
        // Lo que no se practica se olvida en unas generaciones.
        const uso = t.usa === 'siempre' || (t.usa === 'caza' && g.ano.caza > quiere * 0.08) || (t.usa === 'cultivo' && g.ano.cultivo > quiere * 0.03) || (t.usa === 'rebano' && g.rebano > 0.5) || (t.usa === 'arraigo' && (g.senales.arraigo ?? 0) > 0.15) || (t.usa === 'trato' && Object.values(g.trato).some((q) => q > 0.15)) || (t.usa === 'bosque' && this.condicion(e, g, 'bosque') > 0.05);
        g.sabe[t.id] = tope(g.sabe[t.id] + (uso ? 0.08 : maestro ? -0.002 : -0.012) - (adultas < t.gente ? 0.05 : 0));
        if (g.sabe[t.id] <= 0) {
          delete g.sabe[t.id];
          apuntar(e, { que: 'olvido', grupo: g.id, zona: g.zona, tema: t.id, texto: `Ya nadie recuerda cómo se hacía: ${t.nombre.toLowerCase()}`, porque: [adultas < t.gente ? 'Quedaban muy pocas manos.' : 'Llevaban generaciones sin usarlo.'], causas: [g.origenes[t.id] ?? -1, g.ultimo] });
          delete g.origenes[t.id];
        }
        continue;
      }
      if (t.requiere.some((r) => !(g.sabe[r] > 0.3)) || adultas < t.gente) continue;
      const cond = Object.entries(t.necesita) as [Condicion, number][];
      if (cond.some(([c, min]) => this.condicion(e, g, c) < min)) continue;
      const empuja = (Object.entries(t.impulsos) as [Senal, number][]).map(([s, p]) => ({ s, v: p * Math.max(0, (g.senales[s] ?? 0) - 0.12) })).filter((q) => q.v > 0.06).sort((a, b) => b.v - a.v);
      if (!empuja.length) continue;
      const paso = t.ritmo * empuja.reduce((a, q) => a + q.v, 0) * tope(adultas / (t.gente * 2), 0.4, 1.6) * (0.35 + tope(g.ano.tiempo * 2)) * (maestro ? 1 + 9 * g.trato[maestro.id] : 1);
      const lleva = (g.tanteo[t.id] = tope((g.tanteo[t.id] ?? 0) + paso * 3));
      if (lleva < 0.5 || suerte > paso) continue;
      delete g.tanteo[t.id];
      g.sabe[t.id] = 0.6;
      const causas = [...empuja.slice(0, 3).map((q) => g.avisos[q.s] ?? -1), ...t.requiere.map((r) => g.origenes[r] ?? -1), maestro?.origenes[t.id] ?? -1, maestro ? this.seVieron(e, g, maestro) : -1, g.ultimo];
      const porque = [...empuja.slice(0, 2).map((q) => `${POR_ESO[q.s]![0].toUpperCase()}${POR_ESO[q.s]!.slice(1)}.`), ...(maestro ? [`Lo vieron hacer a ${en(maestro)}.`] : ['Nadie se lo enseñó: salió de probar.']), ...t.requiere.map((r) => `Ya sabían: ${this.tecnicas.get(r)!.nombre.toLowerCase()}.`)];
      const id = apuntar(e, { que: 'tecnica', grupo: g.id, zona: g.zona, tema: t.id, texto: `${g.nombre} aprende: ${t.nombre.toLowerCase()}`, porque, causas });
      g.origenes[t.id] = id; g.ultimo = id;
    }
    // El cereal cambia muy despacio, y solo si se siembra lo guardado de un año a otro.
    const parte = tope(g.ano.cultivo / quiere), antes = g.mejora;
    if (parte > 0.05) g.mejora = tope(g.mejora + (parte / 1500) * (g.sabe.semilla ? 1 : 0.1));
    for (const o of todos) if (g.sabe.siembra && o.mejora > g.mejora && (g.trato[o.id] ?? 0) > 0.4) g.mejora += (o.mejora - g.mejora) * 0.01;
    if (antes < 0.5 && g.mejora >= 0.5) g.origenes.cereal = apuntar(e, { que: 'cereal', grupo: g.id, zona: g.zona, texto: `El cereal de ${en(g)} ya no se desgrana solo`, porque: ['Llevan siglos sembrando lo mejor de cada cosecha.', 'Da más, pero ya no crece sin ayuda.'], causas: [g.origenes.semilla ?? -1, g.origenes.siembra ?? -1] });
    // Rebaño: las primeras crías salen de las que hay en el monte.
    if (g.sabe.cabras && g.rebano < 1) {
      const z = [g.zona, ...this.zonas[g.zona].vecinas].filter((k) => this.zonas[k].crias > 0.08 && e.zonas[k].caza > 1.5).sort((a, b) => e.zonas[b].caza * this.zonas[b].crias - e.zonas[a].caza * this.zonas[a].crias || a - b)[0];
      if (z !== undefined) { const c = Math.min(1.5, e.zonas[z].caza * 0.25); e.zonas[z].caza -= c; g.rebano += c; }
    }
  }
  private seVieron(e: EstadoMotor, a: Grupo, b: Grupo): number {
    return e.sucesos.findLast((s) => s.que === 'trato' && ((s.grupo === a.id && s.tema === String(b.id)) || (s.grupo === b.id && s.tema === String(a.id))))?.id ?? -1;
  }

  // ── Quedarse, irse, partirse o juntarse ──
  /** Raciones al año que daría vivir en una zona, contando con quien ya vive cerca. */
  private vale(e: EstadoMotor, g: Grupo, z: ZonaFija): number {
    let v = 0;
    for (const k of [z.id, ...z.vecinas]) {
      const a = e.zonas[k], d = k === z.id ? 1 : N.lejos;
      v += d * (a.caza * 0.07 + a.pesca * 0.12 + a.plantas * 0.19 * this.clima(z).lento);
    }
    if (g.sabe.siembra) v += this.campo(e, g, z) * z.suelo * e.zonas[z.id].suelo * (0.5 + 0.9 * g.mejora);
    for (const o of vivos(e)) if (o !== g) { const d = separacion(z, this.zonas[o.zona]); if (d <= 2) v -= bocas(o) * [1, 0.6, 0.25][d]; }
    return v;
  }
  private mejorSitio(e: EstadoMotor, g: Grupo, hasta: number, azar: () => number): { z: ZonaFija; v: number } | undefined {
    const aqui = this.zonas[g.zona];
    let r: { z: ZonaFija; v: number } | undefined;
    for (const z of this.zonas) {
      const suerte = 0.8 + azar() * 0.4;
      if (z === aqui || !habitable(z) || separacion(z, aqui) > hasta || !this.llega(aqui, z, hasta)) continue;
      const v = this.vale(e, g, z) * suerte;
      if (!r || v > r.v) r = { z, v };
    }
    return r;
  }
  /** Se puede ir andando sin cruzar mar. */
  private llega(a: ZonaFija, b: ZonaFija, pasos: number): boolean {
    let borde = [a.id];
    const visto = new Set(borde);
    for (let i = 0; i < pasos; i++) {
      const sig: number[] = [];
      for (const k of borde) for (const v of this.zonas[k].vecinas) if (!visto.has(v)) { if (v === b.id) return true; visto.add(v); sig.push(v); }
      borde = sig;
    }
    return false;
  }
  private deciden(e: EstadoMotor, g: Grupo, azar: () => number): void {
    if (g.fin !== undefined) return;
    const n = cuantos(g), hacen = cuantos(g, 15, 59);
    g.apuros = g.ano.falta > 0.05 ? Math.min(12, g.apuros + 1) : Math.max(0, g.apuros - 1);
    if (n < 7 || hacen < 3) {
      const o = vivos(e).filter((q) => q !== g && separacion(this.zonas[q.zona], this.zonas[g.zona]) <= 5 && (g.trato[q.id] ?? 0) > 0.1).sort((p, q) => (g.trato[q.id] ?? 0) - (g.trato[p.id] ?? 0) || p.id - q.id)[0];
      if (o && azar() < 0.2) return this.seUnen(e, g, o, n, azar);
    }
    if (g.apuros >= 4 && azar() < (g.sabe['casa-redonda'] ? 0.12 : 0.25)) {
      const ahora = this.vale(e, g, this.zonas[g.zona]), s = this.mejorSitio(e, g, 3, azar);
      if (s && s.v > Math.max(bocas(g) * 0.7, ahora * (g.sabe['casa-redonda'] ? 1.5 : 1.25))) {
        g.ultimo = apuntar(e, { que: 'marcha', grupo: g.id, zona: s.z.id, tema: String(g.zona), texto: `${g.nombre} deja su sitio y se va a otra tierra: ${this.d.paisajes[s.z.paisaje!]!.nombre}`, porque: [`Llevaban ${g.apuros} años malos.`, 'Allí queda más comida para cada cual.'], causas: [...this.activos(g, 'hambre', 'caza-escasa', 'suelo-cansado', 'mal-anio', 'plantas-escasas'), g.ultimo] });
        g.zona = s.z.id; g.desde = e.anio; g.apuros = 0; g.despensa *= 0.4;
        g.senales.arraigo = 0;
        return;
      }
    }
    const max = this.aguanta(g);
    if (n > max && azar() < 0.25 * (n / max - 1) + 0.03 + (g.apuros > 2 ? 0.08 : 0)) {
      const s = this.mejorSitio(e, g, 3, azar), parte = 0.4 + azar() * 0.12;
      if (s && s.v > bocas(g) * parte) this.seParten(e, g, s.z, parte, n, azar);
    }
  }
  private seParten(e: EstadoMotor, g: Grupo, z: ZonaFija, parte: number, n: number, azar: () => number): void {
    const h = grupoNuevo(e, this.nombre(e, z), g.pueblo, z.id, [...g.raices]);
    h.madre = g.id;
    for (const s of ['m', 'h'] as const) { const l = lista(g, s); for (let a = 0; a <= EDAD_MAX; a++) for (let k = l[a]; k > 0; k--) if (azar() < parte) pasar(g, h, s, a, e.anio, azar); }
    const van = cuantos(h);
    h.despensa = g.despensa * parte; g.despensa -= h.despensa;
    h.rebano = g.rebano * parte; g.rebano -= h.rebano;
    h.mejora = g.mejora;
    h.senales = { ...g.senales, arraigo: 0, bocas: 0 };
    for (const [t, v] of Object.entries(g.sabe)) if (v > 0.3) { h.sabe[t] = v * 0.8; h.origenes[t] = g.origenes[t]; }
    h.tanteo = { ...g.tanteo };
    h.trato = { [g.id]: 0.9 }; g.trato[h.id] = 0.9;
    const id = apuntar(e, { que: 'separan', grupo: h.id, zona: z.id, tema: String(g.id), texto: `${van} personas de ${en(g)} se van y forman ${en(h)}`, porque: [`Eran ${n} y ya no cabían bien juntos.`, `Se instalan en otra tierra: ${this.d.paisajes[z.paisaje!]!.nombre}.`], causas: [...this.activos(g, 'bocas', 'hambre', 'caza-escasa', 'suelo-cansado'), g.origenes.guardar ?? -1, g.origenes.siembra ?? -1, g.ultimo] });
    h.ultimo = id; g.ultimo = id;
  }
  private seUnen(e: EstadoMotor, g: Grupo, o: Grupo, n: number, azar: () => number): void {
    for (const s of ['m', 'h'] as const) { const l = lista(g, s); for (let a = 0; a <= EDAD_MAX; a++) while (l[a]) pasar(g, o, s, a, e.anio, azar); }
    o.despensa += g.despensa; o.rebano += g.rebano; g.despensa = g.rebano = 0;
    const lleva = Object.keys(g.sabe).filter((t) => g.sabe[t] > 0.3 && o.sabe[t] === undefined && this.tecnicas.get(t)!.requiere.every((r) => o.sabe[r] !== undefined || g.sabe[r] > 0.3));
    g.fin = e.anio;
    const id = apuntar(e, { que: 'unen', grupo: g.id, zona: o.zona, tema: String(o.id), texto: `${n === 1 ? 'La única persona que queda' : `Las ${n} personas que quedan`} de ${en(g)} se ${n === 1 ? 'va' : 'van'} a vivir con ${en(o)}`, porque: ['Eran muy pocas para seguir solas.', 'Tenían trato con ellos.'], causas: [...this.activos(g, 'hambre', 'caza-escasa', 'mal-anio'), g.ultimo, this.seVieron(e, g, o)] });
    for (const t of lleva) { o.sabe[t] = 0.4; o.origenes[t] = g.origenes[t] ?? id; }
    if (n > 3) o.ultimo = id;
  }
  private nombre(e: EstadoMotor, z: ZonaFija): string {
    const l = this.d.nombres[z.paisaje!] ?? ['de Lejos'];
    for (const cola of ['', ' de Arriba', ' de Abajo', ' del Norte', ' del Sur', ' del Este', ' del Oeste']) for (let i = 0; i < l.length; i++) {
      const s = `La gente ${l[(i + hashEnteros(e.semilla, z.id, e.anio)) % l.length]}${cola}`;
      if (!e.nombres.includes(s)) { e.nombres.push(s); return s; }
    }
    const s = `La gente ${l[0]} (${e.siguiente.grupo})`;
    e.nombres.push(s);
    return s;
  }

  // ── La tierra ──
  private tierra(e: EstadoMotor, campos: Map<number, number>): void {
    const antes = e.zonas.map((z) => ({ caza: z.caza, pesca: z.pesca, bosque: z.bosque }));
    const gente = new Map<number, number>(), rebano = new Map<number, Grupo[]>(), alivio = new Map<number, number>();
    for (const g of vivos(e)) {
      const n = cuantos(g);
      gente.set(g.zona, (gente.get(g.zona) ?? 0) + n * (g.sabe['hacha-tala'] ? 1.5 : 1) * (g.sabe['casa-redonda'] ? 1.15 : 1));
      if (g.rebano > 0) rebano.set(g.zona, [...(rebano.get(g.zona) ?? []), g]);
      if (g.sabe.legumbres) alivio.set(g.zona, 0.5);
    }
    this.zonas.forEach((z, i) => {
      const v = e.zonas[i];
      if (z.tierra <= 0 && z.pesca <= 0) return;
      const cl = this.clima(z), arbol = 1 - 0.45 * z.bosque * (1 - v.bosque);
      const vuelve = (hay: number, cabe: number, ritmo: number) => (cabe <= 0 ? 0 : tope(hay + ritmo * hay * (1 - hay / cabe), 0, cabe * 1.3));
      const roto = tope((campos.get(i) ?? 0) / Math.max(1, N.campos * z.tierra * z.suelo));
      v.caza = vuelve(v.caza, z.caza * (0.55 + 0.45 * cl.lento) * arbol * (1 - 0.4 * roto), N.creceCaza);
      // Donde queda muy poca, se acaba. Solo volverá si llega de al lado.
      if (v.caza < 0.06) v.caza = 0;
      v.pesca = vuelve(v.pesca, z.pesca, N.crecePesca);
      v.plantas = Math.max(z.plantas * 0.03, vuelve(v.plantas, z.plantas * cl.lento * arbol * (1 - 0.5 * roto), N.crecePlantas));
      let db = N.creceBosque * v.bosque * (1 - v.bosque / tope(cl.lento, 0.5, 1)) - ((gente.get(i) ?? 0) * N.lena * v.bosque) / (z.bosque + 0.2) - 0.006 * roto * v.bosque;
      let ds = N.creceSuelo * (1 - v.suelo) - N.gastaSuelo * roto * v.suelo * (alivio.get(i) ?? 1);
      const hatos = rebano.get(i);
      if (hatos) {
        const pasto = Math.max(0.5, (z.pasto * cl.lento * (0.4 + 0.6 * v.suelo)) / hatos.length);
        for (const g of hatos) {
          g.rebano = Math.max(0, g.rebano + N.creceRebano * g.rebano * (1 - g.rebano / pasto));
          const carga = tope(g.rebano / pasto, 0, 1.5);
          db -= 0.0035 * carga * v.bosque; ds += roto > 0.02 ? 0.002 * carga : -0.006 * tope(carga - 0.6) * v.suelo;
        }
      }
      // El bosque también vuelve desde las lindes.
      let al = 0;
      for (const k of z.vecinas) {
        al = Math.max(al, antes[k].bosque);
        v.caza += tope((antes[k].caza - antes[i].caza) * 0.02, -v.caza * 0.02, 1);
        if (z.pesca > 0 && this.zonas[k].pesca > 0) v.pesca += tope((antes[k].pesca - antes[i].pesca) * 0.01, -v.pesca * 0.02, 1);
      }
      v.bosque = tope(v.bosque + db + 0.0015 * al * (1 - v.bosque));
      v.suelo = tope(v.suelo + ds, 0.05, 1);
    });
  }
}
