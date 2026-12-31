/**
 * Fase 2: saca del APK los medios que viven en R2, de forma reversible.
 *
 *   node scripts/fase2.mjs simular  --md5 <lista>                 (por defecto; no mueve nada)
 *   node scripts/fase2.mjs mover    --md5 <lista>                 (mueve a assets/_fuera_del_apk/)
 *   node scripts/fase2.mjs deshacer                               (los regresa, según el manifiesto)
 *   --tambien img/fon/,img/err/   trata esas carpetas como de R2 aunque empaquetado.json las deje en el APK
 *
 * Qué sale: todo archivo de assets/aud y assets/img que scripts/empaquetado.json manda a R2 (la misma regla que
 * check:media). Antes de mover cada uno se compara su MD5 con el del mismo objeto en R2 (`--md5`: la salida de
 * `rclone md5sum r2:wero-medios`). Se mueve si es idéntico en R2, si R2 tiene una versión más nueva (`--lsl`, la
 * salida de `rclone lsl r2:wero-medios`) o si está en `--usar-r2` (revisado a mano). Lo demás no se mueve y se reporta.
 *
 * Nunca borra: mover = renombrar dentro de assets/_fuera_del_apk/ con la misma ruta, y cada archivo movido queda en
 * assets/_fuera_del_apk/movidos.json con su MD5. `deshacer` los regresa verificando el MD5 y sin pisar nada que ya
 * exista. build:assets no recorre esa carpeta (solo assets/aud y assets/img). Después de mover o deshacer hay que
 * correr `npm run build:assets`.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const ASSETS = path.join(ROOT, 'assets');
const FUERA = path.join(ASSETS, '_fuera_del_apk');
const MANIFIESTO = path.join(FUERA, 'movidos.json');

const args = process.argv.slice(2);
const modo = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--')) ?? 'simular';
const opcion = (n) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
if (!['simular', 'mover', 'deshacer'].includes(modo)) {
  console.error(`modo desconocido: ${modo} (simular | mover | deshacer)`);
  process.exit(2);
}

const md5 = (archivo) => crypto.createHash('md5').update(fs.readFileSync(archivo)).digest('hex');
const mb = (b) => `${(b / 1048576).toFixed(1)} MB`;

function leerManifiesto() {
  return fs.existsSync(MANIFIESTO) ? JSON.parse(fs.readFileSync(MANIFIESTO, 'utf8')) : [];
}
function escribirManifiesto(lista) {
  fs.mkdirSync(FUERA, { recursive: true });
  fs.writeFileSync(MANIFIESTO, `${JSON.stringify(lista, null, 1)}\n`);
}

/* ---------- deshacer ---------- */

if (modo === 'deshacer') {
  const lista = leerManifiesto();
  const quedan = [];
  let regresados = 0;
  for (const m of lista) {
    const origen = path.join(ASSETS, m.ruta);
    const guardado = path.join(FUERA, m.ruta);
    if (fs.existsSync(origen)) {
      console.log(`  ya existe, no se pisa: ${m.ruta}`);
      quedan.push(m);
    } else if (!fs.existsSync(guardado) || md5(guardado) !== m.md5) {
      console.log(`  falta o cambió en _fuera_del_apk, no se regresa: ${m.ruta}`);
      quedan.push(m);
    } else {
      fs.mkdirSync(path.dirname(origen), { recursive: true });
      fs.renameSync(guardado, origen);
      regresados++;
    }
  }
  escribirManifiesto(quedan);
  console.log(`\nregresados: ${regresados} de ${lista.length}; quedan en el manifiesto: ${quedan.length}`);
  console.log('siguiente: npm run build:assets');
  process.exit(quedan.length ? 1 : 0);
}

/* ---------- qué sale (simular y mover) ---------- */

const reglas = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/empaquetado.json'), 'utf8'));
const tambien = (opcion('--tambien') ?? '').split(',').filter(Boolean);
const carpetasApk = reglas.apk.carpetas.filter((c) => !tambien.includes(c));

/** Misma regla que lado() en scripts/check-media.mjs. */
function lado(ruta) {
  if (carpetasApk.some((c) => ruta.startsWith(c))) return 'apk';
  const frase = ruta.match(/^(?:img|aud)\/(\d+)(?:_[a-z]+)*\.\w+$/);
  const { desde, hasta } = reglas.apk.frases;
  if (frase && Number(frase[1]) >= desde && Number(frase[1]) <= hasta) return 'apk';
  return reglas.porDefecto;
}
/** Misma regla que rutaRemota(), MEDIOS_VERSION e IMAGENES_RENOVADAS en src/config/medios.ts. */
const MEDIOS_VERSION = { aud: 'v2', img: '' };
const IMAGENES_RENOVADAS = {};
function rutaRemota(ruta) {
  const enBucket = /^aud\/[^/]+$/.test(ruta) ? `aud/frases/${ruta.slice(4)}` : ruta;
  const corte = enBucket.indexOf('/');
  const version = IMAGENES_RENOVADAS[ruta] ?? MEDIOS_VERSION[enBucket.slice(0, corte)];
  return version ? `${enBucket.slice(0, corte)}/${version}${enBucket.slice(corte)}` : enBucket;
}

