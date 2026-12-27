import type { AsuntoDef, InventoDef, RespuestaDef } from '../datos/tipos';
import type { Animal } from '../fauna';
import { destreza, practicar } from './caracter';
import type { Persona } from './persona';
import { COMIDA, type Tribu } from './tribu';

export interface AsuntosGuardados {
  /** Segundos de juego hasta la próxima pregunta que no corra prisa. */
  falta: number;
  /** Último día en que salió cada una. */
  dia: Record<string, number>;
  /** Heridas sin curar que pueden dar fiebre: quién y qué día. */
  fiebres: { id: string; dia: number }[];
  /** Cuántas se han contestado. */
  contestadas: number;
}
export const asuntosNuevos = (): AsuntosGuardados => ({ falta: 55, dia: {}, fiebres: [], contestadas: 0 });

/** Una pregunta abierta: quién la hace, sobre quién y qué se puede contestar. */
export interface Asunto {
  def: AsuntoDef;
  quien: Persona;
  otro?: Persona;
  uno?: Persona;
  objeto?: string;
  fiera?: Animal;
  /** Lo que proponen probar. */
  inventos?: InventoDef[];
  dice: string;
  respuestas: (RespuestaDef & { nombre: string; detalle: string })[];
}

/** Segundos entre dos preguntas de las que cambian algo: unas cada cinco minutos. */
const CADA = 290;
/** Lo que se espera antes de otra urgente. */
const RESPIRO = 75;
/** Días que tarda en poder repetirse. */
const DESCANSO: Record<string, number> = { invento: 0.9, voz: 1e9, herida: 0.15, fiebre: 1, fiera: 0.9, lena: 0.9, hambre: 1.2, pelea: 1.8, perdido: 3, idea: 0.8, crecer: 4 };

/** Lo que la tribu te pregunta. Todo sale de algo que pasa de verdad en el campamento. */
export class Asuntos {
  abierto: Asunto | null = null;
  alPreguntar: (a: Asunto) => void = () => {};
  /** Va al diario. */
  alApuntar: (texto: string) => void = () => {};
  private heridas: Persona[] = [];
  private desde = 60;
  private mira = 0;

  constructor(private t: Tribu, readonly g: AsuntosGuardados) {}

  private get dia(): number { return this.t.w.reloj.dias; }
  private def(id: string): AsuntoDef { return this.t.w.epoca.trato.asuntos.find((a) => a.id === id)!; }
  private puede(id: string): boolean { return this.dia - (this.g.dia[id] ?? -1e9) >= DESCANSO[id]; }
  private una<T>(l: T[]): T | undefined { return l[Math.floor(this.t.w.azar() * l.length)]; }
  private presentes(): Persona[] {
    const c = this.t.campamento;
    return this.t.personas.filter((p) => !p.viaje && p !== this.t.dentro && Math.hypot(p.e.x - c.x, p.e.z - c.z) < 120);
  }
  /** Quien habla: alguien mayor que esté despierto y, si puede ser, quien más se fía. */
  private voz(menos: (Persona | undefined)[] = [], cerca?: { x: number; z: number }): Persona | undefined {
    return this.presentes().filter((p) => !p.menor && !menos.includes(p) && p.cuerpo.salud > 30 && p.tarea?.que !== 'huir')
      .sort((a, b) => Number(a.dormida) - Number(b.dormida) || (cerca ? Math.hypot(a.e.x - cerca.x, a.e.z - cerca.z) - Math.hypot(b.e.x - cerca.x, b.e.z - cerca.z) : b.fe - a.fe))[0];
  }

  /** Han herido a alguien. */
  herido(p: Persona): void {
    if (!this.heridas.includes(p)) this.heridas.push(p);
  }

