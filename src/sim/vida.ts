import type { Epoca, Objeto } from './datos/tipos';
import { Cuerpo, temperatura, type EstadoCuerpo } from './cuerpo';
import { Fauna, type Animal, type Cazados, type Intruso } from './fauna';
import type { Accion, Faena, Suceso } from './faena';
import { BRASAS, FUEGO_MAX, LUGARES, Lugares, type Lugar } from './lugares';
import { Peces, type Pez } from './peces';
import type { Agua } from './mundo/generador';
import type { MundoSolido } from './mundo/obstaculos';
import { desvio } from './mundo/recursos';
import { claveDe, type Mochila } from './objetos/mochila';
import type { Taller } from './objetos/taller';
import type { Personaje } from './personaje/personaje';
import { limitar } from './nucleo/mates';
import type { Reloj } from './tiempo';
import type { BiomaId } from './datos/tipos';

export interface Proyectil { o: Objeto; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number }

const PASO_ANIMAL = 0.05;
const VUELO = 23;
const CAE = 9;
const PUNOS = 2.5;
/** Hasta aquí llega la llama desde el centro del fuego. */
const PISA = 0.78;
/** Segundos para tirar del sedal cuando pican. El final no se ofrece ya, pero cuenta: es lo que tarda el brazo. */
const TIRON = 2;
const BRAZO = 0.4;

/** Un sedal en el agua. `pica` es lo que queda para tirar; 0 = nada todavía. */
export interface Sedal { x: number; y: number; z: number; pez: Pez | null; espera: number; pica: number; t: number; desde: { x: number; z: number } }

/** Todo lo vivo: el cuerpo del personaje, los animales, el fuego y lo que vuela por el aire. */
export class Vida {
  readonly cuerpo: Cuerpo;
  readonly fauna: Fauna;
  readonly lugares: Lugares;
  readonly peces: Peces;
  sedal: Sedal | null = null;
  readonly proyectiles: Proyectil[] = [];
  /** Dónde se despierta si todo sale mal. */
  refugio: { x: number; z: number } | null;
  caido = false;
  /** Hasta este día las heridas, el hambre y el frío no matan: la primera noche es para aprender. */
  suaveHasta = 0;
  /** Alguien se maneja directamente. Si no, `foco` dice alrededor de qué punto hay vida. */
  manda = true;
  foco = { x: 0, y: 0, z: 0 };
  /** El resto de la gente, tal como la notan los animales. */
  gente: () => Intruso[] = () => [];
  alHerirGente: (a: Animal, quien: Intruso) => void = () => {};
  /** No avisa de hambre, sed y frío, porque ya lo hace la guía. */
  callado = false;
  aire = 16;
  abrigo = 0;
  private acumulado = 0;
  private ardor = 0;
  private aviso: Record<string, number> = {};
  private ag: Agua = { nivel: 0, corrienteX: 0, corrienteZ: 0 };

  constructor(
    private epoca: Epoca, semilla: number, private p: Personaje, private solido: MundoSolido, private reloj: Reloj,
    private mochila: Mochila, private taller: Taller, bioma: (x: number, z: number) => BiomaId, limite: number,
    d: { cuerpo: EstadoCuerpo; cazados: Cazados; lugares: Lugar[]; refugio: { x: number; z: number } | null },
    private azar: () => number, private emitir: (s: Suceso) => void,
  ) {
    this.cuerpo = new Cuerpo(d.cuerpo);
    this.lugares = new Lugares(d.lugares, () => reloj.dias);
    this.refugio = d.refugio;
    this.fauna = new Fauna(epoca.animales, semilla, {
      apoyo: (x, z, y) => solido.apoyo(x, z, y), agua: (x, z, s) => solido.agua(x, z, s), separar: (q, r) => solido.separar(q, r), bioma,
    }, d.cazados, () => reloj.dias, limite, azar);
    this.peces = new Peces(epoca.peces, semilla, { agua: (x, z, s) => solido.agua(x, z, s), fondo: (x, z, n) => solido.apoyo(x, z, n) }, d.cazados, () => reloj.dias, azar);
    this.fauna.alHerir = (a, q) => { if (q === this.yo) this.recibir(a); else this.alHerirGente(a, q); };
    this.fauna.alAvisar = (a) => emitir({ tipo: 'animal', animal: a, que: 'avisa' });
  }

