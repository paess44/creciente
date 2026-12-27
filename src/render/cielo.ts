import {
  BackSide, BufferAttribute, BufferGeometry, Color, DirectionalLight, FogExp2, Group, HemisphereLight, Mesh, Points,
  PointsMaterial, Scene, ShaderMaterial, SphereGeometry, Vector3,
} from 'three';
import type { Reloj } from '../sim/tiempo';
import { direccionSol } from '../sim/tiempo';
import { crearAzar } from '../sim/nucleo/azar';
import { limitar, suave } from '../sim/nucleo/mates';
import type { Calidad } from './calidad';
import { U } from './comunes';

/** Paleta según la altura del sol (seno del ángulo sobre el horizonte). */
const PALETA: { s: number; cenit: string; horizonte: string; sol: string; fuerza: number; ambiente: string; tierra: string; amb: number }[] = [
  { s: -0.3, cenit: '#0a1330', horizonte: '#1b2a4a', sol: '#8fa9e6', fuerza: 0.5, ambiente: '#5d74ad', tierra: '#2a3040', amb: 1.05 },
  { s: -0.12, cenit: '#152450', horizonte: '#40466f', sol: '#8fa9e6', fuerza: 0.32, ambiente: '#6b78a8', tierra: '#34353f', amb: 1.0 },
  { s: 0.0, cenit: '#3a5590', horizonte: '#d99a73', sol: '#ff9a55', fuerza: 0.7, ambiente: '#a596ad', tierra: '#5a4a42', amb: 1.3 },
  { s: 0.14, cenit: '#4b7fc0', horizonte: '#efc99c', sol: '#ffc27d', fuerza: 2.1, ambiente: '#b7bfd4', tierra: '#7a6750', amb: 1.6 },
  { s: 0.4, cenit: '#4288cf', horizonte: '#c5dbe4', sol: '#fff0d2', fuerza: 2.6, ambiente: '#c6d8ea', tierra: '#a8926c', amb: 1.8 },
  { s: 1.0, cenit: '#357cc8', horizonte: '#c3dce9', sol: '#fff6e4', fuerza: 2.75, ambiente: '#cbdcec', tierra: '#ac9870', amb: 1.85 },
];
const PASOS = PALETA.map((p) => ({
  ...p, cenit: new Color(p.cenit), horizonte: new Color(p.horizonte), sol: new Color(p.sol),
  ambiente: new Color(p.ambiente), tierra: new Color(p.tierra),
}));

export class Cielo {
  readonly grupo = new Group();
  readonly luz = new DirectionalLight('#ffffff', 2.5);
  private ambiente = new HemisphereLight('#ffffff', '#888888', 1);
  private niebla = new FogExp2('#c5dbe4', 0.0004);
  private cupula: Mesh;
  private estrellas: Points;
  private astro = { value: new Vector3(0, 1, 0) };
  private luna = { value: new Vector3(0, -1, 0) };
  private estrellado = { value: 0 };
  private radioSombra = 40;
  private radioBase = 40;

