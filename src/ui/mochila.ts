import type { Juego } from '../juego';
import type { AnimalDef, Ficha, TareaDef, MaterialDef, Objeto, Para, PezDef, PlantaDef, RolTecnica, TecnicaDef, Uso } from '../sim/datos/tipos';
import { Guia } from '../sim/guia';
import { LUGARES } from '../sim/lugares';
import { Deposito } from '../sim/objetos/deposito';
import { claveDe, masaDe, type Monton } from '../sim/objetos/mochila';
import type { Eleccion, Resultado } from '../sim/objetos/taller';
import { GUIA, iconoAnimal, iconoPez, iconoLugar, PARAS, iconoObjeto, siluetaForma, trazo, VITALES } from './iconos';

export type Hoja = 'guia' | 'cosas' | 'taller' | 'cuaderno' | 'guardar';

const crear = <K extends keyof HTMLElementTagNameMap>(t: K, clase = '', texto = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(t);
  if (clase) e.className = clase;
  if (texto) e.textContent = texto;
  return e;
};
const coma = (n: number, d = 1) => n.toFixed(d).replace('.', ',');
const kg = (n: number) => (n < 1 ? `${Math.round(n * 1000)} g` : `${coma(n)} kg`);
const USOS: Record<Uso, string> = { cortar: 'Cortar', picar: 'Picar piedra', clavar: 'Clavar' };
const CERTEZAS = { demostrado: 'Demostrado', probable: 'Probable', hipotesis: 'Hipótesis' };
const GRUPOS = { herramientas: 'Herramientas', comida: 'Comida', llevar: 'Para llevar y ponerse', materiales: 'Materiales' };
const ROLES = { cabeza: 'Cabeza', mango: 'Mango', atadura: 'Atadura', adhesivo: 'Pegamento', cuerpo: 'Material' };
const BIOMAS_NOMBRE: Record<string, string> = { valle: 'valle del río', bosque: 'bosque', estepa: 'estepa', marisma: 'marisma', colinas: 'colinas', montana: 'montaña', desierto: 'desierto', costa: 'costa', cedros: 'bosque de cedros', meseta: 'meseta fría' };
const mucho = (v: number) => (v >= 30 ? 'Muchísimo' : v >= 15 ? 'Bastante' : v >= 6 ? 'Un poco' : v > 0 ? 'Casi nada' : 'Nada');

/** Panel con sus hojas: qué toca, lo que se lleva, lo que se puede fabricar, lo aprendido y lo guardado aquí al lado. */
export class MochilaUI {
  hoja: Hoja = 'cosas';
  private elegida: string | null = null;
  private tecnica: string | null = null;
  private apunte: string | null = null;
  private meta: string | null = null;
  private eleccion: Eleccion = {};
  private ultimo: { id: string; r: Resultado } | null = null;
  private vista = '';
  /** Lo que se enseña en la hoja de fabricar. */
  private filtro: 'ya' | Para = 'ya';
  private capitulo: string | null = null;
  private masAbierto = false;
  private monton = true;

  constructor(private juego: Juego, private caja: HTMLElement, private avisar: (t: string) => void, private alProbar: (r: Resultado) => void, private alTrabajar: () => void, private cerrar: () => void) {}

  get abierta(): boolean {
    return !this.caja.hidden;
  }

  abrir(hoja = this.hoja, tecnica?: string): void {
    if (hoja === 'guia' && (this.hoja !== 'guia' || !this.abierta)) this.meta = this.capitulo = null;
    this.hoja = hoja;
    this.ultimo = null;
    if (tecnica) { this.elegirTecnica(tecnica); if (this.filtro !== 'ya' && this.filtro !== this.juego.consejero.tecnica(tecnica).para) this.filtro = 'ya'; }
    this.caja.hidden = false;
    this.pintar();
  }

  private elegirTecnica(id: string): void {
    this.tecnica = id;
    this.eleccion = this.juego.taller.sugerir(this.juego.epoca.tecnicas.find((t) => t.id === id)!);
  }

  pintar(): void {
    if (!this.abierta) return;
    const cerca = this.deposito;
    if (this.hoja === 'guardar' && !cerca) this.hoja = 'cosas';
    this.caja.querySelector<HTMLElement>('[data-hoja=guardar]')!.hidden = !cerca;
    this.caja.querySelectorAll<HTMLElement>('[data-hoja]').forEach((b) => b.classList.toggle('activo', b.dataset.hoja === this.hoja));
    const lista = this.caja.querySelector('.lista') as HTMLElement;
    const ficha = this.caja.querySelector('.ficha') as HTMLElement;
    const baja = lista.scrollTop, bajaFicha = ficha.scrollTop;
    if (this.hoja === 'guia') this.pintarGuia(lista, ficha);
    else if (this.hoja === 'cosas') this.pintarCosas(lista, ficha);
    else if (this.hoja === 'taller') this.pintarTaller(lista, ficha);
    else if (this.hoja === 'guardar') this.pintarGuardar(lista, ficha, cerca!);
    else this.pintarCuaderno(lista, ficha);
    // Al elegir otra cosa la ficha empieza por arriba; si solo se refresca, se queda donde estaba.
    const vista = `${this.hoja}/${this.hoja === 'cosas' ? this.elegida : this.hoja === 'taller' ? this.tecnica : this.hoja === 'guia' ? this.meta : this.apunte}`;
    lista.scrollTop = this.vista.split('/')[0] === this.hoja ? baja : 0;
    ficha.scrollTop = this.vista === vista ? bajaFicha : 0;
    this.vista = vista;
  }

  /** Vuelve a salir donde estaba después de trabajar. */
  volver(): void {
    this.caja.hidden = false;
    this.pintar();
  }
  private get deposito(): Deposito | null {
    const { vida, personaje: { e }, mochila } = this.juego;
    const l = vida.lugares.guardar(e.x, e.z, e.y)[0];
    return l ? new Deposito(l, mochila) : null;
  }