  private get suave(): boolean {
    return this.reloj.dias < this.suaveHasta;
  }
  private amparar(): void {
    if (this.suave) this.cuerpo.e.salud = Math.max(12, this.cuerpo.e.salud);
  }

  get esNoche(): boolean {
    return this.reloj.hora > 18.5 || this.reloj.hora < 5.5;
  }

  /** Cómo notan los animales a la persona que se maneja. */
  yo: Intruso | null = null;
  private intruso(): Intruso {
    const e = this.p.e;
    const f = this.lugares.protege(e.x, e.z);
    return {
      x: e.x, y: e.y, z: e.z, velocidad: Math.hypot(e.vx, e.vz), agachado: e.agachado,
      aSalvo: this.caido || e.modo === 'nadar' || e.modo === 'trepar', fuego: f && { x: f.x, z: f.z },
    };
  }

  paso(dt: number): void {
    if (this.caido) return;
    const e = this.p.e;
    this.acumulado += dt;
    if (this.acumulado >= PASO_ANIMAL) {
      this.acumulado -= PASO_ANIMAL;
      if (this.manda) {
        const q = (this.yo = this.intruso());
        this.fauna.paso(PASO_ANIMAL, q, [q, ...this.gente()]);
        this.esperarPez(PASO_ANIMAL);
        this.peces.paso(PASO_ANIMAL, q, this.sedal);
        this.quemar(PASO_ANIMAL);
        this.sentir(PASO_ANIMAL);
      } else {
        this.yo = null;
        this.sedal = null;
        const q: Intruso = { ...this.foco, velocidad: 0, agachado: true, aSalvo: true };
        this.fauna.paso(PASO_ANIMAL, q, this.gente());
        this.peces.paso(PASO_ANIMAL, q, null);
      }
    }
    this.volar(dt);
    if (!this.manda) return;
    if (e.energia > this.cuerpo.tope) e.energia = this.cuerpo.tope;
  }

  /** Entre 0 y 1: cuánto falta para el próximo paso de los animales, para dibujarlos con suavidad. */
  get entrePasos(): number {
    return this.acumulado / PASO_ANIMAL;
  }

  /** Meterse en la llama quema y echa para atrás. A un paso, solo calienta. */
  private quemar(dt: number): void {
    this.ardor -= dt;
    if (this.ardor > 0) return;
    const e = this.p.e;
    const l = this.lugares.cerca('hoguera', e.x, e.z, PISA);
    if (!l || e.modo === 'nadar' || e.y > l.y + 0.9 || e.y < l.y - 0.6) return;
    const llama = this.lugares.arde(l);
    if (!llama && l.hasta + BRASAS < this.reloj.dias) return;
    this.ardor = 0.6;
    const c = this.cuerpo.e;
    this.cuerpo.herir((llama ? 11 : 5) * (c.mojado > 50 ? 0.5 : 1) * (this.suave ? 0.6 : 1));
    this.amparar();
    c.calor = Math.min(100, c.calor + 12);
    c.mojado = Math.max(0, c.mojado - 40);
    const d = Math.hypot(e.x - l.x, e.z - l.z);
    const [ux, uz] = d > 0.05 ? [(e.x - l.x) / d, (e.z - l.z) / d] : [-Math.sin(e.rumbo), -Math.cos(e.rumbo)];
    e.vx = ux * 4.4;
    e.vz = uz * 4.4;
    e.vy = 2.8;
    e.y += 0.05;
    e.modo = 'aire';
    this.emitir({ tipo: 'quema', x: e.x, y: e.y + 0.3, z: e.z });
    if ((this.aviso.quema ?? 0) < this.reloj.dias) {
      this.aviso.quema = this.reloj.dias + 0.03;
      this.emitir({ tipo: 'aviso', texto: llama ? '¡Quema! A un paso ya calienta.' : '¡Quema! Las brasas siguen vivas.' });
    }
    if (c.salud <= 0) this.caer();
  }

