/**
 * Shadowing (src/features/shadowing):
 *
 *   npm run check:shadowing
 *
 *  - las frases salen del catálogo principal (las 3,762): cada una trae su audio en inglés, que es fila de medios.json,
 *    y el lento sale de rutaLenta(), la MISMA función de src/config/medios.ts (el hook la importa, no la copia);
 *  - el SQL del repo corre contra las migraciones reales y trae solo entradas con audio;
 *  - una frase a la vez, Siguiente da la vuelta, Modo Limpio quita las de vulgaridad 2;
 *  - grabar → detener deja una toma para comparar; sin archivo vuelve a «sin toma»;
 *  - la pantalla trae inglés grande, español chico y tenue, Oír, Lento, Grabarme, Original y tu voz, y Siguiente;
 *  - la grabación pasa por conMicrofono y se reproduce con el mismo player de voz (file://), no con uno nuevo.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const cache = new Map();
function resolver(spec, desde) {
  const base = spec.startsWith('@/') ? path.join(ROOT, 'src', spec.slice(2)) : path.resolve(path.dirname(desde), spec);
  for (const c of [`${base}.ts`, path.join(base, 'index.ts')]) if (fs.existsSync(c)) return c;
  throw new Error(`no se pudo resolver ${spec} desde ${path.relative(ROOT, desde)}`);
}
function cargar(archivo) {
  if (cache.has(archivo)) return cache.get(archivo);
  let js = ts.transpileModule(fs.readFileSync(archivo, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  js = js.replace(/(from\s+|import\()\s*(["'])([^"']+)\2/g, (_, pre, q, spec) => {
    if (!spec.startsWith('.') && !spec.startsWith('@/')) {
      throw new Error(`${path.relative(ROOT, archivo)} importa el paquete ${spec}: no es un módulo puro`);
    }
    return `${pre}"${cargar(resolver(spec, archivo))}"`;
  });
  const url = `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`;
  cache.set(archivo, url);
  return url;
}
const importar = (rel) => import(cargar(path.join(ROOT, rel)));

const dom = await importar('src/domain/shadowing.ts');
const { rutaLenta } = await importar('src/config/medios.ts');
const { SQL_ENTRADAS_SHADOWING } = await importar('src/data/repos/shadowingSql.ts');
const { entries } = JSON.parse(leer('assets/data/catalogo.json'));
const medios = new Map(JSON.parse(leer('assets/medios.json')).map((f) => [f.archivo, f]));
const activas = entries.filter((e) => e.is_canonical && !e.revisar);
const frasesDe = (modoLimpio) => dom.frasesShadowing(activas, modoLimpio, rutaLenta);

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

await prueba('todas las frases del catálogo, con inglés, español, su audio en medios.json y el lento de rutaLenta', () => {
  const frases = frasesDe(false);
  assert.equal(frases.length, activas.length);
  const porId = new Map(entries.map((e) => [e.id, e]));
  for (const f of frases) {
    assert.ok(f.en && f.es, `frase ${f.id} sin texto`);
    assert.equal(f.en, porId.get(f.id).phrase);
    assert.equal(f.es, porId.get(f.id).spanish_main);
    assert.equal(medios.get(f.audio)?.grupo, 'Catálogo EN', `${f.audio} no es audio del catálogo en inglés`);
    assert.equal(f.audioLento, rutaLenta(f.audio));
    assert.match(f.audioLento, /^aud\/\d+(_b)?_en_lento\.mp3$/);
  }
  const h = leer('src/features/shadowing/hooks/useShadowing.ts');
  assert.match(h, /import \{ rutaLenta \} from '@\/config\/medios';/);
  assert.match(h, /frasesShadowing\(entradas \?\? \[\], modoLimpio, rutaLenta\)/);
  assert.match(h, /useCarga\(entradasShadowing,/);
  assert.doesNotMatch(h, /phrasal/);
});

await prueba('el SQL trae del catálogo solo las entradas con audio', async () => {
  const { baseConMigraciones, consulta } = await import('./lib/importarTs.mjs');
  const db = await baseConMigraciones();
  const cols = consulta(db, 'PRAGMA table_info(entrada);');
  const fila = (id, audio, mas = {}) => {
    const v = Object.fromEntries(cols.map((c) => [c.name, c.notnull ? (c.type === 'INTEGER' ? 0 : '') : null]));
    Object.assign(v, { id, phrase: `p${id}`, spanish_main: `e${id}`, audio_en: audio, vulgaridad: 1, is_canonical: 1, revisar: 0, ...mas });
    db.run(`INSERT INTO entrada (${Object.keys(v).join(',')}) VALUES (${Object.keys(v).map(() => '?').join(',')});`, Object.values(v));
  };
  fila(1, 'aud/1_en.mp3');
  fila(2, null);
  fila(3, 'aud/3_en.mp3');
  fila(4, 'aud/4_en.mp3', { revisar: 1 });
  fila(5, 'aud/5_en.mp3', { is_canonical: 0 });
  const r = consulta(db, SQL_ENTRADAS_SHADOWING);
  assert.deepEqual(r.map((x) => x.id).sort(), [1, 3]);
  assert.deepEqual(Object.keys(r[0]).sort(), ['audio_en', 'id', 'phrase', 'spanish_main', 'vulgaridad']);
});

await prueba('Modo Limpio quita todas las marcadas y deja las demás', () => {
  const fuertes = new Set(activas.filter((e) => e.vulgaridad > 0).map((e) => e.id));
  assert.ok(fuertes.size > 0);
  const limpio = frasesDe(true).map((f) => f.id);
  for (const id of limpio) assert.ok(!fuertes.has(id), `la ${id} está marcada y sigue en Modo Limpio`);
  assert.equal(limpio.length + fuertes.size, frasesDe(false).length);
});

await prueba('Siguiente avanza de una en una y al final vuelve a la primera', () => {
  assert.equal(dom.siguienteIndice(0, 3), 1);
  assert.equal(dom.siguienteIndice(2, 3), 0);
  assert.equal(dom.siguienteIndice(0, 0), 0);
});

await prueba('grabar → detener deja la toma para comparar; sin archivo vuelve a «sin toma»', () => {
  assert.equal(dom.faseTrasGrabar('sin_toma', null), 'grabando');
  assert.equal(dom.faseTrasGrabar('con_toma', null), 'grabando');
  assert.equal(dom.faseTrasGrabar('grabando', 'file:///toma.m4a'), 'con_toma');
  assert.equal(dom.faseTrasGrabar('grabando', null), 'sin_toma');
});

await prueba('la pantalla: inglés grande, español chico y tenue, y los cinco botones', () => {
  const p = leer('src/features/shadowing/screens/ShadowingScreen.tsx');
  const estilo = (n) => p.match(new RegExp(`\\b${n}: \\{([^}]*)\\}`))?.[1] ?? '';
  assert.match(estilo('en'), /font\.size\.xxl/);
  assert.match(estilo('es'), /font\.size\.md/);
  assert.match(estilo('es'), /color\.textMuted/);
  for (const etiqueta of ["label=\"Oír\"", "label=\"Lento\"", "'Grabarme'", "'Original y tu voz'", "label=\"Siguiente\""]) {
    assert.ok(p.includes(etiqueta), `falta ${etiqueta}`);
  }
  assert.match(p, /<Card\b/, 'la frase va en tarjeta');
  const h = leer('src/features/shadowing/hooks/useShadowing.ts');
  assert.match(h, /audio\.play\(actual\.audioLento\)/, 'Lento usa el archivo lento, no la velocidad');
  assert.match(h, /playSequence\(\s*\[\s*\{ path: actual\.audio[\s\S]*?\{ path: toma/, 'compara el original y luego la toma');
  assert.match(h, /useCortarAudioAlSalir\(/);
});

await prueba('la grabación va dentro de conMicrofono y se oye con el player de voz (file://), sin player nuevo', () => {
  const g = leer('src/services/audio/grabacion.ts');
  assert.match(g, /conMicrofono\(/);
  assert.doesNotMatch(g, /expo-audio/);
  assert.match(leer('src/services/audio/reproductor.ts'), /relPath\.startsWith\('file:\/\/'\)/);
});

console.log(`\ncheck:shadowing ${total} pruebas ok`);
