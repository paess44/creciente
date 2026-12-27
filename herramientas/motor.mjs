// El mundo de lejos, sin abrir el juego ni tocar ninguna partida: node herramientas/motor.mjs [semillas] [años] [carpeta]
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { createServer } from 'vite';

const [semillas = '20', anios = '3000', carpeta = 'salida-motor'] = process.argv.slice(2);
if (semillas.includes('-')) {
  const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  try { await (await v.ssrLoadModule('/herramientas/correr-motor.ts')).correr(semillas, anios, carpeta); } finally { await v.close(); }
} else {
  // Cada proceso se lleva unas cuantas semillas.
  const n = +semillas, partes = Math.min(n, Math.max(1, availableParallelism())), fallos = await Promise.all(Array.from({ length: partes }, (_, i) => new Promise((ok) => {
    const a = Math.floor((i * n) / partes) + 1, b = Math.floor(((i + 1) * n) / partes);
    spawn(process.execPath, [process.argv[1], `${a}-${b}`, anios, carpeta], { stdio: 'inherit' }).on('exit', (c) => ok(c));
  })));
  if (fallos.some(Boolean)) process.exit(1);
}
