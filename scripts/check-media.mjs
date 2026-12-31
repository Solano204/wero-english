/**
 * Compara los medios que tienes en assets/ contra los que tus JSON
 * esperan. Dice qué falta, qué sobra y cuánto ocupa lo que ya está.
 *
 *   npm run check:media            resumen
 *   npm run check:media -- 18 22   revisa solo esas entradas
 *   npm run check:media -- --list  imprime los nombres que faltan
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { importarTs } from './lib/importarTs.mjs';

const ROOT = process.cwd();
const DATA = path.join(ROOT, 'assets/data');
const ASSETS = path.join(ROOT, 'assets');

const args = process.argv.slice(2);
const wantList = args.includes('--list');
const ids = args.filter((a) => /^\d+$/.test(a)).map(Number);

function read(f) {
  const p = path.join(DATA, f);
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}

// The bucket path and the slow-audio name come from the app itself: rutaRemota(), rutaLenta() and MEDIOS_VERSION in
// src/config/medios.ts (aud/frases/, aud/vN/, X_lento.mp3).
const ts = createRequire(path.join(ROOT, 'package.json'))('typescript');
const configMedios = ts.transpileModule(fs.readFileSync(path.join(ROOT, 'src/config/medios.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { rutaRemota, rutaLenta } = await import(`data:text/javascript;base64,${Buffer.from(configMedios).toString('base64')}`);

/* ---------- lo que los JSON esperan ---------- */

const esperado = new Map(); // ruta -> de dónde viene
const ORIGEN_PHRASAL_NUEVO = 'phrasal formas/tiempos';

function want(ruta, origen) {
  if (ruta) esperado.set(ruta, origen);
}

/** Every non-empty string under a key that starts with `audio`, at any depth. */
function audiosDe(nodo) {
  if (Array.isArray(nodo)) return nodo.flatMap(audiosDe);
  if (!nodo || typeof nodo !== 'object') return [];
  return Object.entries(nodo).flatMap(([k, v]) => (typeof v === 'string' ? (k.startsWith('audio') && v ? [v] : []) : audiosDe(v)));
}

const cat = read('catalogo.json');
if (cat?.entries) {
  for (const e of cat.entries) {
    if (ids.length && !ids.includes(e.id)) continue;
    want(e.audio_en, `entrada ${e.id}`);
    // Only English gets a slow version (shadowing); the name is the app's rule, not a row in medios.json.
    if (e.audio_en) want(rutaLenta(e.audio_en), `lento ${e.id}`);
    want(e.audio_es, `entrada ${e.id}`);
    want(e.imagen, `entrada ${e.id}`);
    for (const p of e.palabras_practica ?? []) want(p.audio, `práctica ${e.id}`);
  }
}

