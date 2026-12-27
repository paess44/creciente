// Lee lo que ha dejado `motor.mjs` y dibuja las gráficas en una sola página: node herramientas/informe-motor.mjs [carpeta] [historias.json]
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const [carpeta = 'salida-motor', cuentos] = process.argv.slice(2);
const partes = readdirSync(carpeta).filter((f) => /^mundos-\d+\.json$/.test(f)).sort().map((f) => JSON.parse(readFileSync(`${carpeta}/${f}`, 'utf8')));
const { anioInicial, tribus, tecnicas } = partes[0], mundos = partes.flatMap((p) => p.mundos).sort((a, b) => a.semilla - b.semilla);
const historias = cuentos && existsSync(cuentos) ? JSON.parse(readFileSync(cuentos, 'utf8')) : [];
const COLOR = ['#257de0', '#f47230', '#00b894'], GRIS = '#c9c8c2', TINTA = '#191919', SUAVE = '#666666', LINEA = '#e4e3dd';
const W = 760, orden = (l) => [...l].sort((a, b) => a - b), cuantil = (l, q) => orden(l)[Math.round((l.length - 1) * q)];
const num = (n) => String(Math.round(n)).replace(/(\d)(?=(\d{3})+$)/g, n >= 10000 ? '$1.' : '$1'), ac = (y) => `${num(-y)} a. C.`;
const x0 = 52, ancho = (der) => W - x0 - der, X = (a, der) => x0 + (a / 3000) * ancho(der);
const txt = (x, y, t, o = {}) => `<text x="${x}" y="${y}" fill="${o.c ?? SUAVE}" font-size="${o.s ?? 14}" text-anchor="${o.a ?? 'start'}" ${o.b ? 'font-weight="700"' : ''}>${t}</text>`;
const ejeX = (y, der) => [0, 1000, 2000, 3000].map((a) => txt(X(a, der), y, ac(anioInicial + a), { a: a ? (a === 3000 ? 'end' : 'middle') : 'start' })).join('');
const raya = (l, f) => l.map((v, i) => `${i ? 'L' : 'M'}${f(v)[0].toFixed(1)} ${f(v)[1].toFixed(1)}`).join('');
const svg = (h, d, t) => `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${t}">${d}</svg>`;

// 1. Población
const der = 118, alto = 330, techo = Math.ceil(Math.max(...mundos.flatMap((m) => m.serie.map((p) => p.gente))) / 500) * 500, Y = (n) => 16 + (1 - n / techo) * (alto - 16);
const destaca = historias.length ? historias.map((h) => h.semilla) : [], cual = (s) => destaca.indexOf(s);
const linea = (m, y, d) => raya(m.serie, (p) => [X(p.a, d), y(p.gente)]);
let g1 = '';
for (let n = 0; n <= techo; n += 500) g1 += `<path d="M${x0} ${Y(n)}H${W - der}" stroke="${LINEA}"/>${txt(x0 - 8, Y(n) + 5, num(n), { a: 'end' })}`;
for (const m of orden(mundos.map((q) => q.semilla)).map((s) => mundos.find((q) => q.semilla === s)).sort((a, b) => cual(a.semilla) - cual(b.semilla))) {
  const c = cual(m.semilla);
  g1 += `<path d="${linea(m, Y, der)}" fill="none" stroke="${c < 0 ? GRIS : COLOR[c]}" stroke-width="${c < 0 ? 1.4 : 2.4}" stroke-linejoin="round"><title>Semilla ${m.semilla}: ${m.serie.at(-1).gente} personas al final</title></path>`;
  if (c >= 0) { const f = m.serie.at(-1).gente; g1 += `<circle cx="${W - der}" cy="${Y(f)}" r="5" fill="${COLOR[c]}" stroke="#fff" stroke-width="2"/>${txt(W - der + 10, Y(f) + 5, `Semilla ${m.semilla}`, { c: TINTA, b: 1 })}`; }
}
g1 += ejeX(alto + 24, der);

