/**
 * Compara el tamaño del bundle de JS (Hermes), del contenido (base, fuentes, efectos), del audio y las imágenes, y lo que
 * baja de Play cada teléfono contra scripts/presupuestos.json.
 * Sale con error si alguno se pasa; avisa si queda a menos del 3 % del tope.
 *
 *   node scripts/presupuesto.mjs                 # hace `expo export` (android, producción) y mide el .hbc y los assets
 *   node scripts/presupuesto.mjs --export dist   # mide un export ya hecho en esa carpeta
 *   node scripts/presupuesto.mjs --aab ruta.aab  # mide además la descarga real de ese AAB
 *
 * Sin --aab, si hay un AAB en android/app/build/outputs/bundle/release/ se informa su descarga con la fecha, pero no
 * cuenta como falla: es de un build anterior.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const presupuesto = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/presupuestos.json'), 'utf8'));
const args = process.argv.slice(2);
const valor = (n) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : null;
};

const archivosDe = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name))
    : [];
const huella = (archivo) => crypto.createHash('md5').update(fs.readFileSync(archivo)).digest('hex');

/** El export renombra cada archivo: el audio y las imágenes se reconocen por su contenido. */
function pesoAssets(dir) {
  const medios = new Set(['aud', 'img'].flatMap((c) => archivosDe(path.join(ROOT, 'assets', c))).map(huella));
  const total = { contenido: 0, medios: 0 };
  for (const a of archivosDe(dir)) total[medios.has(huella(a)) ? 'medios' : 'contenido'] += fs.statSync(a).size;
  return total;
}
/**
 * Lo que baja un teléfono: el módulo base comprimido con una sola arquitectura (la más pesada). El archivo AAB pesa más
 * porque trae las cuatro y sus símbolos.
 * ponytail: suma los tamaños del índice del zip; sale ~2 % arriba de lo que da `bundletool get-size total`.
 */
function pesoDescarga(aab) {
  const zip = fs.readFileSync(aab);
  const fin = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (fin < 0) throw new Error(`${aab} no es un AAB válido`);
  let pos = zip.readUInt32LE(fin + 16);
  let comun = 0;
  const porAbi = {};
  for (let i = zip.readUInt16LE(fin + 10); i > 0; i--) {
    if (zip.readUInt32LE(pos) !== 0x02014b50) throw new Error(`${aab}: índice del zip dañado`);
    const comprimido = zip.readUInt32LE(pos + 20);
    const largoNombre = zip.readUInt16LE(pos + 28);
    const nombre = zip.toString('utf8', pos + 46, pos + 46 + largoNombre);
    const abi = /^base\/lib\/([^/]+)\//.exec(nombre)?.[1];
    if (abi) porAbi[abi] = (porAbi[abi] ?? 0) + comprimido;
    else if (nombre.startsWith('base/')) comun += comprimido;
    pos += 46 + largoNombre + zip.readUInt16LE(pos + 30) + zip.readUInt16LE(pos + 32);
  }
  return comun + Math.max(0, ...Object.values(porAbi));
}
function buscar(dir, re) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      const r = buscar(p, re);
      if (r) return r;
    } else if (re.test(e.name)) return p;
  }
  return null;
}

let salida = valor('--export');
if (!salida) {
  const temporal = fs.mkdtempSync(path.join(os.tmpdir(), 'wero-export-'));
  process.on('exit', () => fs.rmSync(temporal, { recursive: true, force: true }));
  salida = temporal;
  console.log(`expo export → ${salida} …`);
  execSync(`npx expo export --platform android --output-dir "${salida}"`, {
    stdio: 'ignore',
    env: { ...process.env, NODE_ENV: 'production' },
  });
}

const hbc = buscar(salida, /\.hbc$/);
if (!hbc) {
  console.error(`No hay .hbc en ${salida}`);
  process.exit(1);
}
const assets = pesoAssets(path.join(salida, 'assets'));
const medidas = [
  ['Bundle de JS (Hermes)', fs.statSync(hbc).size, presupuesto.hermesBytes],
  ['Contenido', assets.contenido, presupuesto.assetsBytes],
  ['Audio e imágenes', assets.medios, presupuesto.mediosBytes],
];
const aab = valor('--aab');
if (aab) medidas.push(['Descarga de Play', pesoDescarga(aab), presupuesto.descargaBytes]);

const mb = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`;
let pasado = false;
for (const [nombre, real, tope] of medidas) {
  if (tope == null) {
    console.log(`  ${nombre.padEnd(24)} ${mb(real)}  (sin presupuesto: anótalo en scripts/presupuestos.json)`);
    continue;
  }
  const uso = real / tope;
  const marca = uso > 1 ? 'SE PASA' : uso > 0.97 ? 'cerca' : 'ok';
  if (uso > 1) pasado = true;
  console.log(`  ${nombre.padEnd(24)} ${mb(real)} de ${mb(tope)} (${Math.round(uso * 100)} %)  ${marca}`);
}
const anterior = path.join(ROOT, 'android/app/build/outputs/bundle/release/app-release.aab');
if (!aab && fs.existsSync(anterior)) {
  const fecha = fs.statSync(anterior).mtime.toLocaleString('es-MX');
  console.log(`  ${'Descarga de Play'.padEnd(24)} ${mb(pesoDescarga(anterior))} de ${mb(presupuesto.descargaBytes)}  (build anterior, ${fecha}; no cuenta)`);
}
if (pasado) {
  console.error('\nSe pasó un presupuesto: busca qué creció (Expo Atlas) antes de subir el tope.');
  process.exit(1);
}