if (!ids.length) {
  const fon = read('fonemas.json');
  for (const f of fon?.fonemas ?? []) {
    // audio_manual: true = pendiente de grabación humana, no se espera aún.
    if (!f.audio_manual) {
      want(f.audio, `fonema ${f.id}`);
      want(f.audio_lento, `fonema ${f.id}`);
    }
    want(f.imagen, `fonema ${f.id}`);
    for (const e of f.ejemplos ?? []) want(e.audio, `fonema ${f.id}`);
    for (const p of f.pares_minimos ?? []) {
      want(p.audio_a, `par ${f.id}`);
      want(p.audio_b, `par ${f.id}`);
    }
  }
  for (const r of fon?.reglas ?? []) {
    want(r.imagen, `regla ${r.id}`);
    for (const c of r.casos ?? []) {
      for (const e of c.ejemplos ?? []) want(e.audio, `regla ${r.id}`);
    }
  }

  const err = read('errores.json');
  for (const e of err?.errores ?? []) {
    want(e.audio, `error ${e.id}`);
    want(e.audio_contraste_archivo, `error ${e.id}`);
    want(e.imagen, `error ${e.id}`);
  }

  const con = read('contracciones.json');
  for (const c of con?.cazala ?? []) {
    want(c.audio, `cázala ${c.id}`);
    want(c.audio_lento, `cázala ${c.id}`);
    want(c.audio_es, `cázala ${c.id}`);
  }


  const portadas = path.join(ROOT, 'src/theme/portadas.ts');
  if (fs.existsSync(portadas)) {
    for (const m of fs.readFileSync(portadas, 'utf8').matchAll(/'(img\/[^']+)'/g)) want(m[1], 'portadas.ts');
  }

  const sit = read('situaciones.json');
  for (const a of sit?.arquetipos ?? []) want(a.imagen, `situación ${a.id}`);
  for (const e of sit?.escenarios ?? []) want(e.imagen, `escenario ${e.id}`);

  const gram = read('gramatica.json');
  for (const t of gram?.temas ?? []) {
    for (const e of t.ejemplos ?? []) {
      want(e.audio, `gramática ${t.id}`);
      want(e.audio_es, `gramática ${t.id}`);
      want(e.audio_lento, `gramática ${t.id}`);
    }
    for (const e of [...(t.usos ?? []), ...Object.values(t.formas ?? {}).flatMap((f) => f?.ejemplos ?? [])]) {
      want(e.audio, `gramática ${t.id}`);
      want(e.audio_es, `gramática ${t.id}`);
    }
    for (const e of [...(t.formacion ?? []), ...Object.values(t.formas ?? {}).flatMap((f) => f?.tabla ?? [])]) want(e.audio, `gramática ${t.id}`);
    for (const e of Object.values(t.formas ?? {}).flatMap((f) => f?.personas ?? []).flatMap((p) => p.formas)) want(e.audio, `gramática ${t.id}`);
    for (const e of t.errores ?? []) want(e.audio_bien, `gramática ${t.id}`);
    for (const c of t.cortas ?? []) for (const r of [c.audio_pregunta, c.audio_si, c.audio_no]) want(r, `gramática ${t.id}`);
  }
  for (const p of gram?.dificiles ?? []) want(p.audio, `gramática, palabra ${p.palabra}`);
  // Derived from the topics, not from the want() calls above: every audio* field anywhere in a topic must be declared.
  // Deleting a want() fails here; deleting the content itself (a use, a form, a topic) does not.
  const sinDeclarar = (gram?.temas ?? []).flatMap((t) => audiosDe(t).filter((r) => !esperado.has(r)).map((r) => `${t.id}: ${r}`));
  if (sinDeclarar.length) {
    console.log(`\nAUDIO DE GRAMÁTICA SIN DECLARAR (${sinDeclarar.length}; falta su want()):`);
    for (const r of sinDeclarar.slice(0, 10)) console.log(`    ${r}`);
    process.exitCode = 1;
  }

  const phr = read('phrasal_verbs.json');
  for (const v of phr?.verbos ?? []) {
    want(v.audio_frase, `phrasal ${v.id}`);
    want(v.audio_frase_lento, `phrasal ${v.id}`);
    want(v.audio_significado, `phrasal ${v.id}`);
    want(v.audio_ejemplo, `phrasal ${v.id}`);
    want(v.audio_ejemplo_lento, `phrasal ${v.id}`);
    want(v.audio_traduccion, `phrasal ${v.id}`);
    for (const e of [...Object.values(v.formas ?? {}).flat(), ...(v.tiempos ?? [])]) {
      want(e?.audio, `${ORIGEN_PHRASAL_NUEVO} ${v.id}`);
      want(e?.audio_es, `${ORIGEN_PHRASAL_NUEVO} ${v.id}`);
    }
    for (const e of v.errores ?? []) want(e.audio_bien, `phrasal ${v.id}`);
  }

  // Scenario audio comes from the scenario JSONs through the app's own rule (rutaEscenario), not from medios.json.
  const { filasAudioEscenario, filasAudioOpciones } = await importarTs('src/data/escenariosRutas.ts');
  const dirEscenarios = path.join(DATA, 'escenarios');
  const archivosEscenario = fs.existsSync(dirEscenarios) ? fs.readdirSync(dirEscenarios).filter((n) => n.endsWith('.json')).sort() : [];
  for (const nombre of archivosEscenario) {
    const esc = JSON.parse(fs.readFileSync(path.join(dirEscenarios, nombre), 'utf8'));
    for (const f of [...filasAudioEscenario(esc), ...filasAudioOpciones(esc)]) want(f.archivo, `escenario ${esc.id ?? nombre}`);
  }
}