  private nombres(a: { quien: Persona; otro?: Persona; uno?: Persona; objeto?: string; fiera?: Animal; inventos?: InventoDef[] }): (s: string) => string {
    const o = this.t.w.epoca.trato.pedir.find((q) => q.objeto === a.objeto);
    const r: Record<string, string> = {
      quien: a.quien.def.nombre, otro: a.otro?.def.nombre ?? '', uno: a.uno?.def.nombre ?? '', idea: (o?.para ?? '').toLowerCase(),
      fiera: a.fiera ? `Es un ${a.fiera.def.nombre.toLowerCase()}` : '', rastrea: this.rastreador([a.quien, a.otro])?.def.nombre ?? a.quien.def.nombre,
    };
    const [i, j] = a.inventos ?? [];
    if (i) Object.assign(r, { idea: i.idea, un: i.un, plan: `Probad con ${i.un}`, pide: this.t.ingenio.detalle(i.id) });
    if (j) Object.assign(r, { un2: j.un, plan2: `Mejor ${j.un}`, pide2: this.t.ingenio.detalle(j.id) });
    return (s) => s.replace(/\{(\w+)\}/g, (_, k: string) => (k === 'cosa' ? o?.un ?? '' : r[k] ?? ''));
  }
  private rastreador(menos: (Persona | undefined)[] = []): Persona | undefined {
    return this.presentes().filter((p) => !p.menor && !menos.includes(p) && p.cuerpo.salud > 40).sort((a, b) => destreza(b, 'rastrear') - destreza(a, 'rastrear'))[0];
  }

  private preguntar(id: string, d: { quien?: Persona; otro?: Persona; uno?: Persona; objeto?: string; fiera?: Animal; inventos?: InventoDef[] }): boolean {
    if (!d.quien) return false;
    const def = this.def(id), a = { ...d, quien: d.quien }, n = this.nombres(a);
    const s = n(this.una(def.dice)!);
    let respuestas = def.respuestas.map((r) => ({ ...r, nombre: n(r.nombre), detalle: n(r.detalle) }));
    // Lo que no se puede hacer no se ofrece.
    if (id === 'herida' && this.t.hay('fibra') < 2) respuestas = respuestas.filter((r) => r.id !== 'lavar');
    if (id === 'fiera' && this.t.hay('rama') < 5) respuestas = respuestas.filter((r) => r.id !== 'fuego');
    if (id === 'lena' && !this.vieja()) respuestas = respuestas.filter((r) => r.id !== 'mangos');
    if (id === 'invento' && (d.inventos?.length ?? 0) < 2) respuestas = respuestas.filter((r) => r.id !== 'otra');
    // Quien habla se pone en pie; si dormía, se acaba de despertar.
    if (d.quien.dormida || d.quien.tarea?.que === 'dormir') this.t.liberar(d.quien);
    this.g.dia[id] = Math.round(this.dia * 100) / 100;
    this.abierto = { ...a, def, dice: s.charAt(0).toUpperCase() + s.slice(1), respuestas };
    if (def.urge) this.desde = 0; else { this.g.falta = CADA * (0.85 + this.t.w.azar() * 0.4); this.desde = 0; }
    this.alPreguntar(this.abierto);
    return true;
  }

  /** `dt`: segundos de juego. No se pregunta nada con otra ventana abierta. */
  paso(dt: number, ocupado = false, distraido = false): void {
    this.g.falta = Math.max(0, this.g.falta - dt);
    this.desde += dt;
    this.mira -= dt;
    if (this.abierto || ocupado || this.mira > 0) return;
    this.mira = 1.5;
    this.fiebre();
    if (this.desde < RESPIRO) return;
    if (this.urgente()) return;
    // Lo que no corre prisa no corta a quien está eligiendo algo.
    if (this.g.falta <= 0 && !distraido) this.tranquilo();
  }