  // ── Pescar ──
  private esperarPez(dt: number): void {
    const s = this.sedal;
    if (!s) return;
    const e = this.p.e;
    const def = this.mochila.enMano && this.mochila.cat.objetos.get(this.mochila.enMano.def);
    if (!def?.pesca || Math.hypot(e.x - s.desde.x, e.z - s.desde.z) > 0.8 || (e.modo !== 'suelo' && e.modo !== 'descansar')) { this.sedal = null; return; }
    s.t += dt;
    if (s.pica > 0) {
      s.pica -= dt;
      if (s.pica > 0) return;
      // Tarde: se ha ido con el cebo, y tardará en volver otro.
      if (s.pez) this.peces.asustar(s.pez, s);
      this.emitir({ tipo: 'pesca', que: 'escapa', x: s.x, y: s.y, z: s.z });
      s.pez = null;
      s.espera = 3 + this.azar() * 4;
      return;
    }
    s.espera -= dt;
    if (s.pez && (s.pez.huye > 0 || !this.peces.vivos.includes(s.pez))) { s.pez = null; s.espera = 2 + this.azar() * 3; }
    if (s.pez) {
      if (Math.hypot(s.pez.x - s.x, s.pez.z - s.z) > 0.35) return;
      s.pica = TIRON;
      this.emitir({ tipo: 'pesca', que: 'pica', x: s.x, y: s.y, z: s.z });
    } else if (s.espera <= 0) {
      if (this.peces.quedan(s.x, s.z) <= 0) {
        s.espera = 12;
        this.emitir({ tipo: 'aviso', texto: 'Aquí ya no pican. Prueba en otro tramo.' });
        return;
      }
      s.pez = this.peces.vivos.filter((p) => p.huye <= 0 && Math.hypot(p.x - s.x, p.z - s.z) < 12).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0] ?? null;
      if (!s.pez) {
        // Alguno sube del fondo.
        const g = this.azar() * 6.28;
        for (let k = 0; k < 8 && !s.pez; k++) {
          const x = s.x + Math.sin(g + k * 0.8) * 3.5, z = s.z + Math.cos(g + k * 0.8) * 3.5;
          const caben = this.epoca.peces.filter((d) => { const h = this.peces.hondo(x, z); return h > d.hondo[0] && h < d.hondo[1]; });
          if (caben.length) s.pez = this.peces.nacer(caben[Math.floor(this.azar() * caben.length)], x, z);
        }
        s.espera = 3;
      }
    }
  }

  private sacarPez(p: Pez, faena: Faena): void {
    this.peces.sacar(p);
    const k = (p.largo - p.def.largo[0]) / Math.max(0.01, p.def.largo[1] - p.def.largo[0]);
    const saca: Objeto[] = [];
    for (const d of p.def.da) for (let i = 0; i < Math.round(d.min + (d.max - d.min) * k); i++) saca.push(this.mochila.cat.simple(d.objeto, d.material));
    this.taller.visto(`pesca:${p.def.id}`);
    this.taller.visto(`pez:${p.def.id}`);
    this.emitir({ tipo: 'pesca', que: 'saca', x: p.x, y: p.y, z: p.z, nombre: `${p.def.nombre} de ${Math.round(p.largo * 100)} cm` });
    faena.recibir(saca);
  }

  private pescar(r: Accion[], mano: Objeto, faena: Faena): void {
    const e = this.p.e;
    const def = this.mochila.cat.objetos.get(mano.def)!;
    if (def.pesca) {
      const s = this.sedal;
      if (s) {
        r.push({ tipo: 'accion', verbo: s.pica > BRAZO ? '¡Tira!' : 'Recoger sedal', icono: 'pesca', gesto: 'coger', grande: true, nota: -6, hacer: () => {
          const q = this.sedal;
          this.sedal = null;
          if (!q) return;
          mano.desgaste += q.pez && q.pica > 0 ? 1 / def.vida! : 0;
          if (q.pez && q.pica > 0) this.sacarPez(q.pez, faena);
          else if (q.pez) this.peces.asustar(q.pez, q);
          if (mano.desgaste >= 1) { this.mochila.sacar(claveDe(mano), 1); this.emitir({ tipo: 'rompe', objeto: mano }); }
        } });
        return;
      }
      // Lo más lejos que llegue con agua bastante.
      for (let d = def.pesca.alcance; d > 1.6; d -= 0.5) {
        const x = e.x + Math.sin(e.rumbo) * d, z = e.z + Math.cos(e.rumbo) * d;
        if (this.peces.hondo(x, z) < 0.4) continue;
        const y = this.solido.agua(x, z, this.ag).nivel;
        if (Math.abs(y - e.y) > 3.5) continue;
        r.push({ tipo: 'accion', verbo: 'Echar sedal', icono: 'pesca', gesto: 'lanzar', grande: true, nota: -5, punto: { x, y, z }, hacer: () => {
          this.sedal = { x, y, z, pez: null, espera: 2.5 + this.azar() * 5, pica: 0, t: 0, desde: { x: e.x, z: e.z } };
          this.peces.chapoteo(x, z, 1.5);
          this.emitir({ tipo: 'pesca', que: 'echa', x, y, z });
        } });
        return;
      }
      return;
    }
    if (this.mochila.cat.eficacia(mano, 'clavar') < 0.9) return;
    let mejor: { p: Pez; n: number } | undefined;
    for (const p of this.peces.vivos) {
      const d = Math.hypot(p.x - e.x, p.z - e.z), g = desvio(e.x, e.z, e.rumbo, p.x, p.z);
      if (d < 3 && g < 1.1 && Math.abs(p.y - e.y) < 2.5 && (!mejor || d + g < mejor.n)) mejor = { p, n: d + g };
    }
    if (!mejor) return;
    const { p } = mejor;
    r.push({ tipo: 'accion', verbo: 'Arponear', icono: 'pesca', gesto: 'golpe', grande: true, nota: -4, punto: p, hacer: () => {
      const d = Math.hypot(p.x - e.x, p.z - e.z);
      if (!this.peces.vivos.includes(p) || d > 3.8) return;
      const suerte = 0.92 - d * 0.1 - (p.huye > 0 ? 0.4 : 0) - this.peces.hondo(p.x, p.z) * 0.1 + (e.agachado ? 0.06 : 0);
      const da = this.azar() < suerte;
      if (da) this.sacarPez(p, faena);
      else this.emitir({ tipo: 'pesca', que: 'falla', x: p.x, y: p.y, z: p.z });
      this.peces.chapoteo(p.x, p.z);
      const roto = this.mochila.gastar();
      if (roto) this.emitir({ tipo: 'rompe', objeto: roto });
    } });
  }

  private cli = { tarde: 0, noche: 0 };
  private sentir(dt: number): void {
    const e = this.p.e;
    this.mochila.aMano = this.lugares.guardar(e.x, e.z, e.y).map((l) => (l.guarda ??= []));
    const techado = this.solido.techo(e.x, e.z, e.y) < e.y + 12;
    const ropa = this.mochila.puesto;
    this.aire = temperatura(this.epoca.info.tiempo, this.reloj.dias, e.y, this.solido.clima(e.x, e.z, this.epoca.info.tiempo.climas, this.cli));
    this.abrigo = this.lugares.calor(e.x, e.z, techado) + (ropa ? this.mochila.cat.objetos.get(ropa.def)!.abrigo ?? 0 : 0);
    const antes = { ...this.cuerpo.e };
    this.cuerpo.paso(dt, {
      aire: this.aire, abrigo: this.abrigo, enAgua: e.modo === 'nadar',
      esfuerzo: limitar(Math.hypot(e.vx, e.vz) / 7.6, 0, 1), descansa: e.modo === 'descansar',
    });
    this.amparar();
    const c = this.cuerpo.e;
    const cruza = (k: 'comida' | 'agua' | 'calor', limite: number, texto: string) => {
      if ((!this.callado || limite < 1) && antes[k] > limite && c[k] <= limite && (this.aviso[k] ?? 0) < this.reloj.dias) {
        this.aviso[k] = this.reloj.dias + 0.04;
        this.emitir({ tipo: 'aviso', texto });
      }
    };
    cruza('comida', 25, 'Te rugen las tripas. Busca algo que comer.');
    cruza('agua', 25, 'Tienes la boca seca. Acércate al agua y bebe.');
    cruza('calor', 30, 'Tiritas. Muévete, busca un fuego o abrígate.');
    cruza('comida', 0.01, 'Desfalleces de hambre.');
    cruza('agua', 0.01, 'No aguantas más sin beber.');
    cruza('calor', 0.01, 'Te estás helando.');
    if (c.salud <= 0) this.caer();
  }

  private recibir(a: Animal): void {
    const e = this.p.e;
    this.cuerpo.herir(a.def.dano * (this.suave ? 0.5 : 1));
    this.amparar();
    // El golpe empuja hacia atrás.
    const d = Math.hypot(e.x - a.x, e.z - a.z) || 1;
    const k = Math.min(7, 2 + a.def.dano * 0.12);
    e.vx = ((e.x - a.x) / d) * k;
    e.vz = ((e.z - a.z) / d) * k;
    if (e.modo === 'suelo' || e.modo === 'descansar') { e.vy = 2.6; e.y += 0.05; e.modo = 'aire'; }
    this.emitir({ tipo: 'animal', animal: a, que: 'hiere' });
    if (this.cuerpo.e.salud <= 0) this.caer();
  }

  private caer(): void {
    if (this.caido) return;
    this.caido = true;
    this.emitir({ tipo: 'cae-personaje' });
  }

  /** Tras caer: medio día perdido, de vuelta en el refugio y sin perder lo que se llevaba. */
  recuperar(): { x: number; z: number } {
    const c = this.cuerpo.e;
    this.reloj.dias += 0.4;
    c.salud = 55;
    c.comida = Math.max(c.comida, 45);
    c.agua = Math.max(c.agua, 45);
    c.calor = Math.max(c.calor, 60);
    c.mojado = 0;
    this.caido = false;
    this.sedal = null;
    this.peces.vaciar();
    this.fauna.vaciar();
    return this.refugio ?? { x: this.epoca.mundo.inicio.x, z: this.epoca.mundo.inicio.z };
  }

  // ── Montar cosas en el suelo ──
  /** Delante del personaje, si hay sitio llano y seco. */
  sitio(): { x: number; y: number; z: number } | null {
    const e = this.p.e;
    if (e.modo !== 'suelo' && e.modo !== 'descansar') return null;
    for (const g of [0, 0.6, -0.6, 1.3, -1.3, 2.4]) {
      const x = e.x + Math.sin(e.rumbo + g) * 1.7, z = e.z + Math.cos(e.rumbo + g) * 1.7;
      const y = this.solido.apoyo(x, z, e.y);
      const h = [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].map(([a, b]) => this.solido.apoyo(x + a, z + b, e.y));
      if (Math.abs(y - e.y) > 0.8 || Math.max(...h) - Math.min(...h) > 0.75) continue;
      if (this.solido.agua(x, z, this.ag).nivel > y - 0.05) continue;
      if (this.lugares.lista.some((l) => Math.hypot(l.x - x, l.z - z) < 1.5 && l.tipo !== 'choza')) continue;
      return { x, y, z };
    }
    return null;
  }

  montar(tipo: Lugar['tipo'], s = this.sitio()): boolean {
    if (!s || this.lugares.lleno(tipo)) return false;
    const l = this.lugares.poner(tipo, s.x, s.y, s.z, Math.atan2(this.p.e.x - s.x, this.p.e.z - s.z));
    if (LUGARES[tipo].guarda) l.guarda = [];
    this.refugio = { x: this.p.e.x, z: this.p.e.z };
    this.emitir({ tipo: 'monta', lugar: tipo });
    return true;
  }

  puedeDormir(): 'fuego' | 'cama' | 'techo' | null {
    const e = this.p.e;
    if (!this.esNoche) return null;
    if (this.lugares.cerca('cama', e.x, e.z, 2.6, e.y)) return 'cama';
    if (this.lugares.protege(e.x, e.z, 5)) return 'fuego';
    return this.solido.techo(e.x, e.z, e.y) < e.y + 12 || this.lugares.cerca('choza', e.x, e.z, 2, e.y) ? 'techo' : null;
  }

  /** Pasa la noche y amanece. */
  dormir(): void {
    const e = this.p.e;
    const cama = this.lugares.cerca('cama', e.x, e.z, 2.6, e.y) ? 0.5 : 0;
    const caliente = this.lugares.protege(e.x, e.z, 5) || this.mochila.puesto || this.lugares.cerca('choza', e.x, e.z, 2.5, e.y) ? 0.5 : 0;
    const f = this.reloj.fraccion;
    this.reloj.dias = Math.floor(this.reloj.dias) + (f > 0.5 ? 1 : 0) + 0.27;
    this.cuerpo.dormir(cama + caliente);
    e.energia = 100;
    e.modo = 'suelo';
    this.refugio = { x: e.x, z: e.z };
    this.fauna.vaciar();
    this.fauna.limpiar();
    this.lugares.limpiar();
  }

  // ── Lanzar ──
  private volar(dt: number): void {
    for (let i = this.proyectiles.length - 1; i >= 0; i--) {
      const q = this.proyectiles[i];
      q.t += dt;
      q.vy -= CAE * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      const def = this.mochila.cat.objetos.get(q.o.def)!;
      const a = this.fauna.vivos.find((b) => {
        if (b.estado === 'muerto') return false;
        const f = b.def.forma;
        const dy = q.y - (b.y + f.alto * b.escala * 0.8);
        return Math.hypot(q.x - b.x, q.z - b.z) < f.largo * b.escala * 0.5 + 0.28 && Math.abs(dy) < f.alto * b.escala * 0.6 + 0.3;
      });
      const suelo = this.solido.apoyo(q.x, q.z, q.y + 0.5);
      if (!a && q.y > suelo && q.t < 4) continue;
      this.proyectiles.splice(i, 1);
      let roto = false;
      if (a) {
        const fuerza = this.mochila.cat.golpe(q.o) * def.lanzable!.dano;
        this.acertar(a, fuerza, q);
        q.o.desgaste += this.mochila.cat.gastoPorGolpe(q.o) * 4;
        roto = q.o.desgaste >= 1;
        if (roto) this.emitir({ tipo: 'rompe', objeto: q.o });
      } else this.emitir({ tipo: 'falla', x: q.x, y: suelo, z: q.z });
      if (!roto) this.dejarEn(q.o, q.x, q.z);
    }
  }
  private dejarEn: (o: Objeto, x: number, z: number) => void = () => {};

  private lanzar(o: Objeto, a: Animal): void {
    const e = this.p.e;
    const def = this.mochila.cat.objetos.get(o.def)!;
    this.mochila.sacar(claveDe(o), 1);
    const y0 = e.y + 1.05;
    const d0 = Math.hypot(a.x - e.x, a.z - e.z);
    // Apunta a donde va a estar.
    const t = Math.max(0.12, d0 / VUELO);
    const ax = a.x + Math.sin(a.rumbo) * a.vel * t, az = a.z + Math.cos(a.rumbo) * a.vel * t;
    const d = Math.hypot(ax - e.x, az - e.z) || 1;
    // Corriendo y de lejos se falla más; quieto y agachado, casi nunca.
    const mal = (d / def.lanzable!.alcance) * (0.012 + Math.hypot(e.vx, e.vz) * 0.011) * (e.agachado ? 0.4 : 1);
    const g = Math.atan2(ax - e.x, az - e.z) + (this.azar() - 0.5) * 2 * mal;
    const tv = d / VUELO;
    const y1 = a.y + a.def.forma.alto * a.escala * 0.75;
    this.proyectiles.push({
      o, x: e.x + Math.sin(g) * 0.4, y: y0, z: e.z + Math.cos(g) * 0.4, t: 0,
      vx: Math.sin(g) * VUELO, vz: Math.cos(g) * VUELO, vy: (y1 - y0) / tv + (CAE * tv) / 2 + (this.azar() - 0.5) * mal * 10,
    });
  }

  private acertar(a: Animal, dano: number, desde: { x: number; y: number; z: number }): void {
    const muerto = this.fauna.herir(a, dano, this.p.e);
    this.emitir({ tipo: 'animal', animal: a, que: muerto ? 'muere' : 'herido', x: desde.x, y: desde.y, z: desde.z });
  }

  // ── Lo que se puede hacer con lo que hay delante ──
  acciones(faena: Faena): Accion[] {
    this.dejarEn = (o, x, z) => faena.dejarEn(o, x, z);
    const e = this.p.e;
    const r: Accion[] = [];
    if (this.caido) return r;
    const { cat } = this.mochila;
    const mano = this.mochila.enMano;
    const def = mano && cat.objetos.get(mano.def);
    const enSuelo = e.modo === 'suelo' || e.modo === 'descansar';

    if (enSuelo) {
      // Cazar: de cerca se clava, de lejos se lanza.
      let cerca: { a: Animal; n: number } | undefined, lejos: { a: Animal; n: number } | undefined;
      for (const a of this.fauna.vivos) {
        const d = Math.hypot(a.x - e.x, a.z - e.z) - a.def.forma.largo * a.escala * 0.4;
        const g = desvio(e.x, e.z, e.rumbo, a.x, a.z);
        if (Math.abs(a.y - e.y) > 6) continue;
        if (a.estado === 'muerto') {
          if (d < 1.7) r.push(this.despiezar(a, faena));
          continue;
        }
        const n = d + g * 4;
        if (d < (def?.lanzable && def.lanzable.alcance > 15 ? 2.4 : 1.8) && g < 1.9 && (!cerca || n < cerca.n)) cerca = { a, n };
        else if (def?.lanzable && d < def.lanzable.alcance && g < 0.75 && (!lejos || n < lejos.n)) lejos = { a, n };
      }
      if (cerca) {
        const a = cerca.a;
        const punta = mano && cat.eficacia(mano, 'clavar') > 0.5;
        r.push({
          tipo: 'accion', verbo: punta ? 'Clavar' : 'Golpear', icono: 'golpear', gesto: 'golpe', grande: true, nota: -3, punto: a, hacer: () => {
            e.energia = Math.max(0, e.energia - 4);
            if (Math.hypot(a.x - e.x, a.z - e.z) > 3.4 || a.estado === 'muerto') return;
            const m = this.mochila.enMano;
            this.acertar(a, m ? Math.max(PUNOS, cat.golpe(m) * 11) : PUNOS, { x: a.x, y: a.y + a.def.forma.alto, z: a.z });
            const roto = this.mochila.gastar();
            if (roto) this.emitir({ tipo: 'rompe', objeto: roto });
          },
        });
      } else if (lejos && mano) {
        const a = lejos.a;
        r.push({
          tipo: 'accion', verbo: 'Lanzar', icono: 'lanzar', gesto: 'lanzar', grande: true, nota: def!.lanzable!.alcance > 15 ? -2 : 6, punto: a,
          hacer: () => { const m = this.mochila.enMano; if (m) { this.lanzar(m, a); this.emitir({ tipo: 'lanza' }); } },
        });
      }
      this.junto(r, faena);
      if (mano) this.pescar(r, mano, faena);
      const [caja] = this.lugares.guardar(e.x, e.z, e.y, 2.3);
      if (caja) r.push({ tipo: 'accion', verbo: `Abrir ${caja.tipo}`, icono: 'guardar', gesto: 'coger', nota: 0.4, punto: caja, hacer: () => this.emitir({ tipo: 'abre', lugar: caja }) });
    }

    // Agua: a los pies, o un paso más allá.
    const odre = this.mochila.inv.carga.find((o) => cat.objetos.get(o.def)!.bebida && o.desgaste > 0.01);
    const moja = (x: number, z: number) => this.solido.agua(x, z, this.ag).nivel > this.solido.apoyo(x, z, e.y) + 0.06;
    if ((enSuelo || e.modo === 'nadar') && (this.p.profundidad > 0.06 || moja(e.x + Math.sin(e.rumbo) * 1.4, e.z + Math.cos(e.rumbo) * 1.4))) {
      const sed = 100 - this.cuerpo.e.agua, amarga = this.solido.agua(e.x + Math.sin(e.rumbo) * 1.4, e.z + Math.cos(e.rumbo) * 1.4, this.ag).salada;
      if (amarga) r.push({ tipo: 'accion', verbo: 'Probar el agua', icono: 'agua', gesto: 'coger', nota: 3, hacer: () => this.emitir({ tipo: 'aviso', texto: 'Está salada. Da más sed de la que quita: busca un río.' }) });
      else if (sed > 4) r.push({ tipo: 'accion', verbo: 'Beber', icono: 'agua', gesto: 'coger', nota: sed > 35 ? -1 : 3, hacer: () => { this.cuerpo.beber(40); this.emitir({ tipo: 'bebe' }); } });
      if (odre && !amarga) r.push({ tipo: 'accion', verbo: 'Llenar odre', icono: 'agua', gesto: 'coger', nota: 0.5, hacer: () => {
        for (const o of this.mochila.inv.carga) if (cat.objetos.get(o.def)!.bebida) o.desgaste = 0;
        this.emitir({ tipo: 'bebe' });
      } });
    }
    if (def?.bebida && mano!.desgaste < 0.99) r.push({
      tipo: 'accion', verbo: 'Beber', icono: 'agua', gesto: 'comer', grande: true, nota: -1, hacer: () => this.beberDe(mano!),
    });
    return r;
  }

  beberDe(o: Objeto): void {
    const b = this.mochila.cat.objetos.get(o.def)!.bebida;
    if (!b || o.desgaste > 0.99) return;
    o.desgaste = Math.min(1, o.desgaste + 1 / b.tragos);
    this.cuerpo.beber(b.agua);
    this.emitir({ tipo: 'bebe' });
  }

  private despiezar(a: Animal, faena: Faena): Accion {
    const nombre = a.def.nombre.toLowerCase();
    return {
      tipo: 'accion', verbo: `Despiezar ${nombre}`, icono: 'cortar', gesto: 'fabricar', nota: -2, punto: a,
      falta: faena.herramienta('cortar') ? undefined : 'Con las manos no puedes abrir la piel. Hace falta algo con filo: talla una lasca.',
      hacer: () => {
        if (!this.fauna.vivos.includes(a)) return;
        this.fauna.quitar(a);
        const saca: Objeto[] = [];
        for (const d of a.def.da) {
          const n = Math.round(d.min + (d.max - d.min) * this.azar());
          for (let i = 0; i < n; i++) saca.push(this.mochila.cat.simple(d.objeto, d.material));
        }
        this.taller.visto(`despiece:${a.def.id}`);
        faena.recibir(saca);
      },
    };
  }

  /** Lo que ofrece un fuego o un sitio para dormir. */
  private junto(r: Accion[], faena: Faena): void {
    const e = this.p.e;
    const l = this.lugares.cerca('hoguera', e.x, e.z, 2.6, e.y);
    const { cat, inv } = this.mochila;
    if (l) {
      const arde = this.lugares.arde(l);
      const cruda = inv.carga.filter((o) => this.epoca.tecnicas.some((t) => t.cerca === 'hoguera' && t.piezas.length === 1 && t.piezas[0].cuantos === 1 && t.piezas[0].objeto === o.def));
      if (arde && cruda.length) {
        const n = Math.min(6, cruda.filter((o) => o.def === cruda[0].def).length);
        const t = this.epoca.tecnicas.find((q) => q.cerca === 'hoguera' && q.piezas[0].objeto === cruda[0].def)!;
        r.push({
          tipo: 'accion', verbo: `${t.verbo} ${cat.objetos.get(cruda[0].def)!.nombre.split(' ')[0].toLowerCase()} (${n})`, icono: 'fuego', gesto: 'fabricar', nota: -2.5, punto: l,
          hacer: () => {
            const hecho: Objeto[] = [];
            let nueva = false;
            for (let i = 0; i < n; i++) {
              const s = this.taller.intentar(t, this.taller.sugerir(t), true);
              if (s) { hecho.push(...s.objetos); nueva ||= s.nueva; }
            }
            if (hecho.length) faena.recibir(hecho);
            if (nueva) this.emitir({ tipo: 'descubre', texto: t.porque });
          },
        });
      }
      const quema = (o: Objeto) => cat.objetos.get(o.def)!.combustible ?? 0;
      const lena = inv.carga.filter((o) => quema(o)).sort((a, b) => quema(b) - quema(a))[0];
      const brasas = l.hasta + BRASAS > this.reloj.dias;
      const sobra = l.hasta - this.reloj.dias < FUEGO_MAX - 0.1;
      if (arde ? lena && sobra : true) r.push({
        tipo: 'accion', verbo: arde ? 'Echar leña' : 'Reavivar', icono: 'fuego', gesto: 'coger', nota: arde ? 1 : -1, punto: l,
        falta: !lena ? 'Necesitas ramas o leña para el fuego.' : !arde && !brasas && !inv.carga.some((o) => cat.objetos.get(o.def)!.prende) ? 'Ya no quedan brasas. Hacen falta los palos de hacer fuego.' : undefined,
        hacer: () => {
          if (!lena) return;
          this.mochila.sacar(claveDe(lena), 1);
          l.hasta = Math.min(this.reloj.dias + FUEGO_MAX, Math.max(l.hasta, this.reloj.dias) + quema(lena));
          this.refugio = { x: e.x, z: e.z };
          this.emitir({ tipo: 'monta', lugar: 'hoguera' });
        },
      });
    }
    if (this.puedeDormir()) r.push({ tipo: 'accion', verbo: 'Dormir', icono: 'dormir', gesto: 'coger', nota: 0, hacer: () => this.emitir({ tipo: 'duerme' }) });
  }

  /** Nombre del lugar cercano que hace falta para una técnica, o null si ya se está al lado. */
  faltaLugar(t: { cerca?: Lugar['tipo'] }): string | null {
    if (!t.cerca) return null;
    const e = this.p.e;
    const l = this.lugares.cerca(t.cerca, e.x, e.z, 3.2, e.y);
    return l && (t.cerca !== 'hoguera' || this.lugares.arde(l)) ? null : LUGARES[t.cerca].nombre.toLowerCase();
  }
}