  // ── Piezas comunes ──
  /** Cuánto cabe y cuánto hay, de lo que antes se vaya a llenar. */
  private carga(o: { kg: number; litros: number }, c: { kg: number; litros: number }): HTMLElement {
    const lleno = Math.max(o.kg / c.kg, o.litros / c.litros);
    const d = crear('div', 'carga');
    d.innerHTML = `<i style="transform:scaleX(${Math.min(1, lleno)})"></i><span>${o.kg / c.kg >= o.litros / c.litros ? `${coma(o.kg)} de ${coma(c.kg, 0)} kg` : `${coma(o.litros, 0)} de ${coma(c.litros, 0)} litros`}</span>`;
    d.classList.toggle('lleno', lleno > 0.92);
    return d;
  }
  /** Lo que se lee solo si se quiere. */
  private mas(ficha: HTMLElement, titulo = 'Saber más'): HTMLElement {
    const d = crear('details', 'mas');
    d.open = this.masAbierto;
    d.append(crear('summary', '', titulo));
    d.ontoggle = () => { this.masAbierto = d.open; };
    ficha.append(d);
    return d;
  }
  private seccion(caja: HTMLElement, titulo: string, ...dentro: (HTMLElement | string)[]): void {
    caja.append(crear('h4', '', titulo));
    for (const d of dentro) caja.append(typeof d === 'string' ? crear('p', 'menor', d) : d);
  }
  private filas(datos: [string, string, number?][]): HTMLElement {
    const d = crear('dl');
    for (const [n, v, barra] of datos) {
      const dd = crear('dd', '', v);
      if (barra !== undefined) {
        const i = crear('i');
        i.innerHTML = `<b style="width:${Math.round(Math.max(0.04, Math.min(1, barra)) * 100)}%"></b>`;
        dd.append(i);
      }
      d.append(crear('dt', '', n), dd);
    }
    return d;
  }
  private deVerdad(caja: HTMLElement, f: Ficha): void {
    const r = f.respaldo;
    const t = [`${r.epoca}, ${r.region}.`, r.nota ?? '', r.pendiente ? 'Sin fuente todavía: está pendiente de comprobar.' : ''].filter(Boolean).join(' ');
    const citas = r.fuentes.map((id) => this.juego.epoca.fuentes.find((x) => x.id === id)!).map((x) => `${x.autores} (${x.anio}). ${x.titulo}.`);
    const p = crear('p', 'menor');
    p.append(crear('span', `sello ${r.certeza}`, CERTEZAS[r.certeza]), ` ${t}`);
    this.seccion(caja, 'De verdad', p, ...citas.map((c) => crear('small', 'historia', c)));
  }
  /** Botones que llevan a la ficha de una técnica. */
  private fichasDeTecnica(ts: TecnicaDef[]): HTMLElement {
    const f = crear('div', 'fichitas');
    let ocultas = 0;
    for (const t of ts) {
      if (this.juego.taller.estado(t) === 'oculta') { ocultas++; continue; }
      const b = crear('button');
      b.innerHTML = this.iconoTecnica(t);
      b.append(crear('span', '', t.nombre));
      b.onclick = () => this.abrir('taller', t.id);
      f.append(b);
    }
    if (ocultas) f.append(crear('small', '', `y ${ocultas} más por descubrir`));
    return f;
  }
  private iconoTecnica(t: TecnicaDef): string {
    const { catalogo: cat } = this.juego;
    if (t.resultado.lugar) return iconoLugar(t.resultado.lugar);
    const d = cat.objetos.get(t.resultado.objeto!)!;
    return iconoObjeto({ def: d.id, desgaste: 0, piezas: d.piezas.map((p) => ({ rol: p.rol, material: p.materiales[0], masaKg: 0 })) }, cat);
  }