/* ---------- lo que tienes en disco ---------- */

function walk(dir, base, out = new Map()) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    // Igual que build-asset-map: las carpetas "_*" no cuentan.
    if (e.isDirectory()) {
      if (!e.name.startsWith('_')) walk(full, base, out);
    } else if (/\.(mp3|m4a|webp|png|jpg)$/i.test(e.name)) {
      const rel = path.relative(base, full).split(path.sep).join('/');
      out.set(rel, fs.statSync(full).size);
    }
  }
  return out;
}

const tengo = new Map([
  ...walk(path.join(ASSETS, 'aud'), ASSETS),
  ...walk(path.join(ASSETS, 'img'), ASSETS),
]);

/* ---------- dónde debe vivir cada medio: scripts/empaquetado.json + la foto del bucket ---------- */

// Declares, never filters: build:assets does not read this file (see docs/MEDIOS.md).
const reglas = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/empaquetado.json'), 'utf8'));
const rutaFoto = path.join(ROOT, 'scripts/r2-inventario.txt');
const enBucket = new Set(fs.existsSync(rutaFoto) ? fs.readFileSync(rutaFoto, 'utf8').split(/\r?\n/).filter(Boolean) : []);

function lado(ruta) {
  if (reglas.apk.carpetas.some((c) => ruta.startsWith(c))) return 'apk';
  const frase = ruta.match(/^(?:img|aud)\/(\d+)(?:_[a-z]+)*\.\w+$/);
  const { desde, hasta } = reglas.apk.frases;
  if (frase && Number(frase[1]) >= desde && Number(frase[1]) <= hasta) return 'apk';
  return reglas.porDefecto;
}

const enNube = (ruta) => enBucket.has(rutaRemota(ruta));

/* ---------- comparación ---------- */

const faltan = [...esperado.keys()].filter((r) => !tengo.has(r) && !enNube(r));
const sobran = [...tengo.keys()].filter((r) => !esperado.has(r));
const listos = [...esperado.keys()].filter((r) => tengo.has(r));

const bytes = listos.reduce((s, r) => s + (tengo.get(r) ?? 0), 0);
const chicos = listos.filter((r) => (tengo.get(r) ?? 0) < 3000);

console.log('');
if (esperado.size === 0) {
  console.log('Los JSON de assets/data están vacíos: nada que comparar.\n');
  process.exit(0);
}

console.log(`esperados por los JSON : ${esperado.size}`);
console.log(`ya los tienes          : ${listos.length}`);
console.log(`faltan                 : ${faltan.length}`);
console.log(`sobran en assets/      : ${sobran.length}`);
console.log(`peso de lo que hay     : ${(bytes / 1048576).toFixed(1)} MB`);

