import { mkdirSync, writeFileSync } from 'node:fs';
import { cargarAtlas } from '../src/epocas/creciente-fertil/mapa/cargar';
import { cronologia } from '../src/epocas/creciente-fertil/cronologia';
import { motorCreciente as datos } from '../src/epocas/creciente-fertil/motor';
import { cuantos, total, vivos } from '../src/sim/motor/gente';
import { Motor } from '../src/sim/motor/motor';
import { crearZonas } from '../src/sim/motor/zonas';

/** `semillas` es un tramo, como `1-5`. `CRECIENTE_ORDEN=reves` pone las tribus en el orden contrario, para ver si el orden ayuda a alguna. */
export async function correr(semillas = '1-20', anios = '3000', carpeta = 'salida-motor'): Promise<void> {
  const [desde, hasta] = semillas.split('-').map(Number);
  if (process.env.CRECIENTE_ORDEN === 'reves') datos.tribus.reverse();
  const zonas = crearZonas(await cargarAtlas(), datos.paisajes), m = new Motor(datos, zonas), r = [];
  const tierra = zonas.filter((z) => z.tierra >= 0.25);
  for (let s = desde; s <= hasta; s++) {
    const t0 = performance.now(), e = m.nuevo(s), serie = [];
    for (let a = 0; a <= +anios; a++) {
      if (a) m.avanzar(e);
      if (a % 20) continue;
      const g = vivos(e), pobladas = new Set(g.map((q) => q.zona));
      const media = (k: 'bosque' | 'suelo' | 'caza', peso: 'bosque' | 'suelo' | 'caza', solo?: Set<number>) => { let n = 0, d = 0; for (const z of tierra) if (!solo || solo.has(z.id)) { const w = z[peso]; d += w; n += k === 'caza' ? e.zonas[z.id].caza : e.zonas[z.id][k] * w; } return d ? n / d : 0; };
      const raices = datos.tribus.map((_, i) => g.reduce((n, q) => n + cuantos(q) * q.raices[i], 0));
      serie.push({ a, gente: total(e), grupos: g.length, bosque: media('bosque', 'bosque', pobladas), caza: media('caza', 'caza', pobladas), suelo: media('suelo', 'suelo', pobladas), raices, saben: datos.tecnicas.map((t) => g.reduce((n, q) => n + (q.sabe[t.id] !== undefined ? cuantos(q) : 0), 0)), cultivo: g.reduce((n, q) => n + q.ano.cultivo, 0), mejora: Math.max(0, ...g.map((q) => q.mejora)) });
    }
    r.push({ semilla: s, serie, estado: e });
    const f = serie.at(-1)!, prim = (id: string) => { const q = e.sucesos.find((x) => x.que === 'tecnica' && x.tema === id); return q ? datos.anioInicial + q.anio : '—'; };
    console.log(String(s).padStart(2), `${Math.round(performance.now() - t0)} ms`, 'gente', f.gente, 'min', Math.min(...serie.map((q) => q.gente)), 'max', Math.max(...serie.map((q) => q.gente)), 'grupos', f.grupos, 'gana', f.raices.indexOf(Math.max(...f.raices)), f.raices.map((x) => Math.round(x)).join('/'), '|', datos.tecnicas.map((t) => `${t.id.slice(0, 5)} ${prim(t.id)}`).join(' '), '| sucesos', e.sucesos.length, 'bosque', f.bosque.toFixed(2), 'caza', f.caza.toFixed(2), 'suelo', f.suelo.toFixed(2), 'mejora', f.mejora.toFixed(2));
  }
  mkdirSync(carpeta, { recursive: true });
  writeFileSync(`${carpeta}/mundos-${String(desde).padStart(3, '0')}.json`, JSON.stringify({ anioInicial: datos.anioInicial, tribus: datos.tribus.map((t) => t.nombre), tecnicas: datos.tecnicas.map((t) => ({ ...t, fecha: cronologia.fichas.find((f) => f.id === t.id)!.fecha })), mundos: r }));
}