  // ── La guía ──
  private pintarGuia(lista: HTMLElement, ficha: HTMLElement): void {
    const { consejero: k } = this.juego;
    const { pasos, principal, objetivos, capitulos } = k.def;
    const enPrimerDia = k.g.primerDia && !k.libre;
    const paso = enPrimerDia ? pasos.find((p) => `paso:${p.id}` === k.consejo?.id) ?? pasos.find((p) => !k.pasoHecho(p)) : undefined;
    const ahora = paso?.id ?? k.objetivo?.id ?? principal.id;
    this.meta ??= ahora;
    const deMeta = objetivos.find((o) => o.id === this.meta)?.capitulo ?? (pasos.some((p) => p.id === this.meta) ? 'primero' : null);
    this.capitulo ??= deMeta ?? '';
    lista.className = 'lista guia';
    lista.replaceChildren();
    const fila = (x: { id: string; nombre: string; icono: string }, hecho: boolean) => {
      const b = crear('button', 'idea hija');
      b.innerHTML = trazo(GUIA[hecho ? 'hecho' : x.icono].trazo);
      const t = crear('span', '', x.nombre);
      if (x.id === ahora) t.append(crear('small', '', 'Ahora'));
      b.append(t);
      b.classList.toggle('sabida', hecho);
      b.classList.toggle('activo', x.id === this.meta);
      b.onclick = () => { this.meta = x.id; this.pintar(); };
      lista.append(b);
    };
    /** Un capítulo se abre y enseña sus pasos; los demás quedan en una línea. */
    const capitulo = (c: { id: string; nombre: string; icono: string; cerrado?: boolean }, cosas: { id: string; nombre: string; icono: string }[], hecha: (id: string) => boolean) => {
      const van = cosas.filter((x) => hecha(x.id)).length;
      const b = crear('button', 'capitulo');
      b.innerHTML = trazo(GUIA[cosas.length && van === cosas.length ? 'hecho' : c.icono].trazo);
      b.append(crear('span', '', c.nombre), crear('em', '', c.cerrado ? 'Más adelante' : cosas.length ? `${van} de ${cosas.length}` : ''));
      const abierto = this.capitulo === c.id;
      b.classList.toggle('abierto', abierto);
      b.classList.toggle('activo', this.meta === c.id);
      b.onclick = () => {
        this.capitulo = abierto ? '' : c.id;
        if (!abierto) this.meta = cosas.find((x) => x.id === ahora)?.id ?? cosas.find((x) => !hecha(x.id))?.id ?? cosas[0]?.id ?? c.id;
        this.pintar();
      };
      lista.append(b);
      if (abierto) for (const x of cosas) fila(x, hecha(x.id));
    };
    const pasoHecho = (id: string) => k.pasoHecho(pasos.find((p) => p.id === id)!);
    if (k.g.primerDia) capitulo({ id: 'primero', nombre: 'Tu primer día', icono: 'andar' }, pasos, pasoHecho);
    for (const c of capitulos) capitulo(c, objetivos.filter((o) => o.capitulo === c.id), (id) => k.objetivoHecho(id));
    capitulo(principal, [], () => false);

    ficha.replaceChildren();
    const c = k.consejo;
    if (c?.urgente) {
      const p = crear('p', 'urge', c.texto.replace(' {d}', ' cerca'));
      p.prepend(Object.assign(crear('i'), { innerHTML: trazo(GUIA[c.icono].trazo) }));
      ficha.append(p);
      if (c.tecnica) ficha.append(this.falta(k.tecnica(c.tecnica)));
    }
    const p = pasos.find((q) => q.id === this.meta);
    if (p) {
      const hechas = k.tareasDe(p);
      ficha.append(crear('h3', '', p.nombre), crear('p', '', p.texto), ...hechas.map((q) => this.tarea(q.t, q.lleva)));
      const t = hechas.find((q) => !q.hecha && q.t.tecnica)?.t;
      if (t) ficha.append(this.falta(k.tecnica(t.tecnica!)));
      return;
    }
    const o = objetivos.find((q) => q.id === this.meta);
    if (o) {
      ficha.append(crear('h3', '', o.haz), crear('p', '', o.texto));
      if (k.objetivoHecho(o.id)) { ficha.append(crear('p', 'bien', 'Conseguido.')); return; }
      if (o.tarea.n > 1) ficha.append(this.tarea({ ...o.tarea, texto: 'Llevas' }, k.lleva(o.tarea)));
      if (o.tarea.tecnica) ficha.append(this.falta(k.tecnica(o.tarea.tecnica)));
      if (o.id !== k.objetivo?.id && !enPrimerDia) {
        const b = crear('button', '', 'Hacer esto ahora');
        b.onclick = () => { k.elegir(o.id); this.pintar(); };
        const d = crear('div', 'acciones');
        d.append(b);
        ficha.append(d);
      }
      return;
    }
    const g = capitulos.find((q) => q.id === this.meta) ?? principal;
    ficha.append(crear('h3', '', g.nombre), crear('p', '', g.texto));
    if (g === principal) ficha.append(...principal.tareas.map((t) => this.tarea(t, k.lleva(t))));
  }
  /** Una casilla con lo que hay que hacer y cuánto se lleva. */
  private tarea(t: TareaDef, lleva: number): HTMLElement {
    const d = crear('div', 'tarea');
    const hecha = lleva >= t.n;
    d.classList.toggle('hecha', hecha);
    d.innerHTML = hecha ? trazo(GUIA.hecho.trazo) : '<i></i>';
    d.append(crear('span', '', t.texto));
    if (!hecha && t.luego) d.querySelector('span')!.append(crear('small', '', t.luego));
    else if (t.n > 1 && t.tipo !== 'andar' && t.tipo !== 'girar') d.append(crear('em', hecha ? '' : 'falta', `${lleva} de ${t.n}`));
    return d;
  }
  /** Lo que falta para fabricar algo: «Rama, 2 de 3». Si aún no se conoce, solo la pista. */
  private falta(t: TecnicaDef): HTMLElement {
    const { consejero: k, taller, catalogo: cat } = this.juego;
    const caja = crear('div', 'falta-de');
    caja.append(crear('h4', '', 'Qué hace falta'));
    for (const p of k.piezas(t)) {
      const d = cat.objetos.get(p.objeto)!;
      const e = crear('div', 'tarea');
      const bien = p.hay >= p.hacen;
      e.classList.toggle('hecha', bien);
      e.innerHTML = siluetaForma(d.forma);
      e.append(crear('span', '', d.nombre), crear('em', bien ? '' : 'falta', `${Math.min(p.hay, 99)} de ${p.hacen}`));
      if (!bien) e.querySelector('span')!.append(crear('small', '', this.juego.guia.origen(p.objeto)[0] ?? ''));
      if (!bien && p.con) {
        const b = crear('button', '', 'Hacer');
        b.onclick = () => this.abrir('taller', p.con!.id);
        e.append(b);
      }
      caja.append(e);
    }
    if (taller.alcanza(t, taller.sugerir(t))) {
      const f = crear('div', 'acciones');
      const b = crear('button', 'principal', 'Fabricar');
      b.onclick = () => this.abrir('taller', t.id);
      f.append(b);
      caja.append(f);
    }
    return caja;
  }

