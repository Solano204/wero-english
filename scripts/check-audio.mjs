/**
 * El blindaje del audio. Tres cosas, en orden:
 *
 *  1. DUEÑO ÚNICO: nadie fuera de src/services/audio/nativo.ts importa expo-audio, crea players
 *     (createAudioPlayer / useAudioPlayer), se suscribe a playbackStatusUpdate ni toca el modo de audio
 *     (setAudioModeAsync). Es lo que impide que vuelva la falla de 1.3.1: un player por reproducción,
 *     «quitado» con remove(), que en expo-audio 57 NO libera nada en nativo.
 *  2. CORTE AL SALIR: toda pantalla que reproduce sonido usa useCortarAudioAlSalir().
 *  3. POOL FIJO: se corre el pool de verdad con players simulados, 2000 reproducciones mezcladas, y se
 *     comprueba que se crearon exactamente los del pool y que no quedó ninguno sin liberar.
 *
 * Análisis estático de texto + una prueba en Node. No arranca la app.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fuenteDePantalla, pantallas } from './lib/pantallas.mjs';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

let fallas = 0;
const falla = (msg) => {
  console.log(`  ${msg}`);
  fallas++;
};

// ── 1. dueño único ───────────────────────────────────────────────────────

/** El único archivo que puede hablar con expo-audio. */
const DUENO = path.join(SRC, 'services', 'audio', 'nativo.ts');