// 2. Bosque, caza y suelo donde vive gente
const paneles = [['bosque', 'Bosque', 'Se clarea con leña, casas, campos y cabras.'], ['caza', 'Caza', 'Cae enseguida; se mantiene baja donde hay gente.'], ['suelo', 'Suelo', 'Intacto hasta que empiezan los campos.']];
const tierra = paneles.map(([k, t, nota]) => {
  const h = 150, y = (v) => 10 + (1 - v) * (h - 10), n = mundos[0].serie.length, banda = Array.from({ length: n }, (_, i) => { const l = mundos.map((m) => m.serie[i][k]); return { a: mundos[0].serie[i].a, b: cuantil(l, 0.1), m: cuantil(l, 0.5), c: cuantil(l, 0.9) }; });
  let d = '';
  for (const v of [0, 0.5, 1]) d += `<path d="M${x0} ${y(v)}H${W - 70}" stroke="${LINEA}"/>${txt(x0 - 8, y(v) + 5, `${v * 100} %`, { a: 'end' })}`;
  d += `<path d="${raya(banda, (p) => [X(p.a, 70), y(p.c)])}${raya([...banda].reverse(), (p) => [X(p.a, 70), y(p.b)]).replace('M', 'L')}Z" fill="${COLOR[0]}" opacity=".14"/><path d="${raya(banda, (p) => [X(p.a, 70), y(p.m)])}" fill="none" stroke="${COLOR[0]}" stroke-width="2.4"/>`;
  const f = banda.at(-1).m;
  d += `<circle cx="${W - 70}" cy="${y(f)}" r="5" fill="${COLOR[0]}" stroke="#fff" stroke-width="2"/>${txt(W - 60, y(f) + 5, `${Math.round(f * 100)} %`, { c: TINTA, b: 1 })}${k === 'suelo' ? ejeX(h + 22, 70) : ''}`;
  return `<h3>${t} <span>${nota}</span></h3>${svg(k === 'suelo' ? h + 30 : h + 6, d, t)}`;
}).join('');

// 3. Técnicas: cuándo aparece cada una y cuándo consta de verdad
const izq = 200, fin = W - 84, T = (y) => izq + (Math.max(0, Math.min(3000, y - anioInicial)) / 3000) * (fin - izq), filas = tecnicas.map((t) => ({ t, v: mundos.map((m) => m.estado.sucesos.find((s) => s.que === 'tecnica' && s.tema === t.id)).filter(Boolean).map((s) => anioInicial + s.anio) })).sort((a, b) => cuantil(a.v, 0.5) - cuantil(b.v, 0.5));
let g3 = '';
for (const a of [0, 1000, 2000, 3000]) g3 += `<path d="M${T(anioInicial + a)} 6V${filas.length * 40 + 6}" stroke="${LINEA}"/>${txt(T(anioInicial + a), filas.length * 40 + 26, num(-anioInicial - a), { a: 'middle' })}`;
filas.forEach(({ t, v }, i) => {
  const y = 26 + i * 40, [d, h] = t.fecha, a = T(d), b = T(h);
  g3 += txt(izq - 14, y + 5, t.nombre, { a: 'end', c: TINTA }) + `<rect x="${a}" y="${y - 12}" width="${Math.max(6, b - a)}" height="24" rx="4" fill="#e3e1d8"/>` + v.map((q) => `<circle cx="${T(q)}" cy="${y}" r="5" fill="${COLOR[0]}" opacity=".5"><title>${ac(q)}</title></circle>`).join('') + `<path d="M${T(cuantil(v, 0.5))} ${y - 13}v26" stroke="${TINTA}" stroke-width="2.4"/>` + txt(W, y + 5, `${v.length} de ${mundos.length}`, { a: 'end' });
});

// 4. De qué tribu viene más gente al final
const gana = tribus.map((n, i) => ({ n, v: mundos.filter((m) => { const r = m.serie.at(-1).raices; return r[i] === Math.max(...r) && r[i] > 0; }).length })), max = Math.max(...gana.map((q) => q.v));
const g4 = gana.map((q, i) => { const y = 20 + i * 34, w = (q.v / max) * 420; return txt(214, y + 5, q.n, { a: 'end', c: TINTA }) + `<path d="M228 ${y - 9}h${Math.max(0, w - 4)}q4 0 4 4v10q0 4 -4 4h${-Math.max(0, w - 4)}z" fill="${COLOR[0]}"/>` + txt(238 + w, y + 5, `${q.v}`, { c: TINTA, b: 1 }); }).join('');