  // ── Lo que se lleva ──
  private pintarCosas(lista: HTMLElement, ficha: HTMLElement): void {
    const { mochila: m, catalogo: cat, guia, vida } = this.juego;
    const montones = m.montones().sort((a, b) => this.orden(a.objetos[0]) - this.orden(b.objetos[0]));
    if (!montones.some((x) => x.clave === this.elegida)) this.elegida = montones[0]?.clave ?? null;
    lista.className = 'lista';
    const cuerpo = crear('div', 'vitales');
    for (const [k, v] of Object.entries(VITALES)) {
      const n = vida.cuerpo.e[k as keyof typeof VITALES];
      const d = crear('div');
      d.style.setProperty('--c', v.color);
      d.innerHTML = `${trazo(v.trazo)}<span>${v.nombre}<i><b style="width:${Math.round(n)}%"></b></i></span>`;
      d.setAttribute('aria-label', `${v.nombre}: ${Math.round(n)} de 100`);
      d.classList.toggle('mal', n < 25);
      cuerpo.append(d);
    }
    lista.replaceChildren(cuerpo, this.carga(m.ocupado(), m.capacidad()));
    for (const [g, nombre] of Object.entries(GRUPOS)) {
      const suyos = montones.filter((x) => guia.categoria(x.def) === g);
      if (!suyos.length) continue;
      lista.append(crear('h4', '', nombre));
      const reja = crear('div', 'rejas');
      reja.append(...suyos.map((x) => this.celda(x)));
      lista.append(reja);
    }
    if (!montones.length) lista.append(crear('p', 'vacio', 'Manos vacías. Recoge piedras, ramas y hierba: casi todo empieza por ahí.'));
    ficha.replaceChildren();
    const x = montones.find((q) => q.clave === this.elegida);
    if (!x) return;
    this.fichaObjeto(ficha, x, m.uno(x.clave)!, cat.nombre(x.objetos[0]));
  }

  private celda(x: Monton, o = this.juego.mochila.uno(x.clave)!): HTMLElement {
    const { mochila: m, catalogo: cat } = this.juego;
    const b = crear('button', 'celda');
    b.innerHTML = iconoObjeto(o, cat) + (x.objetos.length > 1 ? `<em>${x.objetos.length}</em>` : '') + (o.desgaste > 0.01 ? `<i><b style="width:${Math.round((1 - o.desgaste) * 100)}%"></b></i>` : '');
    b.append(crear('span', '', cat.nombre(o)));
    b.setAttribute('aria-label', `${cat.nombre(o)}, ${x.objetos.length}`);
    b.classList.toggle('activo', x.clave === this.elegida);
    const lugar = x.clave === m.inv.mano ? 'En la mano' : x.clave === m.inv.puesto ? 'Puesta' : '';
    if (lugar) { b.classList.add('mano'); b.append(crear('u', '', lugar)); }
    b.onclick = () => { this.elegida = x.clave; this.pintar(); };
    return b;
  }

  private fichaObjeto(ficha: HTMLElement, x: Monton, obj: Objeto, nombre: string): void {
    const { mochila: m, catalogo: cat, guia, vida, faena, epoca } = this.juego;
    const def = x.def;
    const t = crear('div', 'titulo');
    t.innerHTML = iconoObjeto(obj, cat);
    const d = crear('div');
    const n = x.objetos.length;
    d.append(crear('h3', '', nombre), crear('small', '', [n > 1 ? `Tienes ${n}` : '', `${kg(masaDe(obj))}${n > 1 ? ' cada uno' : ''}`, guia.estado(obj)].filter(Boolean).join(' · ')));
    t.append(d);
    ficha.append(t, crear('p', 'sirve', def.sirve ?? ''));

    const fila = crear('div', 'acciones');
    const boton = (texto: string, f: () => void, principal = false) => {
      const b = crear('button', principal ? 'principal' : '', texto);
      b.onclick = () => { f(); faena.revisar(); this.pintar(); };
      fila.append(b);
      return b;
    };
    if (def.comestible) boton('Comer', () => { if (m.inv.mano !== x.clave) m.empunar(x.clave); faena.comer(); this.alTrabajar(); }, true);
    if (def.bebida) boton('Beber', () => { faena.gesticular('comer', () => vida.beberDe(obj)); this.alTrabajar(); }, true).disabled = obj.desgaste > 0.99;
    if (def.abrigo) boton(m.inv.puesto === x.clave ? 'Quitarse' : 'Ponerse', () => m.vestir(x.clave), true);
    if (!def.abrigo && !def.contenedor && !def.comestible) boton(m.inv.mano === x.clave ? 'Guardar' : 'Coger en la mano', () => m.empunar(x.clave), !def.bebida);
    boton(n > 1 ? 'Soltar 1' : 'Soltar', () => faena.soltar(x.clave, 1));
    if (n > 1) boton('Soltar todo', () => faena.soltar(x.clave, n));
    fila.classList.add('fija');

    // Qué tal lo hace
    const filas: [string, string, number?][] = [];
    for (const u of ['cortar', 'picar', 'clavar'] as Uso[]) {
      const v = cat.eficacia(obj, u);
      if (v >= 0.4) filas.push([USOS[u], Guia.palabra(v), v / 2.6]);
    }
    if (def.lanzable) filas.push(['Lanzar', `Hasta ${def.lanzable.alcance} metros`]);
    if (def.vida) filas.push(['Aguanta', def.pesca ? `Unos ${Math.max(1, Math.round((1 - obj.desgaste) * def.vida))} peces` : `Unos ${Math.max(1, Math.round((1 - obj.desgaste) / cat.gastoPorGolpe(obj)))} golpes`, 1 - obj.desgaste]);
    if (def.comestible) {
      filas.push(['Quita hambre', mucho(def.comestible.comida), def.comestible.comida / 40]);
      if (def.comestible.aguanta) filas.push(['Se pasa en', this.dias((1 - obj.desgaste) * def.comestible.aguanta), 1 - obj.desgaste]);
      if (def.comestible.salud) filas.push(['Salud', def.comestible.salud > 0 ? 'Te sienta bien' : 'Te sienta mal']);
    }
    if (def.bebida) filas.push(['Agua', guia.estado(obj), 1 - obj.desgaste]);
    if (def.abrigo) filas.push(['Abriga', `Como ${def.abrigo} °C más`]);
    if (def.pesca) filas.push(['Llega a', `${def.pesca.alcance} metros`]);
    if (def.contenedor) filas.push(['Añade', `${def.contenedor.pesoMaxKg} kg y ${def.contenedor.volumenL} L`]);
    if (def.combustible) filas.push(['En el fuego', `Arde unas ${coma(def.combustible * 24, 0)} horas`]);
    if (filas.length) this.seccion(ficha, 'Qué tal va', this.filas(filas));

    const usos = guia.usos(def.id);
    if (usos.length) this.seccion(ficha, 'Con esto puedes hacer', this.fichasDeTecnica(usos));

    if (!def.contenedor && !def.abrigo) {
      const barra = crear('div', 'abarra');
      m.inv.barra.forEach((k, i) => {
        const b = crear('button');
        const ocupa = k && m.uno(k);
        b.innerHTML = ocupa ? iconoObjeto(ocupa, cat) : String(i + 1);
        b.classList.toggle('activo', k === x.clave);
        b.setAttribute('aria-label', `Poner en el hueco ${i + 1}`);
        b.onclick = () => { if (k === x.clave) m.inv.barra[i] = null; else m.enBarra(x.clave, i); this.pintar(); };
        barra.append(b);
      });
      this.seccion(ficha, 'Ponerlo en la barra rápida', barra);
    }
    const mas = this.mas(ficha);
    this.seccion(mas, 'De dónde sale', ...guia.origen(def.id));
    mas.append(crear('h4', '', obj.piezas.length > 1 ? 'De qué está hecho' : 'El material'));
    for (const p of obj.piezas) mas.append(this.material(cat.materiales.get(p.material)!, obj.piezas.length > 1 ? ROLES[p.rol] : ''));
    this.deVerdad(mas, epoca.objetos.find((q) => q.id === def.id)!);
    ficha.append(fila);
  }