  // ── Qué está pasando ──
  private vieja() {
    const c = this.t.w.catalogo;
    return this.t.util((o) => (c.objetos.get(o.def)!.piezas.some((p) => p.rol === 'mango') ? 0.1 + o.desgaste : 0));
  }
  private fiebre(): void {
    for (let i = this.g.fiebres.length - 1; i >= 0; i--) {
      const f = this.g.fiebres[i], p = this.t.personas.find((q) => q.def.id === f.id);
      if (!p || (p.cuerpo.salud > 90 && this.dia - f.dia > 1.5)) this.g.fiebres.splice(i, 1);
    }
  }
  private urgente(): boolean {
    const { t } = this, { reloj } = t.w, c = t.campamento;
    const h = this.heridas.shift();
    if (h && t.personas.includes(h) && !h.viaje && h.cuerpo.salud < 82 && this.puede('herida')) return this.preguntar('herida', { quien: this.voz([h], h.e), otro: h });
    const f = this.g.fiebres.find((q) => this.dia - q.dia > 0.3);
    if (f && this.puede('fiebre')) {
      const p = t.personas.find((q) => q.def.id === f.id)!;
      this.g.fiebres.splice(this.g.fiebres.indexOf(f), 1);
      if (!p.viaje) { p.cuerpo.salud = Math.min(p.cuerpo.salud, 48); return this.preguntar('fiebre', { quien: this.voz([p]), otro: p }); }
    }
    const fiera = this.puede('fiera') ? t.w.animales().find((a) => a.estado !== 'muerto' && a.def.caracter !== 'huye' && (a.def.enfado ?? 0) > 0 && Math.hypot(a.x - c.x, a.z - c.z) < (t.esNoche ? 55 : 34)) : undefined;
    if (fiera) return this.preguntar('fiera', { quien: this.voz([], fiera), fiera });
    const l = t.hoguera;
    if (l && (reloj.hora > 18 || reloj.hora < 5) && l.hasta - reloj.dias < 0.05 && t.hay('rama') < 4 && this.puede('lena')) return this.preguntar('lena', { quien: this.voz() });
    if (!t.esNoche && t.raciones() < t.personas.length * COMIDA * 0.45 && this.dia > 0.9 && this.puede('hambre')) return this.preguntar('hambre', { quien: this.voz() });
    // Una criatura que se aleja: primero se va, y al echarla en falta preguntan.
    const falta = t.personas.find((p) => p.tarea?.que === 'perderse');
    if (falta && Math.hypot(falta.e.x - c.x, falta.e.z - c.z) > 42 && this.puede('perdido')) return this.preguntar('perdido', { quien: this.voz([falta]), otro: falta });
    return false;
  }
  private tranquilo(): void {
    const { t } = this;
    if (t.esNoche || t.fiesta > this.dia) return;
    if (this.puede('voz')) { this.preguntar('voz', { quien: this.voz() }); return; }
    // Una idea para arreglar algo que aprieta va antes que lo demás.
    const q = this.puede('invento') ? t.ingenio.propuesta() : null;
    if (q) { this.preguntar('invento', { quien: q.quien, inventos: q.inventos }); return; }
    const van: (() => boolean)[] = [];
    const mayores = this.presentes().filter((p) => !p.menor), crios = this.presentes().filter((p) => p.menor);
    const terca = mayores.filter((p) => p.caracter.terco >= 0.4);
    const util = t.w.epoca.trato.pedir.find((q) => t.almacenes.some((l) => l.guarda!.some((o) => o.def === q.objeto)) && ['hacha', 'cuchillo', 'lanza', 'cesta', 'sedal'].includes(q.objeto));
    if (this.puede('pelea') && util && terca.length && mayores.length > 2) van.push(() => { const uno = this.una(terca)!, otro = this.una(mayores.filter((p) => p !== uno))!; return this.preguntar('pelea', { quien: this.voz([uno, otro]), uno, otro, objeto: util.objeto }); });
    const ideas = t.pedidos.descubiertas().filter((q) => !t.hechas.has(t.pedidos.tecnica(q.objeto)!.id) && !t.pedidos.lista.some((p) => p.tecnica === t.pedidos.tecnica(q.objeto)!.id) && !t.pedidos.pega(q.objeto));
    if (this.puede('idea') && ideas.length) van.push(() => { const o = this.una(ideas)!; return this.preguntar('idea', { quien: t.pedidos.maestro(o.objeto), objeto: o.objeto }); });
    const mayor = crios.filter((p) => p.anios >= 10)[0];
    if (this.puede('crecer') && mayor && this.dia > 1.5) van.push(() => this.preguntar('crecer', { quien: mayor, uno: this.una(mayores) }));
    if (this.puede('perdido') && crios.length && t.w.reloj.hora < 16.5 && this.dia > 0.6) van.push(() => this.alejar(this.una(crios)!));
    this.una(van)?.();
  }
  /** Se va siguiendo una mariposa, y se pierde de verdad. */
  private alejar(p: Persona): boolean {
    const { t } = this, c = t.campamento;
    for (let i = 0; i < 10; i++) {
      const g = t.w.azar() * 6.28, r = 56 + t.w.azar() * 18, q = { x: c.x + Math.sin(g) * r, z: c.z + Math.cos(g) * r };
      if (t.hondo(q.x, q.z) > -0.1 || !t.seLlega(c, q)) continue;
      t.empezar(p, { que: 'perderse', ...q, cerca: 1.5, dura: 210, prisa: true, porque: 'Iba detrás de una liebre' });
      this.g.falta = CADA;
      return true;
    }
    return false;
  }