const cuento = (h, i) => {
  const m = mundos.find((q) => q.semilla === h.semilla), t = Math.max(...m.serie.map((p) => p.gente)), y = (n) => 34 + (1 - n / t) * 130;
  let d = `<path d="M8 164H${W - 8}" stroke="${LINEA}"/>`;
  const x = (a) => 14 + (a / 3000) * (W - 28);
  d += `<path d="${raya(m.serie, (p) => [x(p.a), y(p.gente)])}" fill="none" stroke="${COLOR[i]}" stroke-width="2.4"/>`;
  h.puntos.forEach((p, k) => { const a = p.anio - anioInicial, q = m.serie[Math.round(a / 20)].gente; d += `<circle cx="${x(a)}" cy="${y(q)}" r="6" fill="${COLOR[i]}" stroke="#fff" stroke-width="2"/>${txt(Math.min(W - 14, Math.max(14, x(a))), y(q) - 13, `${k + 1}`, { a: 'middle', c: TINTA, b: 1, s: 16 })}`; });
  d += txt(14, 184, ac(anioInicial)) + txt(W - 14, 184, ac(anioInicial + 3000), { a: 'end' });
  return `<article><h3>${h.titulo} <span>Semilla ${h.semilla}</span></h3>${svg(190, d, h.titulo)}<ol>${h.puntos.map((p) => `<li><b>${ac(p.anio)}</b> ${p.texto}</li>`).join('')}</ol><p>${h.fin}</p></article>`;
};
const fila = (m) => { const f = m.serie.at(-1), p = (x) => `${Math.round(x * 100)} %`; return `<tr><td>${m.semilla}</td><td>${f.gente}</td><td>${Math.min(...m.serie.map((q) => q.gente))}</td><td>${f.grupos}</td><td>${p(f.bosque)}</td><td>${p(f.caza)}</td><td>${p(f.suelo)}</td></tr>`; };
const finales = mundos.map((m) => m.serie.at(-1).gente);
writeFileSync(`${carpeta}/informe.html`, `<!DOCTYPE html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>El motor del mundo</title><style>
:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;background:#fff;color:${TINTA};font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}section{max-width:840px;margin:0 auto;padding:28px 40px 20px}h1{font-size:34px;line-height:1.1;margin:0 0 8px}h2{font-size:25px;line-height:1.2;margin:0 0 6px}h3{font-size:19px;margin:20px 0 6px}h3 span{font-weight:400;font-size:15px;color:${SUAVE};margin-left:6px}p{margin:0 0 14px;max-width:70ch}svg{display:block;width:100%;height:auto;overflow:visible;font-family:inherit}article{padding-top:8px}ol{margin:8px 0 10px;padding-left:22px}li{margin:4px 0}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;font-size:14px}td,th{text-align:right;padding:5px 6px;border-bottom:1px solid ${LINEA}}.nota{color:${SUAVE};font-size:15px}@media(max-width:600px){section{padding:20px 16px}h1{font-size:28px}}</style>
<section id="gente"><h1>${mundos.length} mundos, 3.000 años cada uno</h1><p>Todos empiezan con las mismas ${mundos[0].serie[0].gente} personas en los mismos sitios. Al final hay entre ${num(Math.min(...finales))} y ${num(Math.max(...finales))}. Cada línea es una partida.</p>${svg(alto + 32, g1, 'Población de cada partida')}</section>
<section id="gana"><h2>No gana siempre la misma tribu</h2><p>En cuántas partidas viene de cada tribu la mayor parte de la gente que hay al final.</p>${svg(212, g4, 'Partidas en que cada tribu deja más descendientes')}</section>
<section id="tierra"><h2>La tierra se gasta donde se vive</h2><p>Media de las zonas con campamento, siendo 100 % lo que cabe. La línea es la partida del medio; la franja recoge 8 de cada 10.</p>${tierra}</section>
<section id="tecnicas"><h2>Cada técnica llega cuando se junta lo que hace falta</h2><p>Cada punto azul es una partida: la primera vez que alguien la aprende. La raya negra es la del medio. La franja gris es cuándo consta según las fuentes del juego. Años a. C.</p>${svg(filas.length * 40 + 34, g3, 'Cuándo aparece cada técnica')}<p class="nota">El motor no mira el año: necesita material, gente, tiempo, práctica y un motivo.</p></section>
${historias.length ? `<section id="historias"><h2>Tres historias</h2>${historias.map(cuento).join('')}</section>` : ''}
<section id="tabla"><h2>Cómo acaba cada partida</h2><div style="overflow-x:auto"><table><tr><th>Semilla</th><th>Personas</th><th>Mínimo</th><th>Grupos</th><th>Bosque</th><th>Caza</th><th>Suelo</th></tr>${mundos.map(fila).join('')}</table></div></section></html>`);