  private dias(d: number): string {
    return d >= 1.75 ? `${Math.round(d)} días` : d >= 0.9 ? '1 día' : `${Math.max(1, Math.round(d * 24))} horas`;
  }

  // ── Lo guardado aquí al lado ──
  private pintarGuardar(lista: HTMLElement, ficha: HTMLElement, d: Deposito): void {
    const { mochila: m } = this.juego;
    const n = () => (this.monton ? Infinity : 1);
    const mover = (f: () => number, porque: string) => {
      if (!f()) this.avisar(porque);
      this.juego.faena.revisar();
      this.pintar();
    };
    const reja = (ms: Monton[], tocar: (x: Monton) => void) => {
      const g = crear('div', 'rejas');
      for (const x of ms) {
        const c = this.celda(x, x.objetos.reduce((a, b) => (b.desgaste > a.desgaste ? b : a)));
        c.classList.remove('activo');
        c.onclick = () => tocar(x);
        g.append(c);
      }
      return g;
    };
    const orden = (ms: Monton[]) => ms.sort((a, b) => this.orden(a.objetos[0]) - this.orden(b.objetos[0]));
    const boton = (texto: string, f: () => void, principal = false) => {
      const b = crear('button', principal ? 'principal' : '', texto);
      b.onclick = f;
      return b;
    };
    const nombre = LUGARES[d.lugar.tipo].nombre;
    lista.className = 'lista guardar';
    lista.replaceChildren(crear('h4', '', 'Llevas encima'), this.carga(m.ocupado(), m.capacidad()));
    const mios = orden(m.montones()), suyos = orden(d.montones());
    lista.append(mios.length ? reja(mios, (x) => mover(() => d.meter(x.clave, n()), `No cabe más en el ${nombre.toLowerCase()}.`)) : crear('p', 'vacio', 'No llevas nada.'));
    const pieA = crear('div', 'acciones fija');
    const sobra = d.sobrante().length > 0;
    const guarda = boton('Guardar lo que sobra', () => mover(() => d.meterSobrante(), `No cabe más en el ${nombre.toLowerCase()}.`), true);
    guarda.disabled = !sobra;
    pieA.append(guarda);
    lista.append(pieA);
    ficha.replaceChildren(crear('h4', '', nombre), this.carga(d.ocupado(), d.capacidad));
    ficha.append(suyos.length ? reja(suyos, (x) => mover(() => d.sacar(x.clave, n()), 'No puedes llevar más.')) : crear('p', 'vacio', 'Vacío. Toca algo de la izquierda para meterlo. Lo que guardes también vale para fabricar aquí al lado.'));
    const pieB = crear('div', 'acciones fija');
    if (suyos.length) pieB.append(boton('Sacar todo', () => mover(() => d.sacarTodo(), 'No puedes llevar más.')));
    const uno = boton('De uno en uno', () => { this.monton = !this.monton; this.pintar(); });
    uno.classList.toggle('activo', !this.monton);
    pieB.append(uno);
    ficha.append(pieB);
  }

  private material(m: MaterialDef, rol: string): HTMLElement {
    const b = crear('button', 'materia');
    b.innerHTML = `<i style="background:${m.color}"></i>`;
    const t = crear('span');
    t.append(crear('b', '', rol ? `${rol}: ${m.nombre.toLowerCase()}` : m.nombre), crear('small', '', this.juego.guia.porMaterial(m).join(' ') || 'Toca para ver más.'));
    b.append(t);
    b.onclick = () => { this.apunte = `material:${m.id}`; this.juego.taller.visto(this.apunte); this.abrir('cuaderno'); };
    return b;
  }

  private orden(o: Objeto): number {
    return this.juego.epoca.objetos.indexOf(this.juego.catalogo.objetos.get(o.def)!);
  }