const PROHIBIDO = [
  { re: /from\s+['"]expo-audio['"]/, que: 'importa expo-audio' },
  { re: /\bcreateAudioPlayer\s*\(/, que: 'llama createAudioPlayer()' },
  { re: /\buseAudioPlayer\s*\(/, que: 'llama useAudioPlayer()' },
  { re: /\bsetAudioModeAsync\s*\(/, que: 'llama setAudioModeAsync()' },
  { re: /addListener\s*\(\s*['"]playbackStatusUpdate['"]/, que: "se suscribe a 'playbackStatusUpdate'" },
];

function archivos(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) archivos(p, out);
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

const todos = archivos(SRC);
let revisados = 0;
for (const f of todos) {
  if (f === DUENO) continue;
  revisados++;
  const lineas = fs.readFileSync(f, 'utf8').split('\n');
  for (const { re, que } of PROHIBIDO) {
    // El comentario que explica POR QUÉ no se puede hacer no cuenta como hacerlo: se miran las líneas de
    // código, no las de comentario.
    if (lineas.some((l) => re.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l))) {
      falla(`${path.relative(ROOT, f)} ${que}: solo services/audio/nativo.ts puede.`);
    }
  }
}
console.log(`dueño único del audio: ${revisados} archivos revisados, ${fallas} fuera de lugar`);

// ── 2. corte al salir ────────────────────────────────────────────────────

// Pantallas donde reproducir sonido está intencionalmente fuera de este corte.
const PERMITIDAS = new Set([
  // El Diagnóstico de audio corre sus pruebas a propósito y las corta él mismo al desmontarse.
  path.join('src', 'features', 'ajustes', 'screens', 'DiagnosticoAudioScreen.tsx'),
]);

const REPRODUCE = [/\baudio\.play\w*\s*\(/, /<AudioButton\b/, /\bspeech\.listenOnce\s*\(/];
const USA_HOOK = /\buseCortarAudioAlSalir\s*\(/;

const sinCorte = [];
let pantallasConAudio = 0;

// Cada pantalla con lo que es suyo (sus hooks y su logic): el corte puede vivir en el hook de la partida.
for (const f of pantallas(ROOT)) {
  const rel = path.relative(ROOT, f);
  const src = fuenteDePantalla(f, ROOT);
  if (!REPRODUCE.some((re) => re.test(src))) continue;
  pantallasConAudio++;
  if (PERMITIDAS.has(rel)) continue;
  if (!USA_HOOK.test(src)) sinCorte.push(rel);
}

console.log(`pantallas que reproducen sonido: ${pantallasConAudio}`);
console.log(`sin useCortarAudioAlSalir(): ${sinCorte.length}`);
for (const f of sinCorte) falla(f);

// ── 3. el pool, con players simulados ────────────────────────────────────

/* Los módulos puros de src/ se transpilan en memoria y se cargan como módulos de Node (sin jest), igual
   que en check-srs.mjs; si alguno importa un paquete, la prueba avisa. Es justo lo que hace que el pool
   sea comprobable: la fábrica de players se inyecta. */
const cache = new Map();
function resolver(spec, desde) {
  const base = spec.startsWith('@/') ? path.join(SRC, spec.slice(2)) : path.resolve(path.dirname(desde), spec);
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

const pool = await importar('src/services/audio/pool.ts');
const registro = await importar('src/services/audio/registro.ts');

/** Un player simulado: cuenta lo que le piden y avisa que suena, como el de verdad. */
function fabricaFalsa() {
  const estado = { creados: 0, liberados: 0, oyentes: 0, replaces: 0, plays: 0 };
  const fabrica = {
    crear() {
      estado.creados++;
      let avisar = null;
      return {
        play: () => {
          estado.plays++;
          // El de verdad avisa un instante después; aquí de inmediato, que es lo que mide el invariante.
          avisar?.({ playing: true, currentTime: 0, duration: 1, playbackRate: 1 });
          avisar?.({ playing: false, currentTime: 1, duration: 1, playbackRate: 1 });
        },
        pause: () => undefined,
        seekTo: () => Promise.resolve(),
        setPlaybackRate: () => undefined,
        setVolumen: () => undefined,
        setMudo: () => undefined,
        replace: () => {
          estado.replaces++;
        },
        escuchar: (cb) => {
          estado.oyentes++;
          avisar = cb;
          return () => {
            estado.oyentes--;
            avisar = null;
          };
        },
        liberar: () => {
          estado.liberados++;
        },
      };
    },
  };
  return { fabrica, estado };
}

const { fabrica, estado } = fabricaFalsa();
pool.usar(fabrica);
registro.reiniciar();

// 2000 reproducciones mezcladas: voz con rutas que cambian y efectos de 8 archivos distintos, como el
// paquete de sonidos por defecto.
const RUTAS = Array.from({ length: 300 }, (_, i) => ({ uri: `audio/frase_${i}.mp3` }));
const SFX = Array.from({ length: 8 }, (_, i) => 1000 + i);
const REPRODUCCIONES = 2000;

for (let i = 0; i < REPRODUCCIONES; i++) {
  if (i % 3 === 0) {
    const modulo = SFX[i % SFX.length];
    const r = pool.sfxPara(modulo);
    const p = pool.asegurar(r, modulo);
    pool.prepararParaSonar(r, 1, false);
    p.play();
    pool.marcarTocada(r);
  } else {
    const r = pool.voz();
    const p = pool.asegurar(r, RUTAS[i % RUTAS.length]);
    pool.prepararParaSonar(r, i % 7 === 0 ? 0.72 : 1, true);
    p.play();
  }
  assert.ok(
    pool.vivos() <= registro.MAX_PLAYERS_VIVOS,
    `players vivos pasó de ${registro.MAX_PLAYERS_VIVOS} en la n.º ${i}`
  );
}

const n = registro.contadores();
const esperados = 1 + pool.RANURAS_SFX;

console.log(
  `pool: ${REPRODUCCIONES} reproducciones → ${n.playersCreados} players creados, ${estado.replaces} cambios de archivo`
);
try {
  assert.equal(n.playersCreados, esperados, `se crearon ${n.playersCreados} players y el pool es de ${esperados}`);
  assert.equal(estado.creados, esperados, 'la fábrica creó más players que el pool');
  assert.equal(n.playersVivos, esperados, 'quedaron players sin contar como vivos');
  assert.equal(n.oyentesVivos, esperados, 'hay más oyentes que players');
  assert.equal(estado.oyentes, esperados, 'quedaron oyentes nativos sueltos');
  assert.equal(n.invariantesRotas, 0, 'se rompió el invariante de players/oyentes');
  assert.equal(n.playersLiberados, 0, 'se liberó un player que seguía en uso');

  // Y al liberar todo no queda nada: ni players ni oyentes, y cada uno pasó por liberar() en nativo (que
  // es remove() + release(), lo que de verdad suelta el ExoPlayer).
  pool.liberarTodas();
  const f = registro.contadores();
  assert.equal(pool.vivos(), 0, 'quedaron ranuras con player tras liberarTodas()');
  assert.equal(f.playersLiberados, esperados, 'no se liberaron todos los players');
  assert.equal(estado.liberados, esperados, 'no se llamó liberar() en nativo para todos');
  assert.equal(estado.oyentes, 0, 'quedaron oyentes nativos tras liberarTodas()');
  assert.equal(f.oyentesVivos, 0, 'el registro quedó con oyentes vivos');

  // El vigilante: rehacer una ranura libera la vieja EN NATIVO antes de crear la nueva.
  const r = pool.voz();
  pool.asegurar(r, RUTAS[0]);
  const antes = registro.contadores();
  pool.recrear(r, 'prueba');
  const despues = registro.contadores();
  assert.equal(despues.playersLiberados, antes.playersLiberados + 1, 'recrear() no liberó el player viejo');
  assert.equal(despues.playersCreados, antes.playersCreados + 1, 'recrear() no creó el reemplazo');
  assert.equal(pool.vivos(), 1, 'recrear() dejó más de una ranura viva');
  pool.liberarTodas();

  console.log('pool: sin fugas (players creados = tamaño del pool, oyentes = players, todo liberado)');
} catch (e) {
  falla(e instanceof Error ? e.message : String(e));
}

process.exit(fallas === 0 ? 0 : 1);