/** Como build-asset-map.mjs: las carpetas que empiezan con «_» no cuentan. */
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!e.name.startsWith('_')) walk(full, out);
    } else if (!e.name.startsWith('.')) {
      out.push(path.relative(ASSETS, full).split(path.sep).join('/'));
    }
  }
  return out;
}

const listaMd5 = opcion('--md5');
if (!listaMd5 || !fs.existsSync(listaMd5)) {
  console.error('falta --md5 <archivo>: la salida de `rclone md5sum r2:wero-medios`');
  process.exit(2);
}
const enR2 = new Map();
for (const linea of fs.readFileSync(listaMd5, 'utf8').split(/\r?\n/)) {
  const m = linea.match(/^([0-9a-f]{32})\s+(.+)$/);
  if (m) enR2.set(m[2], m[1]);
}

const todos = [...walk(path.join(ASSETS, 'aud')), ...walk(path.join(ASSETS, 'img'))];
const salen = todos.filter((r) => lado(r) !== 'apk');
const quedan = todos.filter((r) => lado(r) === 'apk');
const peso = (lista) => lista.reduce((s, r) => s + fs.statSync(path.join(ASSETS, r)).size, 0);

/** `--lsl`: salida de `rclone lsl r2:wero-medios`. Con ella, un MD5 distinto cuenta si la copia de R2 es más nueva. */
const fechaR2 = new Map();
const listaLsl = opcion('--lsl');
if (listaLsl) {
  for (const linea of fs.readFileSync(listaLsl, 'utf8').split(/\r?\n/)) {
    const m = linea.match(/^\s*\d+ (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\.\d+ (.+)$/);
    if (m) fechaR2.set(m[2], Date.parse(`${m[1]}Z`));
  }
}
/** `--usar-r2 a,b`: rutas revisadas a mano donde la copia de R2 es la buena aunque la local sea más nueva. */
const usarR2 = new Set((opcion('--usar-r2') ?? '').split(',').filter(Boolean));

const ok = [];
const r2Nuevo = [];
const aprobados = [];
const noEnR2 = [];
const distinto = [];
for (const r of salen) {
  const remoto = enR2.get(rutaRemota(r));
  const local = path.join(ASSETS, r);
  if (!remoto) noEnR2.push(r);
  else if (remoto === md5(local)) ok.push(r);
  else if (fechaR2.get(rutaRemota(r)) > fs.statSync(local).mtimeMs) r2Nuevo.push(r);
  else if (usarR2.has(r)) aprobados.push(r);
  else distinto.push(r);
}
const seMueven = [...ok, ...r2Nuevo, ...aprobados];

const porCarpeta = (lista) => {
  const c = new Map();
  for (const r of lista) {
    const k = r.split('/').slice(0, -1).join('/');
    c.set(k, (c.get(k) ?? 0) + 1);
  }
  return [...c].sort((a, b) => b[1] - a[1]);
};

console.log(`\nFASE 2 · ${modo}${tambien.length ? ` · también fuera: ${tambien.join(' ')}` : ''}`);
console.log(`  en assets/aud + assets/img : ${todos.length} archivos, ${mb(peso(todos))}`);
console.log(`  se quedan en el APK        : ${quedan.length}, ${mb(peso(quedan))}`);
console.log(`  salen (van a R2)           : ${salen.length}, ${mb(peso(salen))}`);
console.log(`    idénticos en R2 (MD5)    : ${ok.length}, ${mb(peso(ok))}`);
console.log(`    NO están en R2           : ${noEnR2.length}, ${mb(peso(noEnR2))}`);
console.log(`    R2 más nuevo (--lsl)     : ${r2Nuevo.length}, ${mb(peso(r2Nuevo))}`);
console.log(`    aprobados (--usar-r2)    : ${aprobados.length}, ${mb(peso(aprobados))}`);
console.log(`    otro MD5, NO se mueven   : ${distinto.length}, ${mb(peso(distinto))}`);
for (const [titulo, lista] of [['no están en R2', noEnR2], ['MD5 distinto', distinto]]) {
  if (!lista.length) continue;
  console.log(`\n  ${titulo}, por carpeta:`);
  for (const [k, n] of porCarpeta(lista).slice(0, 12)) console.log(`    ${String(n).padStart(6)}  ${k}/`);
  for (const r of lista.slice(0, 15)) console.log(`      ${r}`);
  if (lista.length > 15) console.log(`      … y ${lista.length - 15} más`);
}

if (modo === 'simular') {
  console.log('\nsimulación: no se movió nada.');
  process.exit(0);
}

/* ---------- mover ---------- */

const manifiesto = leerManifiesto();
let movidos = 0;
for (const r of seMueven) {
  const destino = path.join(FUERA, r);
  if (fs.existsSync(destino)) {
    console.log(`  ya hay uno en _fuera_del_apk, no se pisa: ${r}`);
    continue;
  }
  const suma = md5(path.join(ASSETS, r));
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.renameSync(path.join(ASSETS, r), destino);
  manifiesto.push({ ruta: r, md5: suma });
  movidos++;
}
escribirManifiesto(manifiesto);
console.log(`\nmovidos a assets/_fuera_del_apk/: ${movidos}. Para regresarlos: node scripts/fase2.mjs deshacer`);
console.log('siguiente: npm run build:assets');