  // ── Lo que se puede fabricar ──
  private pintarTaller(lista: HTMLElement, ficha: HTMLElement): void {
    const { taller, epoca, catalogo: cat, vida, consejero } = this.juego;
    const guiada = consejero.consejo?.tecnica;
    const puede = (t: TecnicaDef) => taller.alcanza(t, taller.sugerir(t)) && !vida.faltaLugar(t);
    const visibles = epoca.tecnicas.filter((t) => t.id === guiada || taller.estado(t) !== 'oculta');
    // Primero lo que pide la guía y luego lo que aún no se ha hecho nunca.
    const nota = (t: TecnicaDef) => (t.id === guiada ? -9 : 0) + (puede(t) ? 0 : 4) + (taller.saber.hechas.includes(t.id) ? 1 : 0);
    const orden = [...visibles].sort((a, b) => nota(a) - nota(b));
    if (!this.tecnica) this.elegirTecnica((orden[0] ?? epoca.tecnicas[0]).id);
    lista.className = 'lista ideas';
    const chips = crear('div', 'chips');
    for (const [id, x] of Object.entries(PARAS)) {
      const b = crear('button');
      b.innerHTML = trazo(x.trazo);
      b.append(crear('span', '', x.nombre));
      b.classList.toggle('activo', this.filtro === id);
      b.onclick = () => { this.filtro = id as typeof this.filtro; this.vista = ''; this.pintar(); };
      chips.append(b);
    }
    lista.replaceChildren(chips);
    const ver = orden.filter((t) => (this.filtro === 'ya' ? puede(t) || t.id === guiada : t.para === this.filtro));
    for (const t of ver) {
      const b = crear('button', `idea ${puede(t) ? 'puede' : ''}`);
      b.innerHTML = this.iconoTecnica(t);
      const n = crear('span', '', t.nombre);
      if (!puede(t)) {
        const f = taller.faltan(t).map((q) => `${cat.objetos.get(q.objeto)!.nombre.toLowerCase()} (${q.hacen - q.hay})`);
        const lejos = vida.faltaLugar(t);
        n.append(crear('small', '', `Falta: ${[...f, ...(lejos ? [`una ${lejos} al lado`] : [])].join(', ')}`));
      }
      b.append(n);
      if (t.id === guiada) b.append(crear('i', 'nueva', 'Guía'));
      else if (!taller.saber.hechas.includes(t.id)) b.append(crear('i', 'nueva', 'Nuevo'));
      b.classList.toggle('activo', t.id === this.tecnica);
      b.onclick = () => { this.ultimo = null; this.elegirTecnica(t.id); this.pintar(); };
      lista.append(b);
    }
    if (!ver.length) lista.append(crear('p', 'vacio', this.filtro === 'ya' ? 'Con lo que llevas no sale nada. Mira arriba, por grupos, qué te falta para cada cosa.' : 'Todavía nada. Coge cosas nuevas y se te irá ocurriendo.'));
    const ocultas = epoca.tecnicas.filter((t) => !visibles.includes(t) && (this.filtro === 'ya' || t.para === this.filtro)).length;
    if (ocultas && this.filtro !== 'ya') lista.append(crear('p', 'menor', `Quedan ${ocultas} por descubrir. Salen al coger cosas nuevas.`));
    this.fichaTecnica(ficha, epoca.tecnicas.find((q) => q.id === this.tecnica)!);
  }

  private fichaTecnica(ficha: HTMLElement, t: TecnicaDef): void {
    const { taller, catalogo: cat, vida, guia } = this.juego;
    const est = taller.estado(t);
    ficha.replaceChildren();
    const cab = crear('div', 'titulo');
    cab.innerHTML = this.iconoTecnica(t);
    const da = t.resultado.objeto ? cat.objetos.get(t.resultado.objeto)! : null;
    const lugar = t.resultado.lugar && LUGARES[t.resultado.lugar];
    const c = crear('div');
    c.append(crear('h3', '', t.nombre + (t.resultado.cuantos > 1 ? ` × ${t.resultado.cuantos}` : '')), crear('small', '', da?.sirve ?? (lugar ? `${lugar.texto} Se queda en el sitio.` : '')));
    cab.append(c);
    ficha.append(cab);
    if (this.ultimo?.id === t.id) {
      const r = this.ultimo.r;
      ficha.append(crear('p', r.bien ? 'bien' : 'mal', (r.bien ? (r.nueva ? '¡Hecho por primera vez! ' : '¡Hecho! ') : 'No ha salido. ') + r.texto));
    } else if (est !== 'sabida') ficha.append(crear('p', 'pista', t.pista));

    const huecos = crear('div', 'huecos');
    for (const p of t.piezas) this.hueco(huecos, t, p.rol);
    const lejos = vida.faltaLugar(t);
    if (t.cerca) {
      const h = crear('div', 'hueco');
      h.innerHTML = iconoLugar(t.cerca);
      const s = crear('span');
      s.append(crear('small', '', 'Dónde'), crear('b', '', `Junto a una ${LUGARES[t.cerca].nombre.toLowerCase()}`));
      h.append(s, crear('em', lejos ? 'falta' : '', lejos ? 'Acércate' : 'Bien'));
      huecos.append(h);
    }
    const b = crear('button', 'principal', t.verbo);
    b.disabled = !taller.alcanza(t, this.eleccion) || this.juego.faena.ocupado || !!lejos;
    const hacer = (veces: number) => () => {
      const va = this.juego.fabricar(t, { ...this.eleccion }, (r) => {
        this.ultimo = { id: t.id, r };
        this.vista = '';
        this.elegirTecnica(t.id);
        this.alProbar(r);
      }, veces);
      // Se aparta para que se vea el trabajo; al acabar, vuelve.
      if (va) this.alTrabajar();
    };
    b.onclick = hacer(1);
    const pie = crear('div', 'acciones fija');
    pie.append(b);
    const n = t.resultado.objeto ? taller.veces(t) : 1;
    if (n > 1 && !b.disabled) {
      const v = crear('button', '', `${t.verbo} ${n}`);
      v.onclick = hacer(n);
      pie.append(v);
    }
    if (this.ultimo?.id === t.id && this.ultimo.r.bien) {
      const c = crear('button', '', 'Seguir jugando');
      c.onclick = () => this.cerrar();
      pie.append(c);
    }
    ficha.append(huecos);
    const faltan = taller.faltan(t);
    if (faltan.length) this.seccion(ficha, 'Dónde conseguir lo que falta', ...faltan.map((f) => `${cat.objetos.get(f.objeto)!.nombre}. ${guia.origen(f.objeto).join(' ')}`));
    if (est === 'sabida') {
      const mas = this.mas(ficha);
      this.seccion(mas, 'Por qué funciona', t.porque);
      this.deVerdad(mas, t);
    }
    ficha.append(pie);
  }

