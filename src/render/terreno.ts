import {
  BufferAttribute, BufferGeometry, Group, Mesh, MeshLambertMaterial, Sphere, Vector3,
} from 'three';
import { N, NIVEL_RAIZ, indicesParcela, ladoNivel, type DatosParcela } from '../sim/mundo/malla';
import { claveParcela, seleccionar } from '../sim/mundo/parcelas';
import type { Cuadrilla } from '../trabajador/cuadrilla';
import { U } from './comunes';

interface Pieza { malla: Mesh; uso: number }

/** Dibuja el terreno como un árbol de parcelas con fundido entre niveles. */
export class Terreno {
  readonly grupo = new Group();
  private piezas = new Map<number, Pieza>();
  private pedidas = new Set<number>();
  private porMontar: { clave: number; nivel: number; ix: number; iz: number; datos: DatosParcela }[] = [];
  private materiales: MeshLambertMaterial[] = [];
  private rangos: { value: Vector2Like }[] = [];
  private indice = new BufferAttribute(indicesParcela(), 1);
  private turno = 0;
  /** Parcelas que faltan para ver el entorno con todo el detalle. */
  faltan = 99;
  visibles = 0;
  detalle: number;

  constructor(private cuadrilla: Cuadrilla, detalle: number) {
    this.detalle = detalle;
    for (let n = 0; n <= NIVEL_RAIZ; n++) {
      const rango = { value: { x: 0, y: 1 } };
      this.rangos.push(rango);
      const m = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
      m.onBeforeCompile = (s) => {
        s.uniforms.uOjo = U.uOjo;
        s.uniforms.uCentro = U.uCentro;
        s.uniforms.uRango = rango;
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float fundido;\nuniform vec3 uOjo;\nuniform vec3 uCentro;\nuniform vec2 uRango;')
          .replace('#include <begin_vertex>', `
            vec3 transformed = position;
            float dOjo = distance( ( modelMatrix * vec4( position, 1.0 ) ).xz, uCentro.xz );
            transformed.y += fundido * smoothstep( uRango.x, uRango.y, dOjo );`)
          .replace('#include <project_vertex>', `
            // Restar la cámara antes de girar: dos parcelas vecinas dan exactamente el mismo punto.
            vec3 enOjo = ( transformed + modelMatrix[ 3 ].xyz ) - uOjo;
            vec4 mvPosition = vec4( mat3( viewMatrix ) * enOjo, 1.0 );
            gl_Position = projectionMatrix * mvPosition;
            // Los faldones van un pelo por detrás: solo se ven donde de verdad hay una rendija.
            if ( color.a < 0.5 ) gl_Position.z += 0.00006 * gl_Position.w;`)
          .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = pow( vColor.rgb, vec3( 2.2 ) );');
        // Los faldones (alfa 0) se iluminan como suelo llano para que no se distingan.
        s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          if ( vColor.a < 0.9985 ) normal = normalize( mat3( viewMatrix ) * vec3( 0.0, 1.0, 0.0 ) );`);
      };
      m.customProgramCacheKey = () => 'terreno';
      this.materiales.push(m);
    }
  }

  /** Decide qué se ve y pide lo que falta. Se llama unas pocas veces por segundo. */
  actualizar(x: number, z: number): void {
    this.turno++;
    for (let n = 0; n <= NIVEL_RAIZ; n++) {
      const corte = this.detalle * ladoNivel(n + 1);
      this.rangos[n].value.x = n === NIVEL_RAIZ ? 1e8 : corte * 0.72;
      this.rangos[n].value.y = n === NIVEL_RAIZ ? 2e8 : corte * 0.98;
    }
    const s = seleccionar(x, z, this.detalle, (k) => this.piezas.has(k));
    for (const p of this.piezas.values()) p.malla.visible = false;
    for (const d of s.dibujar) {
      this.piezas.get(claveParcela(d.nivel, d.ix, d.iz))!.malla.visible = true;
      // Las madres se conservan: son el recambio inmediato si el jugador vuelve.
      for (let n = d.nivel, i = d.ix, j = d.iz; n <= NIVEL_RAIZ; n++, i >>= 1, j >>= 1) {
        const p = this.piezas.get(claveParcela(n, i, j));
        if (p) p.uso = this.turno;
      }
    }
    this.visibles = s.dibujar.length;
    this.faltan = s.pedir.length;
    for (const p of s.pedir) {
      if (this.cuadrilla.huecos <= 0) break;
      const clave = claveParcela(p.nivel, p.ix, p.iz);
      if (this.pedidas.has(clave)) continue;
      this.pedidas.add(clave);
      this.cuadrilla.encargar({ tipo: 'parcela', nivel: p.nivel, ix: p.ix, iz: p.iz }, (e) => {
        if (e.tipo === 'parcela') this.porMontar.push({ clave, nivel: p.nivel, ix: p.ix, iz: p.iz, datos: e.datos });
      });
    }
    if (this.piezas.size > 420) {
      const viejas = [...this.piezas].filter(([, p]) => this.turno - p.uso > 60).sort((a, b) => a[1].uso - b[1].uso);
      for (const [k, p] of viejas.slice(0, this.piezas.size - 360)) {
        p.malla.geometry.dispose();
        this.grupo.remove(p.malla);
        this.piezas.delete(k);
      }
    }
  }

  /** Sube a la GPU como mucho `max` parcelas por fotograma, para no dar tirones. */
  montar(max: number): boolean {
    let algo = false;
    for (let k = 0; k < max && this.porMontar.length; k++) {
      const { clave, nivel, ix, iz, datos } = this.porMontar.shift()!;
      this.pedidas.delete(clave);
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(datos.posiciones, 3));
      g.setAttribute('fundido', new BufferAttribute(datos.fundido, 1));
      g.setAttribute('color', new BufferAttribute(datos.colores, 4, true));
      g.setIndex(this.indice);
      const l = ladoNivel(nivel);
      const my = (datos.min + datos.max) / 2;
      g.boundingSphere = new Sphere(new Vector3(l / 2, my, l / 2), Math.hypot(l / 2, l / 2, (datos.max - datos.min) / 2 + l / N));
      const malla = new Mesh(g, this.materiales[nivel]);
      malla.position.set(ix * l, 0, iz * l);
      malla.matrixAutoUpdate = false;
      malla.updateMatrix();
      malla.visible = false;
      malla.receiveShadow = nivel === 0;
      this.grupo.add(malla);
      this.piezas.set(clave, { malla, uso: this.turno });
      algo = true;
    }
    return algo;
  }

  liberar(): void {
    for (const p of this.piezas.values()) p.malla.geometry.dispose();
    this.materiales.forEach((m) => m.dispose());
  }
}

interface Vector2Like { x: number; y: number }