// imageSource()/audioSource() solo devuelven un módulo si la ruta está en el mapa generado por build:assets.
const dirMedios = path.join(ROOT, 'src/assets/medios');
const empaquetadas = new Set();
if (fs.existsSync(dirMedios)) {
  for (const f of fs.readdirSync(dirMedios).filter((n) => n.endsWith('.ts'))) {
    for (const m of fs.readFileSync(path.join(dirMedios, f), 'utf8').matchAll(/^\s*'((?:img|aud)\/[^']+)':/gm)) empaquetadas.add(m[1]);
  }
}
const sinEmpaquetar = [...esperado.keys()].filter((r) => /^(img|aud)\//.test(r) && tengo.has(r) && !empaquetadas.has(r));
console.log(`en el mapa empaquetado : ${listos.length - sinEmpaquetar.length} de ${listos.length} en disco`);
if (sinEmpaquetar.length) {
  console.log(`\nNO EMPAQUETADAS (imageSource/audioSource no las encuentran; corre npm run build:assets):`);
  for (const r of sinEmpaquetar.slice(0, 10)) console.log(`    ${r}`);
  if (sinEmpaquetar.length > 10) console.log(`    … y ${sinEmpaquetar.length - 10} más`);
  process.exitCode = 1;
}

const medios = [...esperado.keys()].filter((r) => /^(img|aud)\//.test(r));
const apkSinArchivo = medios.filter((r) => lado(r) === 'apk' && !tengo.has(r));
const r2SinSubir = medios.filter((r) => lado(r) === 'r2' && !enNube(r));
const r2EnDisco = medios.filter((r) => lado(r) === 'r2' && tengo.has(r));
const mb = (lista) => (lista.reduce((s, r) => s + (tengo.get(r) ?? 0), 0) / 1048576).toFixed(1);
console.log(`\nDÓNDE VIVE (scripts/empaquetado.json; foto de R2: ${enBucket.size} archivos)`);
console.log(`  en ningún lado          : ${faltan.length}`);
console.log(`  APK declarado, sin disco: ${apkSinArchivo.length}`);
console.log(`  R2 declarado, sin subir : ${r2SinSubir.length}   (aviso: sube y vuelve a sacar la foto)`);
console.log(`  R2 declarado, en disco  : ${r2EnDisco.length}, ${mb(r2EnDisco)} MB   (aviso: fase 2, siguen en el APK)`);
for (const r of apkSinArchivo.slice(0, 5)) console.log(`    APK sin disco: ${r}`);
for (const r of r2SinSubir.slice(0, 5)) console.log(`    sin subir: ${r}`);
if (faltan.length || apkSinArchivo.length) process.exitCode = 1;

// Prueba de aceptación de las corridas de audio de phrasal: en verde = los ejemplos de formas/tiempos están completos.
const phrasalNuevos = [...esperado].filter(([, origen]) => origen.startsWith(ORIGEN_PHRASAL_NUEVO));
// Same question as DÓNDE VIVE: each audio must exist on one side, disk or the R2 snapshot.
const faltanPhrasalNuevos = phrasalNuevos.filter(([r]) => !tengo.has(r) && !enNube(r));
if (faltanPhrasalNuevos.length) {
  console.log(
    `\nPHRASAL FORMAS/TIEMPOS: faltan ${faltanPhrasalNuevos.length} de ${phrasalNuevos.length} audios (ni en disco ni en R2)`
  );
  for (const [r] of faltanPhrasalNuevos.slice(0, 5)) console.log(`    ${r}`);
  process.exitCode = 1;
}

if (chicos.length) {
  console.log(`\nAVISO: ${chicos.length} archivos pesan menos de 3 KB.`);
  console.log('  Suele ser un fallo silencioso de la API que los generó.');
  for (const c of chicos.slice(0, 5)) {
    console.log(`    ${c}  ${tengo.get(c)} bytes`);
  }
}

if (sobran.length) {
  console.log(`\nSOBRAN (ningún JSON los pide):`);
  for (const s of sobran.slice(0, 10)) console.log(`    ${s}`);
  if (sobran.length > 10) console.log(`    … y ${sobran.length - 10} más`);
  console.log('  Revisa el nombre: probablemente falta o sobra un cero.');
}

if (faltan.length && wantList) {
  console.log(`\nFALTAN:`);
  for (const f of faltan) console.log(`    ${f}   (${esperado.get(f)})`);
} else if (faltan.length) {
  console.log(`\nPara ver la lista completa:  npm run check:media -- --list`);
  console.log('Primeros que faltan:');
  for (const f of faltan.slice(0, 8)) {
    console.log(`    ${f}   (${esperado.get(f)})`);
  }
}

// El mapa está partido: src/assets/bundled.ts (el índice por paquete) y un módulo por paquete en src/assets/medios/.
const mapaDir = path.join(ROOT, 'src/assets/medios');
if (listos.length > 0 && fs.existsSync(path.join(ROOT, 'src/assets/bundled.ts'))) {
  const modulos = fs.existsSync(mapaDir) ? fs.readdirSync(mapaDir).filter((n) => n.endsWith('.ts')) : [];
  const enMapa = modulos.reduce(
    (n, m) => n + (fs.readFileSync(path.join(mapaDir, m), 'utf8').match(/require\('@assets\//g) ?? []).length,
    0
  );
  if (enMapa !== tengo.size) {
    console.log(
      `\nEl mapa tiene ${enMapa} archivos y en assets/ hay ${tengo.size}.`
    );
    console.log('Corre:  npm run build:assets');
  }
}

console.log('');