  private hueco(caja: HTMLElement, t: TecnicaDef, rol: RolTecnica): void {
    const { catalogo: cat, taller, mochila } = this.juego;
    const p = t.piezas.find((x) => x.rol === rol)!;
    const opciones = taller.candidatos(t, rol);
    const k = this.eleccion[rol] ?? opciones[0]?.clave;
    const b = crear('button', 'hueco');
    // Lo que ya usa otro hueco anterior no se cuenta dos veces. Vale mezclar clases: tres ramas son tres ramas.
    const gastado = t.piezas.slice(0, t.piezas.indexOf(p)).reduce((s, q) => s + (q.objeto === p.objeto ? q.cuantos : 0), 0);
    const hay = Math.max(0, opciones.reduce((s, x) => s + x.objetos.length, 0) - gastado);
    const o = k ? mochila.disponible.find((q) => claveDe(q) === k) ?? null : null;
    const def = cat.objetos.get(p.objeto)!;
    b.innerHTML = o ? iconoObjeto(o, cat) : siluetaForma(def.forma);
    const texto = crear('span');
    texto.append(crear('small', '', p.nombre + (p.conserva ? ' (no se gasta)' : '')), crear('b', '', o ? cat.nombre(o) : def.nombre));
    b.append(texto);
    if (opciones.length > 1) b.append(crear('u', '', 'Cambiar'));
    b.append(crear('em', hay >= p.cuantos ? '' : 'falta', `${Math.min(hay, 99)} de ${p.cuantos}`));
    if (opciones.length > 1) {
      b.classList.add('cambia');
      b.onclick = () => {
        const i = opciones.findIndex((x) => x.clave === k);
        this.eleccion = { ...this.eleccion, [rol]: opciones[(i + 1) % opciones.length].clave };
        this.ultimo = null;
        this.pintar();
      };
    } else b.onclick = () => { if (!o) this.avisar(`Te falta: ${def.nombre.toLowerCase()}.`); };
    caja.append(b);
  }

  // ── Lo que se ha aprendido ──
  private pintarCuaderno(lista: HTMLElement, ficha: HTMLElement): void {
    const { epoca, taller } = this.juego;
    const visto = (k: string) => taller.saber.vistos.includes(k);
    lista.className = 'lista ideas';
    lista.replaceChildren();
    const grupos: [string, string, (Ficha & { color?: string })[], (f: any) => string, string][] = [
      ['animal', 'Animales', epoca.animales, (f: AnimalDef) => iconoAnimal(f), 'Acércate a uno sin que te oiga.'],
      ['pez', 'Peces', epoca.peces, (f: PezDef) => iconoPez(f), 'Quédate quieto en la orilla.'],
      ['planta', 'Plantas', [...epoca.flora, ...epoca.lejanas.filter((x): x is PlantaDef => 'cientifico' in x && x.modelo !== 'rama')], (f: PlantaDef) => `<i class="color" style="background:${f.color}"></i>`, 'Pasa junto a ellas.'],
      ['material', 'Materiales', epoca.materiales, (f: MaterialDef) => `<i class="color" style="background:${f.color}"></i>`, 'Coge algo hecho de él.'],
    ];
    const todos = grupos.flatMap(([g, , fs]) => fs.filter((f) => visto(`${g}:${f.id}`)).map((f) => `${g}:${f.id}`));
    if (!this.apunte || !todos.includes(this.apunte)) this.apunte = todos[0] ?? null;
    for (const [g, nombre, fs, icono, como] of grupos) {
      const suyos = fs.filter((f) => visto(`${g}:${f.id}`));
      const h = crear('h4', 'edad', nombre);
      h.append(crear('small', '', `${suyos.length} de ${fs.length}`));
      lista.append(h);
      for (const f of suyos) {
        const k = `${g}:${f.id}`;
        const b = crear('button', 'idea');
        b.innerHTML = icono(f);
        b.append(crear('span', '', f.nombre));
        b.classList.toggle('activo', k === this.apunte);
        b.onclick = () => { this.apunte = k; this.pintar(); };
        lista.append(b);
      }
      if (suyos.length < fs.length) lista.append(crear('p', 'menor', `${fs.length - suyos.length} sin conocer. ${como}`));
    }
    ficha.replaceChildren();
    if (!this.apunte) {
      ficha.append(crear('h3', '', 'Páginas en blanco'), crear('p', '', 'Aquí se apunta solo lo que vas viendo: animales, plantas y materiales.'));
      return;
    }
    const [g, id] = this.apunte.split(':');
    if (g === 'animal') this.fichaAnimal(ficha, epoca.animales.find((a) => a.id === id)!);
    else if (g === 'pez') this.fichaPez(ficha, epoca.peces.find((a) => a.id === id)!);
    else if (g === 'planta') this.fichaPlanta(ficha, [...epoca.flora, ...epoca.lejanas].find((a) => a.id === id) as PlantaDef);
    else this.fichaMaterial(ficha, epoca.materiales.find((a) => a.id === id)!);
  }

