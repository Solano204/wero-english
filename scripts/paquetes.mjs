#!/usr/bin/env node
/**
 * Los zips por sección de «Descargar todo». Nunca sube ni borra nada en R2: imprime los comandos.
 *
 *   npm run paquetes -- lista           qué archivos necesita, y el comando para traerlos del bucket a ../medios-r2
 *   npm run paquetes -- pesos           mide lo que pesa todo: compara PESOS (src/config/medios.ts) y pone el de cada pack en packs.json
 *   npm run paquetes -- armar           arma ../medios-paquetes/paquetes/ (zips + manifest.json) y dice cómo publicarlo
 *
 * Se vuelve a correr cuando cambian muchos medios. Lo que un zip todavía no traiga, la app lo baja suelto. Cada zip lleva su
 * huella en el nombre: si su contenido cambia es otro archivo, y el que no cambió no se vuelve a subir.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, importarTs } from './lib/importarTs.mjs';
import { rutasPaquete } from './lib/rutasPaquete.mjs';
import { armarZip, pesoEnZip } from './lib/zip.mjs';

const TOPE = 50 * 1_048_576;
const MEDIOS = path.resolve(ROOT, process.env.PAQUETES_MEDIOS ?? '../medios-r2');
const SALIDA = path.resolve(ROOT, process.env.PAQUETES_SALIDA ?? '../medios-paquetes');
const { leerManifestPaquetes } = await importarTs('src/domain/paquetes.ts');
const { PESOS, RUTA_PAQUETES } = await importarTs('src/config/medios.ts');

const enWsl = (p) => p.replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`).replaceAll('\\', '/');
const RCLONE = 'wsl -u root -- rclone';
const BANDERAS = '--checksum --s3-no-check-bucket';

/** En el orden en que se bajan: con las frases ya se puede estudiar. */
const SECCIONES = [
  ['frases', /^aud\/v\d+\/frases\//],
  ['escenarios', /^aud\/v\d+\/esc\//],
  ['gramatica', /^aud\/v\d+\/gram\//],
  ['phrasal', /^aud\/v\d+\/phrasal\//],
  ['imagenes', /^img\//],
  ['otros', /./],
];

function porSeccion(rutas) {
  const grupos = new Map(SECCIONES.map(([s]) => [s, []]));
  for (const r of rutas) grupos.get(SECCIONES.find(([, re]) => re.test(r))[0]).push(r);
  return grupos;
}

/** Corta una sección en partes de menos de TOPE. */
function partir(rutas) {
  const partes = [];
  let peso = Infinity;
  for (const r of rutas) {
    const suyo = pesoEnZip(r, fs.statSync(path.join(MEDIOS, r)).size);
    if (peso + suyo > TOPE) {
      partes.push([]);
      peso = 0;
    }
    partes.at(-1).push(r);
    peso += suyo;
  }
  return partes;
}

function porCarpeta(rutas) {
  const out = {};
  for (const r of rutas) (out[path.posix.dirname(r)] ??= []).push(path.posix.basename(r));
  return out;
}

function comandoTraer(rutas) {
  const lista = path.join(SALIDA, 'necesarias.txt');
  fs.mkdirSync(SALIDA, { recursive: true });
  fs.writeFileSync(lista, `${rutas.join('\n')}\n`);
  return `${RCLONE} copy r2:wero-medios "${enWsl(MEDIOS)}" --files-from "${enWsl(lista)}" --s3-no-check-bucket --transfers 32 --stats 30s --stats-one-line`;
}

function exigirMedios(rutas) {
  const faltan = rutas.filter((r) => !fs.existsSync(path.join(MEDIOS, r)));
  if (faltan.length > 0) throw new Error(`faltan ${faltan.length} de ${rutas.length} archivos en ${MEDIOS} (${faltan[0]}…). Tráelos con:\n${comandoTraer(rutas)}`);
}

/** Los tamaños que dice la app tienen que ser los del bucket. */
function pesos({ rutas, partes, packs }) {
  exigirMedios(rutas);
  const tamano = new Map(rutas.map((r) => [r, fs.statSync(path.join(MEDIOS, r)).size]));
  const real = Object.fromEntries(Object.keys(PESOS).map((p) => [p, [0, 0]]));
  for (const [r, parte] of partes) {
    real[parte][0] += 1;
    real[parte][1] += tamano.get(r);
  }
  const archivo = path.join(ROOT, 'assets/data/packs.json');
  const antes = fs.readFileSync(archivo, 'utf8');
  const datos = JSON.parse(antes);
  const suma = (lista) => lista.reduce((s, r) => s + tamano.get(r), 0);
  const nuevos = datos.packs.map((p) => ({ ...p, peso_mb: Math.round((suma(packs.get(p.id) ?? []) / 1_048_576) * 10) / 10 }));
  // Solo los números, para no reescribir el resto del archivo.
  let i = 0;
  const despues = antes.replace(/"peso_mb": [\d.]+/g, () => `"peso_mb": ${nuevos[i++].peso_mb}`);
  if (i !== nuevos.length) throw new Error(`packs.json trae ${i} peso_mb y ${nuevos.length} packs`);
  if (despues !== antes) fs.writeFileSync(archivo, despues);
  console.log(`${rutas.length} archivos, ${(suma(rutas) / 1_048_576).toFixed(1)} MB. Packs de frases: ${(suma([...new Set([...packs.values()].flat())]) / 1_048_576).toFixed(1)} MB`);
  if (JSON.stringify(real) !== JSON.stringify(PESOS)) throw new Error(`PESOS (src/config/medios.ts) no cuadra con el bucket. Pon:\n${JSON.stringify(real, null, 2)}`);
}

function armar(rutas) {
  const carpeta = path.join(SALIDA, 'paquetes');
  fs.mkdirSync(carpeta, { recursive: true });
  const paquetes = [];
  for (const [seccion, suyas] of porSeccion(rutas)) {
    for (const [i, parte] of partir(suyas).entries()) {
      const zip = armarZip(parte.map((r) => ({ nombre: r, datos: fs.readFileSync(path.join(MEDIOS, r)) })));
      const md5 = crypto.createHash('md5').update(zip).digest('hex');
      const ruta = `paquetes/${seccion}-${i + 1}-${md5.slice(0, 8)}.zip`;
      fs.writeFileSync(path.join(SALIDA, ruta), zip);
      paquetes.push({ ruta, bytes: zip.length, md5, carpetas: porCarpeta(parte) });
      console.log(`  ${ruta.padEnd(42)} ${String(parte.length).padStart(6)} archivos  ${(zip.length / 1_048_576).toFixed(1)} MB`);
    }
  }
  const texto = JSON.stringify({ paquetes });
  if (!leerManifestPaquetes(JSON.parse(texto))) throw new Error('la app no entendería este manifest');
  fs.writeFileSync(path.join(SALIDA, RUTA_PAQUETES), texto);
  // Los zips de una corrida anterior que ya nadie lista.
  const vigentes = new Set([...paquetes.map((p) => path.basename(p.ruta)), path.basename(RUTA_PAQUETES)]);
  for (const n of fs.readdirSync(carpeta)) if (!vigentes.has(n)) fs.unlinkSync(path.join(carpeta, n));
  console.log(`\n${rutas.length} archivos en ${paquetes.length} zips, ${Math.round(paquetes.reduce((s, p) => s + p.bytes, 0) / 1_048_576)} MB. Para publicarlos, en este orden:`);
  const origen = enWsl(carpeta);
  console.log(`\n1) ${RCLONE} copy "${origen}" r2:wero-medios/paquetes --exclude manifest.json ${BANDERAS} --progress`);
  console.log(`2) ${RCLONE} check "${origen}" r2:wero-medios/paquetes --one-way --exclude manifest.json ${BANDERAS}      (debe decir 0 differences)`);
  console.log(`3) ${RCLONE} copyto "${origen}/manifest.json" r2:wero-medios/${RUTA_PAQUETES} ${BANDERAS}      (el manifest, siempre al final)`);
}

try {
  const todo = await rutasPaquete();
  const { rutas } = todo;
  const orden = process.argv[2];
  if (orden === 'lista') console.log(`${rutas.length} archivos. Tráelos con:\n\n${comandoTraer(rutas)}`);
  else if (orden === 'pesos') pesos(todo);
  else if (orden === 'armar') {
    pesos(todo);
    armar(rutas);
  } else throw new Error('uso: npm run paquetes -- lista | pesos | armar');
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
