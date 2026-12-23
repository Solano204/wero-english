/**
 * Arma la subida de audio a R2 (aud/vN/) desde una carpeta de salida, sin tocar R2.
 *
 *   node scripts/subida-v2.mjs <carpeta-con-assets>     ej. ../polly_regen_22dic
 *
 * Entra solo lo que va a R2 y alguien pide:
 *   - fuera: lo que scripts/empaquetado.json deja en el APK (aud/fon/, frases 1-150), con lado() de check:media;
 *   - fuera: lo que ni medios.json ni la regla rutaLenta() piden (p. ej. una frase retirada).
 * Escribe <carpeta>/subida_v2/{frases,carpetas}.txt para `rclone copy --files-from` e imprime el conteo y los
 * dos comandos. Las frases van sueltas en la app y en aud/vN/frases/ en el bucket (rutaRemota), por eso son dos.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const origen = process.argv[2] && path.resolve(process.argv[2]);
if (!origen || !fs.existsSync(path.join(origen, 'assets', 'aud'))) {
  console.error('uso: node scripts/subida-v2.mjs <carpeta que contiene assets/aud>');
  process.exit(2);
}

const ts = createRequire(path.join(ROOT, 'package.json'))('typescript');
const fuente = ts.transpileModule(fs.readFileSync(path.join(ROOT, 'src/config/medios.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { rutaRemota, rutaLenta } = await import(`data:text/javascript;base64,${Buffer.from(fuente).toString('base64')}`);

const reglas = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/empaquetado.json'), 'utf8'));
/** Misma regla que lado() en scripts/check-media.mjs. */
function lado(ruta) {
  if (reglas.apk.carpetas.some((c) => ruta.startsWith(c))) return 'apk';
  const frase = ruta.match(/^(?:img|aud)\/(\d+)(?:_[a-z]+)*\.\w+$/);
  const { desde, hasta } = reglas.apk.frases;
  if (frase && Number(frase[1]) >= desde && Number(frase[1]) <= hasta) return 'apk';
  return reglas.porDefecto;
}

const manifiesto = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/medios.json'), 'utf8'));
const pedidos = new Set();
for (const f of manifiesto) {
  if (!f.archivo) continue;
  pedidos.add(f.archivo);
  if (/^aud\/\d+_en\.mp3$/.test(f.archivo)) pedidos.add(rutaLenta(f.archivo));
}

function recorre(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) recorre(p, out);
    else if (e.name.endsWith('.mp3')) out.push(path.relative(path.join(origen, 'assets'), p).split(path.sep).join('/'));
  }
  return out;
}

const todos = recorre(path.join(origen, 'assets', 'aud'));
const apk = todos.filter((r) => lado(r) === 'apk');
const sinPedir = todos.filter((r) => lado(r) !== 'apk' && !pedidos.has(r));
const suben = todos.filter((r) => lado(r) !== 'apk' && pedidos.has(r));

const esFrase = (r) => /^aud\/[^/]+$/.test(r);
const frases = suben.filter(esFrase);
const carpetas = suben.filter((r) => !esFrase(r));
const prefijoFrases = path.posix.dirname(rutaRemota('aud/1_en.mp3'));
const prefijoCarpetas = rutaRemota('aud/x/y.mp3').replace(/\/x\/y\.mp3$/, '');

const salida = path.join(origen, 'subida_v2');
fs.mkdirSync(salida, { recursive: true });
fs.writeFileSync(path.join(salida, 'frases.txt'), frases.map((r) => r.slice(4)).join('\n') + '\n');
fs.writeFileSync(path.join(salida, 'carpetas.txt'), carpetas.map((r) => r.slice(4)).join('\n') + '\n');

const porCarpeta = {};
for (const r of suben) {
  const k = path.posix.dirname(rutaRemota(r));
  porCarpeta[k] = (porCarpeta[k] ?? 0) + 1;
}
console.log('\nCORRIDA EN SECO (no se toca R2)\n');
for (const [k, n] of Object.entries(porCarpeta).sort()) console.log(`  ${k.padEnd(20)} ${n}`);
console.log(`\n  total                ${suben.length}`);
console.log(`  de aud/fon/          ${suben.filter((r) => r.startsWith('aud/fon/')).length}`);
const numFrase = (r) => Number(r.match(/^aud\/(\d+)_/)?.[1] ?? 0);
console.log(`  de frases 1-150      ${suben.filter((r) => numFrase(r) >= 1 && numFrase(r) <= 150).length}`);
console.log(`\n  fuera por APK        ${apk.length}`);
console.log(`  fuera por sin pedir  ${sinPedir.length}${sinPedir.length ? `: ${sinPedir.join(', ')}` : ''}`);
console.log(`\nlistas en ${salida}`);
const aud = path.join(origen, 'assets', 'aud');
const flags = '--checksum --s3-no-check-bucket --transfers 16';
console.log(`\nrclone copy "${aud}" r2:wero-medios/${prefijoFrases} --files-from "${path.join(salida, 'frases.txt')}" ${flags}`);
console.log(`rclone copy "${aud}" r2:wero-medios/${prefijoCarpetas} --files-from "${path.join(salida, 'carpetas.txt')}" ${flags}\n`);