  private cabecera(ficha: HTMLElement, icono: string, nombre: string, pie: string): void {
    const t = crear('div', 'titulo');
    t.innerHTML = icono;
    const d = crear('div');
    d.append(crear('h3', '', nombre), crear('small', '', pie));
    t.append(d);
    ficha.append(t);
  }
  private botin(da: { objeto: string; material: string; min?: number; max?: number }[]): HTMLElement {
    const f = crear('div', 'fichitas quietas');
    for (const d of da) {
      const o = this.juego.catalogo.simple(d.objeto, d.material);
      const e = crear('div');
      e.innerHTML = iconoObjeto(o, this.juego.catalogo);
      e.append(crear('span', '', `${this.juego.catalogo.nombre(o)}${d.max && d.max > 1 ? ` × ${d.min === d.max ? d.max : `${d.min}-${d.max}`}` : ''}`));
      f.append(e);
    }
    return f;
  }
  private donde = (d: Partial<Record<string, number>>) => {
    const b = Object.entries(d).sort((x, y) => y[1]! - x[1]!).map(([k]) => BIOMAS_NOMBRE[k]);
    return b.length > 1 ? `${b.slice(0, -1).join(', ')} y ${b.at(-1)}` : b[0] ?? '';
  };

  private fichaAnimal(ficha: HTMLElement, a: AnimalDef): void {
    this.cabecera(ficha, iconoAnimal(a), a.nombre, a.cientifico);
    ficha.append(crear('p', 'sirve', a.texto));
    const kmh = (v: number) => `${Math.round(v * 3.6)} km/h`;
    this.seccion(ficha, 'Cómo es', this.filas([
      ['Carácter', a.caracter === 'huye' ? 'Huye' : a.caracter === 'embiste' ? 'Embiste si te acercas' : 'Ataca en grupo'],
      ['Corre', `${kmh(a.correr)} (tú, 27)`, a.correr / 14],
      ['Vista y oído', a.ve > 22 ? 'Muy finos' : a.ve > 15 ? 'Buenos' : 'Regulares', a.ve / 30],
      ['Aguante', a.vida > 120 ? 'Enorme' : a.vida > 60 ? 'Mucho' : a.vida > 25 ? 'Normal' : 'Poco', a.vida / 170],
      ['Sale', a.activo === 'dia' ? 'De día' : a.activo === 'noche' ? 'De noche' : 'A todas horas'],
      ['Vive en', this.donde(a.densidad)],
      ['Va', a.manada[1] === 1 ? 'Solo' : `En grupos de hasta ${a.manada[1]}`],
    ]));
    this.seccion(ficha, 'Qué da', this.botin(a.da));
    this.deVerdad(ficha, a);
  }
  private fichaPez(ficha: HTMLElement, p: PezDef): void {
    this.cabecera(ficha, iconoPez(p), p.nombre, p.cientifico);
    ficha.append(crear('p', 'sirve', p.texto));
    this.seccion(ficha, 'Cómo es', this.filas([
      ['Mide', `De ${Math.round(p.largo[0] * 100)} a ${Math.round(p.largo[1] * 100)} cm`],
      ['Nada en', `${coma(p.hondo[0])} a ${coma(p.hondo[1])} m de agua`],
      ['Va', p.grupo[1] <= 2 ? 'Solo o en pareja' : `En grupos de hasta ${p.grupo[1]}`],
    ]));
    this.seccion(ficha, 'Qué da', this.botin(p.da));
    this.deVerdad(ficha, p);
  }
  private fichaPlanta(ficha: HTMLElement, p: PlantaDef): void {
    this.cabecera(ficha, `<i class="color grande" style="background:${p.color}"></i>`, p.nombre, p.cientifico);
    this.seccion(ficha, 'Dónde crece', `En ${this.donde(p.densidad) || 'un solo lugar'}.`);
    for (const a of p.aprovechar ?? []) this.seccion(ficha, a.verbo + (a.uso ? ' (con herramienta)' : ' (a mano)'), this.botin(a.da), `Vuelve a haber en unos ${a.renueva} días.`);
    if (!p.aprovechar?.length) this.seccion(ficha, 'Para qué sirve', 'De momento, solo para mirarla.');
    this.deVerdad(ficha, p);
  }
  private fichaMaterial(ficha: HTMLElement, m: MaterialDef): void {
    this.cabecera(ficha, `<i class="color grande" style="background:${m.color}"></i>`, m.nombre, 'Material');
    const { guia, catalogo: cat, epoca } = this.juego;
    const dice = guia.porMaterial(m);
    if (dice.length) ficha.append(crear('p', 'sirve', dice.join(' ')));
    const p = m.propiedades;
    const ojo = (k: string) => (m.fuentePropiedades.estimadas?.includes(k as never) ? ' (a ojo)' : '');
    const f: [string, string, number?][] = [];
    if (p.durezaMohs) f.push(['Dureza', `${String(p.durezaMohs).replace('.', ',')} de 10${ojo('durezaMohs')}`, p.durezaMohs / 10]);
    if (p.fragilidad !== null) f.push(['Fragilidad', (p.fragilidad >= 0.6 ? 'Mucha' : p.fragilidad >= 0.35 ? 'Media' : 'Poca') + ojo('fragilidad'), p.fragilidad]);
    if (m.tenacidad) f.push(['Como mango', Guia.palabra(m.tenacidad * 2), m.tenacidad]);
    if (p.densidadKgM3) f.push(['Pesa', `${coma(p.densidadKgM3 / 1000)} veces el agua${ojo('densidadKgM3')}`]);
    if (p.fusionC) f.push(['Se funde', `A ${p.fusionC} °C`]);
    if (p.toxicidad) f.push(['Veneno', p.toxicidad > 0.3 ? 'Cuidado, cruda sienta mal' : 'Casi nada', p.toxicidad]);
    if (f.length) this.seccion(ficha, 'Cómo es', this.filas(f));
    const usos = epoca.objetos.filter((o) => !o.futura && o.piezas.some((q) => q.materiales.includes(m.id)));
    this.seccion(ficha, 'Qué se hace con él', usos.map((o) => o.nombre).join(', ') + '.');
    const sale = [...new Set(epoca.objetos.filter((o) => o.piezas.length === 1 && o.piezas[0].materiales.includes(m.id)).slice(0, 1).flatMap((o) => guia.origen(cat.objetos.get(o.id)!.id)))];
    if (sale.length) this.seccion(ficha, 'De dónde sale', ...sale);
    this.deVerdad(ficha, m);
  }
}