  // ── Contestar ──
  /** Devuelve lo que pasa, para contarlo. `null`: no se ha contestado. */
  responder(id: string | null): string {
    const a = this.abierto;
    if (!a) return '';
    this.abierto = null;
    const { t } = this, dia = Math.floor(this.dia) + 1, n = this.nombres(a), r = a.respuestas.find((q) => q.id === id);
    const gente = this.presentes();
    const todos = (k: number, menos: (Persona | undefined)[] = []) => { for (const p of gente) if (!menos.includes(p)) p.fiarse(k); };
    let final = n(r?.luego ?? a.def.callado);
    if (!r) {
      a.quien.fiarse(-3);
      a.otro?.fiarse(-2);
      this.callar(a);
      return final;
    }
    this.g.contestadas++;
    const { quien, otro, uno } = a;
    /** Cuánto le ha gustado a quien más le toca. */
    let gusto = 1;
    switch (`${a.def.id}.${r.id}`) {
      case 'voz.ayuda': todos(4); break;
      case 'voz.siempre': for (const p of gente) p.fiarse(p.caracter.miedo > 0.3 ? -2 : p.anios < 25 ? 7 : 3); break;
      case 'voz.vosotros': for (const p of gente) p.fiarse(p.caracter.terco >= 0.4 ? 8 : 1); break;

      case 'herida.lavar': t.sacar((o) => t.esDe(o, 'fibra'), 2); otro!.cuerpo.salud = Math.min(100, otro!.cuerpo.salud + 28); otro!.fiarse(8); quien.fiarse(3); this.cama(otro!, 40); break;
      case 'herida.quemar': otro!.cuerpo.salud = Math.min(100, otro!.cuerpo.salud + 16); otro!.cansancio = Math.min(100, otro!.cansancio + 25); otro!.fiarse(otro!.caracter.id === 'valiente' ? 5 : -4); quien.fiarse(1); otro!.decir('¡Aaah!', 5); gusto = otro!.caracter.id === 'valiente' ? 1 : -1; this.cama(otro!, 40); break;
      case 'herida.reposo': if (t.w.azar() < 0.65) this.g.fiebres.push({ id: otro!.def.id, dia: Math.round(this.dia * 100) / 100 }); otro!.fiarse(-2); gusto = -1; this.cama(otro!, 80); break;

      case 'fiebre.velar': t.empezar(quien, { que: 'velar', x: otro!.e.x + 0.9, z: otro!.e.z, cerca: 1.4, dura: 45, prisa: true, pedida: true, con: otro!.def.id, nombre: otro!.def.nombre, porque: 'Se lo has pedido' }); otro!.fiarse(9); quien.fiarse(2); this.cama(otro!, 90); break;
      case 'fiebre.solo': otro!.cuerpo.salud = Math.max(22, otro!.cuerpo.salud - 16); otro!.fiarse(-10); quien.fiarse(-4); gusto = -1; this.cama(otro!, 110); if (!otro!.def.tu && t.w.azar() < 0.5) { otro!.achaque = { de: 'fiebre', dia: this.dia, fin: this.dia + 1.2 }; t.liberar(otro!); final += ' Respira mal. Esto puede acabar muy mal.'; } break;

      case 'fiera.fuego': t.avivar(5); this.fuera(a.fiera); todos(3); break;
      case 'fiera.gritar':
        for (const p of gente) p.decir('¡Fuera de aquí!', 4);
        if (t.w.azar() < 0.72) { this.fuera(a.fiera); todos(4); final += ' La sombra da media vuelta.'; }
        else { const p = this.una(gente.filter((q) => !q.menor))!; p.cuerpo.salud = Math.max(25, p.cuerpo.salud - 26); this.fuera(a.fiera); this.herido(p); todos(-2); gusto = -1; final += ` No basta: antes de irse hiere a ${p.def.nombre}.`; }
        break;
      case 'fiera.callar': {
        const n0 = t.gastar(8);
        this.fuera(a.fiera);
        if (n0 && t.w.azar() < 0.6) { todos(-1); gusto = -1; final += ' Al rato se oye arrastrar algo: se ha llevado comida.'; } else final += ' Olisquea y se marcha.';
        break;
      }

      case 'lena.salir': { const l = t.hoguera!; let k = 0; for (const p of gente.filter((q) => !q.menor).sort((p, q) => p.caracter.miedo - q.caracter.miedo)) if (k < 2 && t.encargar(p, { que: 'fuego', x: l.x, z: l.z, verbo: 'Cuidar el fuego' }, k, 2, 'suyo')) { p.fiarse(p.caracter.miedo > 0.3 ? -3 : 2); k++; } if (!k) { final = 'Miran a la oscuridad y nadie encuentra leña cerca. Se juntan y aguantan.'; this.frio(); gusto = -1; } break; }
      case 'lena.mangos': { const u = this.vieja(); if (u) { u.l.guarda!.splice(u.l.guarda!.indexOf(u.o), 1); t.arder(0.22); } todos(1); break; }
      case 'lena.frio': this.frio(); gusto = -1; break;

      case 'hambre.pequenos': t.gastar(4); for (const p of gente) { if (p.menor) { p.cuerpo.comida = 90; p.fiarse(5); } else { p.cansancio = Math.min(100, p.cansancio + 12); p.fiarse(p.caracter.id === 'cabezota' ? -1 : 2); } } break;
      case 'hambre.iguales': t.gastar(gente.length); for (const p of gente) p.cuerpo.comida = Math.min(100, p.cuerpo.comida + 14); todos(1); break;
      case 'hambre.todos': for (const p of gente) if (t.disponible(p)) t.buscar(p, 'comida', 'Has pedido que todos busquen comida'); todos(2); break;

      case 'pelea.uno': uno!.fiarse(8); otro!.fiarse(-8); break;
      case 'pelea.otro': otro!.fiarse(8); uno!.fiarse(-8); break;
      case 'pelea.ambos': for (const p of [uno!, otro!]) p.fiarse(p.caracter.id === 'cabezota' ? -4 : 3); quien.fiarse(3); break;

      case 'perdido.buscar': { const p = this.rastreador([quien, otro]) ?? quien; t.empezar(p, { que: 'buscar', x: otro!.e.x, z: otro!.e.z, cerca: 2.6, dura: 1, prisa: true, pedida: true, con: otro!.def.id, nombre: otro!.def.nombre, porque: 'Se lo has pedido' }); quien.fiarse(7); otro!.fiarse(8); break; }
      case 'perdido.llamar': if (t.w.azar() < 0.6) { this.aCasa(otro!); final += ' Al rato se oye una voz que contesta.'; quien.fiarse(4); } else { final += ' No contesta nadie. Habrá que esperar.'; quien.fiarse(-3); gusto = -1; } break;
      case 'perdido.esperar': quien.fiarse(-12); otro!.fiarse(-6); gusto = -1; break;

      case 'idea.prueba': case 'idea.ensena': {
        const p = t.pedidos.pedir(a.objeto!, undefined, quien);
        if (typeof p === 'string') final = p;
        quien.fiarse(6);
        if (r.id === 'ensena') { quien.fiarse(1); for (const q of gente.filter((x) => x !== quien && !x.menor).sort((x, y) => destreza(x, 'manos') - destreza(y, 'manos')).slice(0, 2)) { practicar(q, 'manos', 5); if (t.disponible(q)) t.empezar(q, { que: 'charlar', x: quien.e.x + 1.2, z: quien.e.z + 0.6, cerca: 1, dura: 45, prisa: false, con: quien.def.id, nombre: quien.def.nombre, porque: 'Quiere aprender cómo se hace' }); } }
        break;
      }
      case 'idea.ahora-no': quien.fiarse(-3); gusto = -1; break;

      case 'invento.si': case 'invento.otra': {
        const i = a.inventos![r.id === 'si' ? 0 : 1], no = t.ingenio.emprender(i.id, quien);
        if (no) final = no;
        quien.fiarse(r.id === 'si' ? 6 : 2);
        break;
      }
      case 'invento.no': t.ingenio.aplazar(a.inventos!.map((i) => i.id)); quien.fiarse(-3); gusto = -1; break;

      case 'crecer.si': quien.mayor = true; quien.fiarse(12); practicar(quien, uno!.def.suele === 'comida' ? 'cazar' : uno!.def.suele === 'rama' ? 'talar' : uno!.def.suele === 'piedra' ? 'piedra' : 'manos', 8); uno!.fiarse(2); break;
      case 'crecer.poco': quien.fiarse(3); practicar(quien, 'manos', 5); break;
      case 'crecer.no': quien.fiarse(-7); gusto = -1; break;
    }
    const rec = n(r.recuerdo);
    if (a.def.id === 'pelea') { uno!.acordarse(dia, rec, r.id === 'uno' ? 1 : r.id === 'otro' ? -1 : 1); otro!.acordarse(dia, rec, r.id === 'otro' ? 1 : r.id === 'uno' ? -1 : 1); }
    else for (const p of new Set([quien, otro])) p?.acordarse(dia, rec, gusto);
    this.alApuntar(rec);
    return final;
  }
  /** Si nadie contesta, las cosas siguen su curso. */
  private callar(a: Asunto): void {
    if (a.def.id === 'herida') { if (this.t.w.azar() < 0.5) this.g.fiebres.push({ id: a.otro!.def.id, dia: Math.round(this.dia * 100) / 100 }); this.cama(a.otro!, 60); }
    if (a.def.id === 'fiera') { this.fuera(a.fiera); this.t.gastar(4); }
    if (a.def.id === 'lena') this.frio();
    if (a.def.id === 'perdido') { const p = this.rastreador([a.otro]); if (p) this.t.empezar(p, { que: 'buscar', x: a.otro!.e.x, z: a.otro!.e.z, cerca: 2.6, dura: 1, prisa: true, con: a.otro!.def.id, nombre: a.otro!.def.nombre, porque: 'Nadie decía nada' }); }
  }
  private cama(p: Persona, dura: number): void {
    if (p.viaje || p === this.t.dentro) return;
    this.t.empezar(p, { que: 'descansar', ...this.t.asiento(p), cerca: 0.8, dura, prisa: false, porque: 'Se recupera' });
  }
  private frio(): void {
    for (const p of this.presentes()) { p.cansancio = Math.min(100, p.cansancio + 18); p.fiarse(-1); }
  }
  private aCasa(p: Persona): void {
    const c = this.t.campamento;
    this.t.empezar(p, { que: 'ir', x: c.x + 2, z: c.z + 2, cerca: 2.5, dura: 2, prisa: true, porque: 'Ha oído que le llaman' });
  }
  private fuera(a?: Animal): void {
    if (!a) return;
    const c = this.t.campamento;
    // Se va también la manada.
    for (const b of this.t.w.animales()) if (b.def === a.def && b.estado !== 'muerto' && Math.hypot(b.x - a.x, b.z - a.z) < 45) this.t.w.espantar?.(b, c);
  }
}