  constructor(private escena: Scene, private latitud: number) {
    escena.fog = this.niebla;
    const mat = new ShaderMaterial({
      side: BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: { uCielo: U.uCielo, uHorizonte: U.uHorizonte, uAstro: this.astro, uLuna: this.luna, uSolColor: { value: new Color('#fff2d8') }, uNoche: this.estrellado },
      vertexShader: `varying vec3 vDir;
        void main() { vDir = position; gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); }`,
      fragmentShader: `varying vec3 vDir;
        uniform vec3 uCielo, uHorizonte, uAstro, uLuna, uSolColor;
        uniform float uNoche;
        void main() {
          vec3 d = normalize( vDir );
          vec3 c = mix( uHorizonte, uCielo, pow( smoothstep( 0.02, 0.75, d.y ), 0.6 ) );
          float s = max( dot( d, uAstro ), 0.0 );
          float bajo = 1.0 - smoothstep( 0.0, 0.5, uAstro.y );
          float alto = smoothstep( 0.01, 0.12, d.y );
          float visible = smoothstep( -0.12, 0.02, uAstro.y );
          c += uSolColor * ( pow( s, 6.0 ) * 0.25 * bajo + pow( s, 90.0 ) * 0.3 ) * alto * visible;
          c = mix( c, uSolColor * 1.1, smoothstep( 0.9993, 0.9996, s ) * visible );
          float l = max( dot( d, uLuna ), 0.0 );
          c += vec3( 0.35, 0.42, 0.6 ) * pow( l, 250.0 ) * 0.35 * uNoche;
          c = mix( c, vec3( 0.86, 0.88, 0.92 ), smoothstep( 0.99965, 0.9998, l ) * uNoche );
          gl_FragColor = vec4( c, 1.0 );
          #include <colorspace_fragment>
        }`,
    });
    this.cupula = new Mesh(new SphereGeometry(1, 24, 16), mat);
    this.cupula.frustumCulled = false;
    this.cupula.renderOrder = -10;
    this.cupula.matrixAutoUpdate = false;

    const azar = crearAzar(1054);
    const p = new Float32Array(900 * 3);
    const c = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) {
      const y = azar() * 2 - 1;
      const a = azar() * Math.PI * 2;
      const r = Math.sqrt(1 - y * y);
      p.set([Math.cos(a) * r * 4000, y * 4000, Math.sin(a) * r * 4000], i * 3);
      const b = 0.35 + 0.65 * azar() ** 3;
      c.set([b, b, b * (0.9 + 0.2 * azar())], i * 3);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setAttribute('color', new BufferAttribute(c, 3));
    this.estrellas = new Points(g, new PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, fog: false }));
    this.estrellas.frustumCulled = false;
    this.estrellas.renderOrder = -9;

    this.luz.shadow.bias = -0.0006;
    this.luz.shadow.normalBias = 0.05;
    this.grupo.add(this.cupula, this.estrellas, this.luz, this.luz.target, this.ambiente);
    escena.add(this.grupo);
  }

  /** Radio que cubre la sombra: desde arriba se ve más terreno. Va a saltos para que no bailen los bordes. */
  get radio(): number {
    return this.radioSombra;
  }
  cubrir(r: number): void {
    const n = r <= this.radioBase ? this.radioBase : r <= 72 ? 72 : 115;
    // De muy lejos la sombra solo cubriría un trozo y se notaría el borde: se va borrando.
    this.luz.shadow.intensity = 1 - limitar((r - 70) / 50, 0, 1);
    if (n === this.radioSombra || !this.luz.castShadow) return;
    this.radioSombra = n;
    const k = this.luz.shadow.camera;
    k.left = k.bottom = -n;
    k.right = k.top = n;
    k.far = 2 * (90 + n);
    k.updateProjectionMatrix();
    this.luz.shadow.normalBias = n > 60 ? 0.12 : 0.05;
  }

  cambiarCalidad(c: Calidad): void {
    this.niebla.density = c.niebla;
    this.luz.castShadow = c.sombras > 0;
    if (c.sombras > 0) {
      const s = this.luz.shadow;
      if (s.mapSize.x !== c.sombras) {
        s.mapSize.set(c.sombras, c.sombras);
        s.map?.dispose();
        s.map = null;
      }
      this.radioSombra = this.radioBase = c.radioSombra;
      const k = s.camera;
      k.left = k.bottom = -c.radioSombra;
      k.right = k.top = c.radioSombra;
      k.near = 1;
      k.far = 260;
      k.updateProjectionMatrix();
    }
  }

  actualizar(reloj: Reloj, x: number, y: number, z: number): void {
    const [sx, sy, sz] = direccionSol(reloj);
    this.astro.value.set(sx, sy, sz);
    this.luna.value.set(-sx, -sy * 0.9 + 0.1, -sz).normalize();
    let i = 0;
    while (i < PASOS.length - 2 && sy > PASOS[i + 1].s) i++;
    const a = PASOS[i];
    const b = PASOS[i + 1];
    const t = limitar((sy - a.s) / (b.s - a.s), 0, 1);
    U.uCielo.value.lerpColors(a.cenit, b.cenit, t);
    U.uHorizonte.value.lerpColors(a.horizonte, b.horizonte, t);
    this.niebla.color.copy(U.uHorizonte.value);
    this.ambiente.color.lerpColors(a.ambiente, b.ambiente, t);
    this.ambiente.groundColor.lerpColors(a.tierra, b.tierra, t);
    this.ambiente.intensity = a.amb + (b.amb - a.amb) * t;
    this.luz.color.lerpColors(a.sol, b.sol, t);

    // La misma luz hace de sol y de luna; en el relevo se apaga para que no salte.
    const deDia = sy > -0.045;
    const relevo = suave(0, 0.07, Math.abs(sy + 0.045));
    this.luz.intensity = (a.fuerza + (b.fuerza - a.fuerza) * t) * relevo;
    const dir = deDia ? this.astro.value : this.luna.value;
    U.uSol.value.copy(dir);
    U.uSolColor.value.copy(this.luz.color).multiplyScalar(Math.min(1, this.luz.intensity * 0.5));
    U.uLuz.value = limitar(0.16 + suave(-0.16, 0.3, sy) * 0.95, 0, 1.1);
    const alto = Math.max(0.12, dir.y);

    // La sombra avanza a saltos de un texel para que los bordes no bailen.
    const paso = (this.radioSombra * 2) / this.luz.shadow.mapSize.x;
    const q = paso * 8;
    const cx = Math.round(x / q) * q;
    const cz = Math.round(z / q) * q;
    const cy = Math.round(y / q) * q;
    this.luz.target.position.set(cx, cy, cz);
    const lejos = 90 + this.radioSombra;
    this.luz.position.set(cx + dir.x * lejos, cy + alto * lejos, cz + dir.z * lejos);

    this.estrellado.value = 1 - suave(-0.22, 0.0, sy);
    (this.estrellas.material as PointsMaterial).opacity = this.estrellado.value;
    this.estrellas.visible = this.estrellado.value > 0.01;
    this.estrellas.position.copy(U.uOjo.value);
    // Giran alrededor del polo celeste, que está al norte a la altura de la latitud.
    const lat = (this.latitud * Math.PI) / 180;
    this.estrellas.quaternion.setFromAxisAngle(new Vector3(0, Math.sin(lat), -Math.cos(lat)), -reloj.fraccion * Math.PI * 2);
  }

  liberar(): void {
    this.escena.remove(this.grupo);
  }
}
