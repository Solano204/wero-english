/**
 * La app sin internet: que nunca se quede muda ni en blanco.
 *
 *   npm run check:sin-internet
 *
 *  A. `textoDeAudio` (la real) dice, para cada audio de assets/medios.json y de Aventura, lo mismo que se grabó.
 *  B. el reproductor real, con red, archivos y voces simulados: suena la grabación si está, la voz del teléfono si no,
 *     nunca las dos, y se calla al cancelar, al pausar y al salir.
 *  C. «Descargar todo» (el real): baja cada archivo una vez, se pausa, espera la red, sigue y termina.
 *  D. lo que se ve: botón, aviso al entrar a una actividad y tarjeta de la descarga.
 *  E. Gramática (audio, español y pronunciación), Cázala, Modo oído y Sonidos: lo que se ve y lo que suena al tocar.
 *  F. lo que necesita internet (hablar con Wero, clips, planes) lo dice antes de empezar.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, cacheDe, importarTs, leer, requerir } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';

/** Audios cuyo texto en pantalla cambió un poco después de grabarse: se revisaron a mano y dicen lo mismo. */
const REVISADOS = new Set(['aud/1_es.mp3', 'aud/631_es.mp3', 'aud/gram/g_35_uso4.mp3', 'aud/gram/g_110_uso4.mp3', 'aud/gram/g_92_int2_es.mp3']);
const json = (rel) => JSON.parse(leer(rel));
const datos = (n) => json(`assets/data/${n}.json`);
const g = (globalThis.__si = {
  contenido: {
    gramatica: datos('gramatica'),
    phrasal: datos('phrasal_verbs'),
    contracciones: datos('contracciones'),
    cazalaEntradas: datos('cazala_entradas'),
    errores: datos('errores'),
    fonemas: datos('fonemas'),
    situaciones: datos('situaciones'),
  },
  crudos: Array.from({ length: 15 }, (_, i) => datos(`escenarios/esc_${String(i + 1).padStart(2, '0')}`)),
  red: { type: 'WIFI', isConnected: true },
  voces: [],
  habla: [],
  paradas: 0,
  local: new Set(),
  llega: async () => null,
  guardado: new Map(),
  bajadas: [],
  descargar: async () => true,
  consentimiento: true,
  enTelefono: [],
  // Lo que de verdad viene en el APK (mapa de build:assets).
  empaquetados: new Set(
    fs.readdirSync(path.join(ROOT, 'src/assets/medios')).flatMap((f) => [...leer(`src/assets/medios/${f}`).matchAll(/^ {2}'([^']+)': \d+,$/gm)].map((m) => m[1])),
  ),
});

const SQL = await requerir('sql.js')();
const base = new SQL.Database(fs.readFileSync(path.join(ROOT, 'assets/data/catalogo.db')));
g.consultar = (sql, params = []) => {
  const st = base.prepare(sql);
  st.bind(params);
  const filas = [];
  while (st.step()) filas.push(st.getAsObject());
  st.free();
  return filas;
};

const cache = cacheDe({
  'expo-network': `const g = globalThis.__si;
    export const NetworkStateType = { NONE: 'NONE', WIFI: 'WIFI', ETHERNET: 'ETHERNET', CELLULAR: 'CELLULAR' };
    export const addNetworkStateListener = (o) => { g.cambiarRed = o; };
    export const getNetworkStateAsync = async () => g.red;`,
  'expo-speech': `const g = globalThis.__si;
    export const getAvailableVoicesAsync = async () => g.voces;
    export const speak = (texto, o) => { g.habla.push({ texto, ...o }); };
    export const stop = async () => { g.paradas++; };`,
  '@react-native-async-storage/async-storage': `const g = globalThis.__si;
    export default { getItem: async (k) => g.guardado.get(k) ?? null, setItem: async (k, v) => { g.guardado.set(k, v); } };`,
  'src/data/contenido.ts': 'export const loadContent = () => globalThis.__si.contenido;',
  'src/data/escenarios.ts': `const g = globalThis.__si;
    export const getEscenarios = () => g.escenarios;
    export const getEscenario = (id) => g.escenarios.find((e) => e.id === id) ?? null;`,
  'src/data/cliente.ts': `const g = globalThis.__si;
    export const getDb = async () => ({ getAllAsync: async (s, p) => g.consultar(s, p), getFirstAsync: async (s, p) => g.consultar(s, p)[0] ?? null });`,
  'src/data/repos/medios.ts': 'export const rutasDescargadas = async () => globalThis.__si.enTelefono;',
  'src/services/fallas.ts': 'export const registrarFalla = async (e) => { throw e; };',
  'src/services/cuenta/consentimiento.ts': 'export const vigente = async () => globalThis.__si.consentimiento;',
  'src/services/audio/sesion.ts': 'export const asegurarAudioListo = async () => {};',
  // Aquí faltan menos archivos de los que justifican un paquete: bajan sueltos. Los paquetes, en check:paquetes.
  'src/services/paquetesZip.ts': `const no = async () => { throw new Error('pidió un paquete para unos cuantos archivos'); };
    export { no as pedirPaquetes, no as bajarPaquete, no as sacarPaquete };`,
  'src/services/media.ts': `const g = globalThis.__si;
    const oyentes = new Set();
    g.avisarMedios = () => oyentes.forEach((o) => o());
    export const suscribir = (o) => { oyentes.add(o); return () => oyentes.delete(o); };
    export const estaLocal = (r) => g.local.has(r);
    export const resolve = async (r) => (g.local.has(r) ? { kind: 'file', uri: r } : g.llega(r));
    export const isBundled = (r) => /^aud\\/fon\\/|^img\\/(wero|juegos|mundos|reg|sit)\\//.test(r) || Number(/^(?:aud|img)\\/(\\d+)[_.]/.exec(r)?.[1] ?? 151) <= 150 || g.empaquetados.has(r);
    export const redPermite = () => g.red.isConnected && g.red.type === 'WIFI';
    export const descargar = async (r) => { g.bajadas.push(r); return g.descargar(r); };`,
});

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}
const respiro = (ms = 5) => new Promise((r) => setTimeout(r, ms));

const rutasEsc = await importarTs('src/data/escenariosRutas.ts', cache);
g.escenarios = g.crudos.map(rutasEsc.conRutasDeAudio);
const { textoDeAudio } = await importarTs('src/services/audio/textoDeAudio.ts', cache);
const telefono = await importarTs('src/services/audio/vozTelefono.ts', cache);
const red = await importarTs('src/services/conexion.ts', cache);
const pool = await importarTs('src/services/audio/pool.ts', cache);
const voz = await importarTs('src/services/audio/reproductor.ts', cache);
const { rutaRemota, PAQUETE_ARCHIVOS } = await importarTs('src/config/medios.ts', cache);

console.log('A. qué dice cada audio');

const soloLetras = (t) => t.toLowerCase().replace(/<[^>]*>/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** Sin espacios: «voz cache» y «vozcache» suenan igual; lo que se compara es qué palabras se dicen. */
const compacto = (t) => soloLetras(t).replace(/ /g, '');

await prueba('cada audio del contenido se lee con el mismo texto que se grabó', async () => {
  const filas = json('assets/medios.json').filter((r) => r.tipo === 'audio' && telefono.idiomaDeAudio(r.archivo));
  assert.ok(filas.length > 14_000, `solo ${filas.length} audios: medios.json no se leyó completo`);
  const malos = [];
  // Traducciones que se grabaron con la explicación pegada y hoy se leen sin ella (REPORTE-EXPLICACIONES.md).
  const acortadas = [];
  let sinTexto = 0;
  const enUso = new Set();
  const recoger = (n) => { if (typeof n === 'string') enUso.add(n); else if (n && typeof n === 'object') Object.values(n).forEach(recoger); };
  recoger(g.contenido);
  for (const r of filas) {
    const dice = await textoDeAudio(r.archivo);
    if (dice === null) {
      // Un audio que ya nadie usa (de una frase o ejemplo retirado) no tiene por qué tener texto.
      if (enUso.has(r.archivo)) malos.push(`${r.archivo}: sin texto`);
      else sinTexto++;
    } else if (/^aud\/\d+_es\.mp3$/.test(r.archivo) && compacto(dice) !== compacto(r.texto.replace(/\([^)]*\)/g, '')) && compacto(r.texto).startsWith(compacto(dice))) {
      acortadas.push(r.archivo);
    } else if (!REVISADOS.has(r.archivo) && compacto(dice) !== compacto(r.texto.replace(/\([^)]*\)/g, ''))) malos.push(`${r.archivo}: «${dice}» ≠ «${r.texto}»`);
    if (/[*/→]|\(/.test(dice ?? '')) malos.push(`${r.archivo}: se leería un símbolo en «${dice}»`);
  }
  assert.ok(acortadas.length <= 32, `${acortadas.length} traducciones más cortas que su audio`);
  console.log(`      ${filas.length} audios, ${sinTexto} sin uso, ${acortadas.length} acortadas, ${malos.length} distintos`);
  assert.equal(malos.length, 0, `\n${malos.slice(0, 40).join('\n')}`);
});

await prueba('las 15 aventuras: línea del personaje, opción, respuesta y final', async () => {
  for (const esc of g.crudos) {
    for (const f of [...rutasEsc.filasAudioEscenario(esc), ...rutasEsc.filasAudioOpciones(esc)]) {
      assert.equal(compacto((await textoDeAudio(f.archivo)) ?? ''), compacto(f.texto), f.archivo);
    }
  }
});

await prueba('el idioma sale de la ruta; un sonido suelto y una grabación propia no se dicen', () => {
  for (const r of json('assets/medios.json')) {
    if (r.tipo !== 'audio') continue;
    const esperado = /^Fonemas · sonido/.test(r.grupo) ? null : r.voz === 'es' || r.grupo === 'Catálogo ES' ? 'es' : 'en';
    assert.equal(telefono.idiomaDeAudio(r.archivo), esperado, r.archivo);
  }
  assert.equal(telefono.idiomaDeAudio('file:///mia.m4a'), null);
  assert.equal(telefono.idiomaDeAudio(null), null);
});

console.log('\nB. el reproductor sin red');

const nativo = { plays: 0 };
pool.usar({
  crear: () => {
    let oyente = () => {};
    return {
      play() { nativo.plays++; oyente({ playing: true, currentTime: 0, duration: 1, playbackRate: 1 }); },
      pause() { oyente({ playing: false, currentTime: 0, duration: 1, playbackRate: 1 }); },
      seekTo: async () => {}, setPlaybackRate() {}, setVolumen() {}, setMudo() {}, replace() {}, liberar() {},
      escuchar(cb) { oyente = cb; return () => {}; },
    };
  },
});
const VOCES = [
  { identifier: 'es-es-x-eea-local', language: 'es-ES' }, { identifier: 'es-us-x-esd-local', language: 'es-US' },
  { identifier: 'en-us-x-tpc-network', language: 'en-US' }, { identifier: 'en-gb-x-rjs-local', language: 'en-GB' },
  { identifier: 'en-us-x-tpc-local', language: 'en-US' },
];
const FRASE = 'aud/200_en.mp3';
const [{ en: EN, es: ES }] = g.consultar('SELECT phrase_tts AS en, spanish_main AS es FROM entrada WHERE id = 200;');
const limpio = (t) => t.replace(/\s*\([^)]*\)/g, '');
const sinRed = (si) => { g.red = si ? { type: 'NONE', isConnected: false } : { type: 'WIFI', isConnected: true }; g.cambiarRed(g.red); };
const reiniciar = () => { voz.cancelar(); g.habla = []; g.paradas = 0; nativo.plays = 0; g.local.clear(); g.llega = async () => null; };
await red.escucharRed();

await prueba('sin red y sin archivo: habla el teléfono, en inglés de Estados Unidos, con una voz que no pide internet', async () => {
  g.voces = VOCES;
  await telefono.prepararVoces();
  sinRed(true);
  reiniciar();
  const t = Date.now();
  assert.equal(await voz.play(FRASE), true);
  assert.ok(Date.now() - t < 500, 'sin red no se espera a una descarga que no va a llegar');
  assert.equal(g.habla.length, 1);
  assert.equal(g.habla[0].texto, limpio(EN));
  assert.equal(g.habla[0].voice, 'en-us-x-tpc-local');
  assert.equal(nativo.plays, 0);
  assert.equal(voz.isPlaying(), true);
  g.habla[0].onDone();
  assert.equal(voz.isPlaying(), false);
});

await prueba('el español con voz en español, y «Lento» más despacio', async () => {
  reiniciar();
  await voz.play('aud/200_es.mp3');
  assert.equal(g.habla[0].texto, limpio(ES));
  assert.equal(g.habla[0].voice, 'es-us-x-esd-local');
  await voz.playSlow(FRASE);
  assert.ok(g.habla[1].rate < 1, 'lento a velocidad normal');
});

await prueba('con el archivo en el teléfono suena la grabación, no el teléfono', async () => {
  reiniciar();
  g.local.add(FRASE);
  assert.equal(await voz.play(FRASE), true);
  assert.equal(nativo.plays, 1);
  assert.equal(g.habla.length, 0);
});

await prueba('con red y sin descargar: si llega pronto suena la grabación; si tarda, el teléfono, y no se enciman', async () => {
  reiniciar();
  sinRed(false);
  g.llega = async (r) => (await respiro(50), { kind: 'file', uri: r });
  await voz.play(FRASE);
  assert.deepEqual([nativo.plays, g.habla.length], [1, 0]);
  reiniciar();
  g.llega = async (r) => (await respiro(1500), { kind: 'file', uri: r });
  assert.equal(await voz.play(FRASE), true);
  await respiro(500);
  assert.deepEqual([nativo.plays, g.habla.length], [0, 1], 'la grabación que llegó tarde no puede sonar encima');
});

await prueba('otra frase, cancelar y pausar callan al teléfono; reanudar repite la frase', async () => {
  reiniciar();
  sinRed(true);
  await voz.play(FRASE);
  await voz.play('aud/201_en.mp3');
  assert.equal(g.paradas, 1, 'la primera frase siguió sonando debajo de la segunda');
  g.habla[0].onStopped();
  assert.equal(voz.isPlaying(), true, 'el aviso tardío de la primera apagó la segunda');
  voz.pauseFrase();
  assert.equal(voz.isPlaying(), false);
  assert.equal(voz.resumeFrase(), true);
  assert.equal(g.habla.length, 3);
  assert.equal(g.habla[2].texto, g.habla[1].texto);
  voz.cancelar();
  assert.equal(voz.isPlaying(), false);
  assert.equal(voz.resumeFrase() && g.habla.length > 3, false, 'tras cancelar no hay nada que reanudar con el teléfono');
});

await prueba('playAndWait espera a que el teléfono termine (Modo oído)', async () => {
  reiniciar();
  let termino = false;
  const p = voz.playAndWait(FRASE).then((ok) => ((termino = true), ok));
  await respiro(120);
  assert.equal(termino, false, 'siguió con lo que sigue sin que acabara la frase');
  const { pos, dur } = voz.progresoFrase();
  assert.ok(dur > 0 && pos >= 0 && pos <= dur);
  g.habla[0].onDone();
  assert.equal(await p, true);
});

await prueba('una voz que falla cede a la siguiente; sin ninguna en inglés no truena y queda anotado', async () => {
  reiniciar();
  await voz.play(FRASE);
  g.habla[0].onError();
  assert.equal(g.habla[1].voice, 'en-gb-x-rjs-local');
  g.habla[1].onError();
  assert.equal(g.habla[2].voice, 'en-us-x-tpc-network');
  g.habla[2].onError();
  assert.equal(voz.isPlaying(), false);
  assert.equal(telefono.vozFaltante(), 'en');
  assert.equal(telefono.puedeDecir(FRASE), false);
  assert.equal(await voz.play(FRASE), false);
  assert.equal(telefono.puedeDecir('aud/200_es.mp3'), true);
  await telefono.prepararVoces();
  assert.equal(telefono.puedeDecir(FRASE), true, 'al volver a la app se pregunta otra vez');
});

console.log('\nC. descargar todo');

const paquete = await importarTs('src/services/paqueteCompleto.ts', cache);
const rutas = await paquete.rutasDelPaquete();

await prueba('el paquete trae todo lo que la app puede pedir, sin repetir, y todo existe en R2', () => {
  assert.equal(new Set(rutas).size, rutas.length);
  const enR2 = new Set(leer('scripts/r2-inventario.txt').split(/\r?\n/));
  const faltan = rutas.filter((r) => !enR2.has(rutaRemota(r)));
  assert.equal(faltan.length, 0, `no están en el bucket: ${faltan.slice(0, 8).join(', ')} (${faltan.length})`);
  for (const r of ['aud/200_en.mp3', 'aud/200_en_lento.mp3', 'img/200.webp', 'aud/esc/esc01_a1n1.mp3', 'img/aventura/esc_01_a1.webp']) {
    assert.ok(rutas.includes(r), `falta ${r}`);
  }
  assert.ok(Math.abs(rutas.length - PAQUETE_ARCHIVOS) < PAQUETE_ARCHIVOS * 0.05, `PAQUETE_ARCHIVOS dice ${PAQUETE_ARCHIVOS} y son ${rutas.length}`);
  const primeraImagen = rutas.findIndex((r) => r.startsWith('img/'));
  assert.ok(rutas.slice(primeraImagen).every((r) => r.startsWith('img/')), 'los audios van primero');
});

/** Para no bajar los miles en la prueba: en el teléfono ya está todo menos estos. */
const PENDIENTES = 40;
g.enTelefono = rutas.slice(0, -PENDIENTES);
sinRed(false);

await prueba('sin permiso de descargas no se pide nada', async () => {
  g.consentimiento = false;
  await paquete.descargarTodo();
  assert.equal(g.bajadas.length, 0);
  g.consentimiento = true;
});

await prueba('pausar detiene; seguir termina sin repetir archivos', async () => {
  g.descargar = async (r) => (await respiro(2), g.enTelefono.push(r), true);
  const p = paquete.descargarTodo();
  while (g.bajadas.length < 10) await respiro(1);
  await paquete.pausarPaquete();
  await p;
  const alPausar = g.bajadas.length;
  await respiro(30);
  assert.equal(g.bajadas.length, alPausar, 'siguió bajando en pausa');
  assert.ok(alPausar < PENDIENTES);
  assert.equal(paquete.estadoPaquete().fase, 'pausado');
  await paquete.descargarTodo();
  assert.equal(paquete.estadoPaquete().fase, 'completo');
  assert.equal(paquete.estadoPaquete().hechos, rutas.length);
  assert.equal(new Set(g.bajadas).size, g.bajadas.length, 'bajó dos veces el mismo archivo');
  assert.equal(g.bajadas.length, PENDIENTES);
});

await prueba('pausar y seguir enseguida no la deja detenida', async () => {
  g.enTelefono = rutas.slice(0, -PENDIENTES);
  g.bajadas = [];
  const p = paquete.descargarTodo();
  while (g.bajadas.length < 6) await respiro(1);
  await paquete.pausarPaquete();
  await paquete.descargarTodo();
  await p;
  while (paquete.estadoPaquete().fase === 'bajando') await respiro(2);
  assert.equal(paquete.estadoPaquete().fase, 'completo');
});

await prueba('se va la red a medias: espera, y al volver sigue sola y termina', async () => {
  g.enTelefono = rutas.slice(0, -PENDIENTES);
  g.bajadas = [];
  g.descargar = async (r) => {
    await respiro(1);
    if (g.bajadas.length === 12) sinRed(true);
    if (!g.red.isConnected) return false;
    g.enTelefono.push(r);
    return true;
  };
  await paquete.descargarTodo();
  assert.equal(paquete.estadoPaquete().fase, 'esperando');
  assert.match(g.guardado.get('wero:paquete-completo'), /"quiere":true/, 'si se cierra la app, la descarga se olvida');
  g.descargar = async (r) => (g.enTelefono.push(r), true);
  sinRed(false);
  g.avisarMedios();
  while (paquete.estadoPaquete().fase !== 'completo') await respiro(2);
  assert.equal(new Set(g.enTelefono).size, rutas.length);
});

await prueba('sin red se queda anotada; con el servidor caído se rinde y lo dice', async () => {
  g.enTelefono = rutas.slice(0, -PENDIENTES);
  g.bajadas = [];
  sinRed(true);
  await paquete.descargarTodo();
  assert.equal(paquete.estadoPaquete().fase, 'esperando');
  assert.equal(g.bajadas.length, 0);
  sinRed(false);
  g.descargar = async () => false;
  await paquete.descargarTodo();
  assert.equal(paquete.estadoPaquete().fase, 'fallo');
  assert.ok(g.bajadas.length < 20, 'insistió con cada archivo contra un servidor caído');
  await paquete.revisarPaquete();
  assert.equal(paquete.estadoPaquete().fase, 'fallo', 'al volver a Descargas debe seguir ofreciendo «Volver a intentar», no decir que espera wifi');
  sinRed(true);
  await paquete.revisarPaquete();
  assert.equal(paquete.estadoPaquete().fase, 'esperando');
  sinRed(false);
});

await prueba('pausar justo al empezar la deja en pausa, no «bajando» sin bajar nada', async () => {
  g.descargar = async (r) => (g.enTelefono.push(r), true);
  g.bajadas = [];
  await paquete.pausarPaquete();
  const p = paquete.descargarTodo();
  await Promise.resolve();
  while (!g.guardado.get('wero:paquete-completo').includes('"quiere":true')) await Promise.resolve();
  await Promise.resolve();
  const pausa = paquete.pausarPaquete();
  await Promise.all([p, pausa]);
  await respiro(10);
  assert.equal(paquete.estadoPaquete().fase, 'pausado');
  assert.equal(g.bajadas.length, 0);
});

await prueba('se ofrece la primera vez, no tras «Ahora no», y otra vez a los 14 días', async () => {
  await paquete.pausarPaquete();
  assert.equal(await paquete.tocaOfrecer(), true);
  await paquete.ahoraNo();
  assert.equal(await paquete.tocaOfrecer(), false);
  assert.equal(await paquete.tocaOfrecer(Date.now() + 15 * 86_400_000), true);
});

console.log('\nD. lo que se ve');

const ui = (s) => ({ 'src/theme/index.ts': cualquiera(), 'src/shared/ui/Icon.tsx': { Icon: () => null }, 'src/services/haptics.ts': cualquiera(), 'expo-linear-gradient': { LinearGradient: 'View' }, 'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }, ...s });

await prueba('el botón de audio suena con la voz del teléfono; sin archivo ni voz se apaga y dice por qué', () => {
  const s = { hay: false, voz: true, tocados: [] };
  const mundo = crearMundo(ui({
    'src/shared/ui/Presionable.tsx': { Presionable: ({ children, ...p }) => mundo.jsx('Pressable', { ...p, children }) },
    'src/shared/hooks/useHayMedio.ts': { useHayMedio: () => s.hay },
    'src/services/audio/vozTelefono.ts': { suscribirVoz: () => () => {}, puedeDecir: () => s.voz },
    'src/services/audio.ts': { play: async (r) => s.tocados.push(r), playSlow: async (r) => s.tocados.push(`${r} lento`) },
  }));
  const { AudioButton } = mundo.cargar('src/shared/ui/AudioButton.tsx');
  const boton = (extra) => mundo.aplanar(mundo.montar(mundo.jsx(AudioButton, { path: FRASE, label: 'Escuchar', ...extra }))).find((n) => n.props?.onPress);
  assert.equal(boton().props.disabled, false);
  boton().props.onPress();
  boton({ slow: true, label: 'Lento' }).props.onPress();
  assert.deepEqual(s.tocados, [FRASE, `${FRASE} lento`]);
  s.voz = false;
  assert.equal(boton().props.disabled, true);
  assert.match(mundo.textoDe(boton()), /sin descargar/);
  assert.match(boton().props.accessibilityHint, /internet/);
});

await prueba('el aviso sale al entrar sin red a una actividad, una vez, con sus dos botones', async () => {
  const s = { sinRed: true, ruta: 'Cazala', permiso: true, nav: [], descargas: 0 };
  let faltar;
  const mundo = crearMundo(ui({
    'src/services/cuenta/consentimiento.ts': { vigente: async () => s.permiso },
    'src/services/fallas.ts': { registrarFalla: (e) => { throw e; } },
    'src/services/faltaAudio.ts': { alFaltarAudio: (o) => ((faltar = o), () => {}) },
    'src/services/paqueteCompleto.ts': { descargarTodo: async () => void s.descargas++ },
    'src/shared/navegacion/navigationRef.ts': { navigate: (...a) => s.nav.push(a), navigationRef: { isReady: () => true, getCurrentRoute: () => ({ name: s.ruta }), addListener: () => () => {} } },
    'src/shared/hooks/useSinConexion.ts': { useSinConexion: () => s.sinRed },
    'src/shared/ui/Button.tsx': { Button: ({ label, onPress }) => mundo.jsx('Pressable', { onPress, label, children: label }) },
    'src/shared/ui/Hoja.tsx': { Hoja: ({ visible, children }) => (visible ? children : null) },
  }));
  const { AvisoActividad } = mundo.cargar('src/app/AvisoActividad.tsx');
  const ver = () => mundo.aplanar(mundo.montar(mundo.jsx(AvisoActividad, {})));
  const texto = () => ver().map((n) => n.texto ?? '').join(' ');
  const tocar = (label) => ver().find((n) => n.props?.label === label).props.onPress();
  assert.equal(texto(), '');
  faltar();
  assert.match(texto(), /Para escuchar esta actividad necesitas descargar sus audios\. Sin conexión puedes seguir con la voz del teléfono\./);
  tocar('Seguir con voz del teléfono');
  faltar();
  assert.equal(texto(), '', 'el aviso salió dos veces en la misma actividad');
  s.ruta = 'Settings';
  faltar();
  assert.equal(texto(), '', 'salió en una pantalla que no es de práctica');
  s.ruta = 'EarMode';
  faltar();
  tocar('Descargar cuando tenga internet');
  await respiro();
  assert.equal(s.descargas, 1);
  assert.match(texto(), /En cuanto haya internet/);
  tocar('Seguir');
  s.ruta = 'Aventura';
  s.permiso = false;
  faltar();
  tocar('Descargar cuando tenga internet');
  await respiro();
  assert.deepEqual(s.nav, [['Downloads', { descargar: true }]]);
});

await prueba('la tarjeta de la descarga dice qué pasa en cada momento', () => {
  const s = { fase: 'quieto', hechos: 0, total: 100, bytesFaltan: 200 * 1_048_576, sinRed: false };
  const mundo = crearMundo(ui({
    'src/services/paqueteCompleto.ts': { pausarPaquete: async () => {} },
    'src/services/fallas.ts': { sinEsperar() {} },
    'src/shared/hooks/usePaquete.ts': { usePaquete: () => ({ ...s }) },
    'src/shared/hooks/useSinConexion.ts': { useSinConexion: () => s.sinRed },
    'src/shared/ui/index.ts': { Icon: () => null, ProgressBar: () => null, Card: ({ children }) => children, Button: ({ label }) => mundo.jsx('Text', { children: `[${label}]` }) },
  }));
  const { TarjetaPaquete } = mundo.cargar('src/features/ajustes/components/TarjetaPaquete.tsx');
  const texto = (cambio) => (Object.assign(s, cambio), mundo.aplanar(mundo.montar(mundo.jsx(TarjetaPaquete, { onDescargar() {} }))).map((n) => n.texto ?? '').join(' '));
  assert.match(texto({}), /200 MB.*\[Descargar todo\]/);
  assert.match(texto({ fase: 'bajando', hechos: 40 }), /40 de 100 archivos.*\[Pausar\]/);
  assert.match(texto({ fase: 'pausado' }), /En pausa.*\[Seguir descargando\]/);
  assert.match(texto({ fase: 'esperando' }), /Esperando wifi/);
  assert.match(texto({ sinRed: true }), /No hay conexión/);
  assert.match(texto({ fase: 'fallo' }), /\[Volver a intentar\]/);
  assert.doesNotMatch(texto({ fase: 'completo' }), /\[/);
});

console.log('\nE. Gramática, Cázala, Modo oído y Sonidos');

const temas = g.contenido.gramatica.temas;
const { dificiles } = g.contenido.gramatica;
const gram = await importarTs('src/domain/gramatica.ts', cache);

await prueba('Gramática: cada uso, renglón de tabla, regla y ejemplo se oye; los usos traen su español', () => {
  const mudos = temas.flatMap((t) => [
    ...(t.usos ?? []).filter((u) => !u.audio).map((u) => u.ejemplo),
    ...Object.values(t.formas ?? {}).flatMap((f) => (f?.tabla ?? []).filter((r) => !r.audio).map((r) => r.forma)),
    ...(t.formacion ?? []).filter((f) => !f.audio).map((f) => f.ejemplo),
    ...t.ejemplos.filter((e) => !e.audio).map((e) => e.en),
  ]);
  // Revisados uno por uno: son texto en español o esquemas («sujeto → verbo → objeto»), no una frase que se diga.
  assert.equal(mudos.length, 15, mudos.join('\n'));
  const sinEspanol = temas.flatMap((t) => (t.usos ?? []).filter((u) => !u.ejemplo_es).map((u) => u.ejemplo));
  assert.deepEqual(sinEspanol, ['dígito por dígito', 'clima, fin de semana, tráfico, deportes, comida']);
});

await prueba('una frase en inglés dentro de una explicación sale con su significado; la más larga gana y la ya aclarada no se repite', () => {
  const so = temas.find((t) => t.id === 'g_61');
  const de = (texto) => gram.glosasDe(texto, so.glosas).map((x) => x.en);
  assert.deepEqual(de("Nunca **Neither don't I**."), ["Neither don't I"]);
  assert.deepEqual(de('Me too y Me neither siempre funcionan'), ['Me too', 'Me neither']);
  assert.deepEqual(de('So do I (yo también)'), []);
  assert.deepEqual(gram.glosasDe('Se dice Neither do I.', [{ en: 'do I' }, { en: 'Neither do I' }]).map((x) => x.en), ['Neither do I']);
  assert.deepEqual(de('Some neither'), [], 'encontró una frase a media palabra');
  for (const t of temas) for (const x of t.glosas ?? []) assert.ok(x.en && x.es, `${t.id}: glosa vacía`);
});

await prueba('cada palabra difícil se enseña una vez por tema, en el primer renglón donde sale', () => {
  const vistas = new Set();
  for (const t of temas) {
    const orden = gram.renglonesDeTema(t);
    const puestas = [...gram.primerasDificiles(t, dificiles)].flatMap(([audio, ps]) => ps.map((p) => [audio, p]));
    assert.equal(new Set(puestas.map(([, p]) => p.palabra)).size, puestas.length, `${t.id}: repetida`);
    for (const [audio, p] of puestas) {
      vistas.add(p.palabra);
      const re = new RegExp(`(?<![\\p{L}'])${p.palabra}(?![\\p{L}'])`, 'iu');
      assert.equal(orden.find(([, texto]) => re.test(texto.replace(/\*\*/g, '').replace(/’/g, "'")))?.[0], audio, `${t.id}: ${p.palabra}`);
    }
  }
  assert.deepEqual(dificiles.filter((d) => !vistas.has(d.palabra)).map((d) => d.palabra), []);
  assert.ok(dificiles.every((d) => /^\/.+\/$/.test(d.ipa) && d.audio.startsWith('aud/gram/pal_')));
});

const caja = (nombre) => (p) => ({ type: nombre, props: p });
const conAudio = (s, extra = {}) =>
  crearMundo(ui({
    'src/services/audio.ts': { play: async (r) => void s.tocados.push(r), playSlow: async (r) => void s.tocados.push(`${r} lento`) },
    'src/shared/hooks/useHaySonido.ts': { useHaySonido: () => s.hay ?? true },
    'src/shared/ui/AudioButton.tsx': { AudioButton: caja('Audio') },
    'src/shared/ui/MarcoImagen.tsx': { MarcoImagen: caja('Imagen') },
    'src/shared/ui/esqueleto/index.ts': { Hueso: () => null, HuesoCirculo: () => null, ProveedorEsqueleto: () => null },
    'src/shared/ui/index.ts': {
      Icon: () => null, IconButton: () => null, ProgressBar: () => null, Header: () => null, EmptyState: () => null, ErrorCarga: () => null, Badge: caja('Text'),
      Card: caja('View'), Screen: caja('View'), Presionable: caja('Pressable'), AudioButton: caja('Audio'),
      Button: ({ label, ...p }) => ({ type: 'Pressable', props: { ...p, label, children: label } }),
    },
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => true },
    ...extra,
  }));

await prueba('el tema «So / neither» en pantalla: botón en cada renglón, IPA de «neither» y aclaración de las frases sueltas', () => {
  const m = conAudio({ tocados: [] }, { 'src/data/contenido.ts': { loadContent: () => g.contenido } });
  const S = m.cargar('src/features/gramatica/components/SeccionesV3.tsx');
  const { ConAyuda } = m.cargar('src/features/gramatica/components/Explicacion.tsx');
  const tema = temas.find((t) => t.id === 'g_61');
  const { jsx } = m;
  const nodos = m.aplanar(m.montar(jsx(ConAyuda, { tema, children: [
    jsx(S.ListaUsos, { usos: tema.usos }, 'u'), jsx(S.ListaFormas, { formas: tema.formas }, 'f'),
    jsx(S.ListaFormacion, { formacion: tema.formacion }, 'r'), jsx(S.ListaErrores, { errores: tema.errores }, 'e'),
  ] })));
  const suenan = new Set(nodos.filter((n) => n.type === 'Audio').map((n) => n.props.path));
  for (const r of [...tema.usos, ...Object.values(tema.formas).flatMap((f) => f.tabla), ...tema.formacion]) assert.ok(suenan.has(r.audio), r.audio);
  const texto = nodos.map((n) => n.texto ?? '').join(' ');
  assert.ok(texto.includes(tema.usos[0].ejemplo_es));
  assert.equal(texto.split('/ˈniðər/').length, 2, 'la pronunciación de neither sale una vez');
  assert.ok(suenan.has('aud/gram/pal_neither.mp3'));
  assert.match(texto, /Neither don't I :\s+está mal dicho/);
  assert.match(texto, /I don't like it :\s+no me gusta/);
});

await prueba('Cázala: un botón grande que suena y pasa a «Otra vez»; en la ronda siguiente vuelve a «Escuchar»', () => {
  const s = { tocados: [] };
  const m = conAudio(s, { 'src/shared/ui/fx/OndaVoz.tsx': { OndaVoz: () => null } });
  const { BloqueEscucha } = m.cargar('src/features/juegos/cazala/components/BloqueEscucha.tsx');
  const voz = { sonando: false };
  const boton = (audio) =>
    m.aplanar(m.montar(m.jsx(BloqueEscucha, { audio, audioLento: `${audio}l`, voz, vozLenta: voz, envolvente: [], envolventeLenta: [], conInstruccion: true, caceria: null }))).find((n) => n.props?.label);
  assert.equal(boton('a').props.label, 'Escuchar');
  boton('a').props.onPress();
  assert.deepEqual(s.tocados, ['a']);
  assert.equal(boton('a').props.label, 'Otra vez');
  assert.equal(boton('b').props.label, 'Escuchar');
  s.hay = false;
  assert.equal(boton('b').props.disabled, true);
  assert.match(boton('b').props.label, /sin descargar/);
});

await prueba('Modo oído enseña la imagen de la frase que suena', () => {
  const actual = { id: 9, phrase: 'Pie in the sky', spanish_main: 'Castillos en el aire', imagen: 'img/9.webp', audio_en: 'aud/9_en.mp3', audio_es: null };
  const m = conAudio({ tocados: [] }, {
    'src/shared/ui/fx/FraseKaraoke.tsx': { FraseKaraoke: () => null },
    'src/shared/ui/fx/PuntosRepeticion.tsx': { PuntosRepeticion: () => null },
    'src/features/oido/hooks/useModoOido.ts': { useModoOido: () => ({ nav: {}, queue: [actual], idx: 0, playing: true, empezo: true, pasoIdx: 0, carga: {}, loading: false, actual, vozEn: {}, analisisEn: null, despertar() {}, estiloBrillo: {}, alternar() {}, saltar() {} }) },
  });
  const { EarModeScreen } = m.cargar('src/features/oido/screens/EarModeScreen.tsx');
  assert.equal(m.aplanar(m.montar(m.jsx(EarModeScreen, {}))).find((n) => n.type === 'Imagen')?.props.path, 'img/9.webp');
});

await prueba('Sonidos: cada chip de una reducción y de un sonido se toca y suena', () => {
  const s = { tocados: [] };
  const m = conAudio(s, { 'src/features/sonidos/logic/origenReduccion.ts': { origenReduccion: () => ({ verbo: null, texto: 'going to' }) } });
  const chips = (el) => m.aplanar(m.montar(el)).filter((n) => n.type === 'Pressable' && /^Escuchar /.test(n.props.accessibilityLabel ?? ''));
  const { TarjetaReduccion } = m.cargar('src/features/sonidos/components/TarjetaReduccion.tsx');
  const practica = ['gonna', 'wanna', 'gotta'].map((palabra) => ({ palabra, audio: `aud/rules/${palabra}.mp3` }));
  const reduccion = chips(m.jsx(TarjetaReduccion, { entry: { phrase_tts: 'gonna', audio_en: 'x', palabras_practica: practica } }));
  assert.equal(reduccion.length, 3);
  const { FichaSonido } = m.cargar('src/features/sonidos/components/FichaSonido.tsx');
  const fonema = g.contenido.fonemas.fonemas[0];
  const sonido = chips(m.jsx(FichaSonido, { fonema, onAbrir() {} }));
  assert.equal(sonido.length, Math.min(4, fonema.ejemplos.length));
  for (const c of [...reduccion, ...sonido]) c.props.onPress();
  assert.deepEqual(s.tocados, [...practica.map((p) => p.audio), ...fonema.ejemplos.slice(0, 4).map((e) => e.audio)]);
});

console.log('\nF. lo que necesita internet lo dice antes');

const enRed = (s, extra) => conAudio(s, {
  '@react-navigation/native': { useNavigation: () => ({ navigate: (...a) => s.nav.push(a), goBack() {} }), useRoute: () => ({ params: { clipId: 'c' } }) },
  'react-native': { View: 'View', Text: 'Text', KeyboardAvoidingView: 'View', SectionList: ({ ListHeaderComponent }) => ListHeaderComponent, StyleSheet: { create: (x) => x }, useWindowDimensions: () => ({ width: 360, height: 800 }) },
  'src/shared/hooks/useSinConexion.ts': { useSinConexion: () => s.sinRed },
  'src/shared/ui/index.ts': {
    ...Object.fromEntries(['Icon', 'IconButton', 'Header', 'SectionTitle', 'Input'].map((n) => [n, () => null])),
    Screen: ({ children, footer }) => [children, footer], NotaInfo: caja('View'), Presionable: caja('Pressable'), Carga: ({ children }) => children(),
    EmptyState: ({ title, body }) => `${title} ${body}`,
    Button: ({ label, ...p }) => ({ type: 'Pressable', props: { ...p, label, children: label } }),
  },
  'src/shared/ui/SectionTitle.tsx': { SectionTitle: () => null },
  ...extra,
});
const ver = (m, Pantalla, props = {}) => {
  const nodos = m.aplanar(m.montar(m.jsx(Pantalla, props)));
  return { texto: nodos.map((n) => n.texto ?? '').join(' '), boton: (re) => nodos.find((n) => re.test(n.props?.label ?? n.props?.accessibilityLabel ?? '')), hay: (tipo) => nodos.some((n) => n.type === tipo) };
};

await prueba('Practica una palabra: sin red lo dice y no deja empezar; con red, sí', () => {
  const s = { nav: [], sinRed: true };
  const m = enRed(s, {
    'src/features/conversacion/hooks/usePracticaPalabra.ts': { usePracticaPalabra: () => ({ texto: 'world', error: null, dificiles: [], sugeridas: [], escribir() {}, elegida: () => 'world', agregar() {}, quitar() {}, alAzar() {} }) },
    'src/shared/ui/LetraWero.tsx': { LetraWero: () => null },
  });
  const { PracticaPalabraScreen } = m.cargar('src/features/conversacion/screens/PracticaPalabraScreen.tsx');
  let p = ver(m, PracticaPalabraScreen);
  assert.match(p.texto, /necesita internet y no hay conexión.*no gastas minutos/);
  assert.equal(p.boton(/^Practicar con Wero/).props.disabled, true);
  p.boton(/^Practicar con Wero/).props.onPress();
  assert.deepEqual(s.nav, []);
  s.sinRed = false;
  p = ver(m, PracticaPalabraScreen);
  assert.doesNotMatch(p.texto, /internet/);
  p.boton(/^Practicar con Wero/).props.onPress();
  assert.deepEqual(s.nav, [['ConversacionVoz', { palabra: 'world' }]]);
});

await prueba('Hablar con Wero: sin red el micrófono está apagado y lo dice; si se va a media plática, se puede colgar', () => {
  const s = { nav: [], sinRed: true, tipo: 'lista' };
  const m = enRed(s, {
    'src/features/conversacion/hooks/useConversacionVoz.ts': { useConversacionVoz: () => ({ carga: {}, saldo: { plan: 'prueba', disponiblesSeg: 300, usadosSeg: 0, reinicioEn: null }, saldoOtro: null, estado: { tipo: s.tipo }, aviso: null, lineas: [], historial: [], inicio: null, hablar: async () => {}, terminar: async () => {} }) },
    'src/shared/ui/HojaConsentimiento.tsx': { useConsentimiento: () => ({ pedir: async () => true, hoja: null }) },
    ...Object.fromEntries(['CierreVoz', 'Dicho', 'InicioVoz', 'PanelVoz', 'RelojVoz'].map((n) => [`src/features/conversacion/components/${n}.tsx`, { [n]: ({ children }) => children ?? null, LoDicho: () => null }])),
  });
  const { ConversacionVozScreen } = m.cargar('src/features/conversacion/screens/ConversacionVozScreen.tsx');
  const p = ver(m, ConversacionVozScreen, { route: {} });
  assert.match(p.texto, /necesita internet y no hay conexión\. No gastas minutos/);
  assert.equal(p.boton(/^Hablar con Wero/).props.disabled, true);
  s.tipo = 'hablando';
  assert.equal(ver(m, ConversacionVozScreen, { route: {} }).boton(/^Terminar/).props.disabled, false);
  s.tipo = 'lista';
  s.sinRed = false;
  const conRed = ver(m, ConversacionVozScreen, { route: {} });
  assert.equal(conRed.boton(/^Hablar con Wero/).props.disabled, false);
  assert.doesNotMatch(conRed.texto, /internet/);
});

await prueba('un clip sin red dice que necesita internet en vez de un cuadro negro; si ya corría, no se quita', () => {
  const s = { nav: [], sinRed: true, linea: -1 };
  const m = enRed(s, {
    'src/features/clips/hooks/useClip.ts': { VELOCIDAD_LENTA: 0.75, useClip: () => ({ clip: { id: 'c', titulo: 'T', lineas: [] }, linea: s.linea, problema: null }) },
    'src/features/clips/components/ReproductorYoutube.tsx': { ReproductorYoutube: caja('Video') },
    'src/features/clips/components/LineasClip.tsx': { LineasClip: () => null },
  });
  const { ClipScreen } = m.cargar('src/features/clips/screens/ClipScreen.tsx');
  let p = ver(m, ClipScreen);
  assert.match(p.texto, /Este video necesita internet/);
  assert.equal(p.hay('Video'), false);
  s.linea = 2;
  assert.equal(ver(m, ClipScreen).hay('Video'), true);
  Object.assign(s, { linea: -1, sinRed: false });
  p = ver(m, ClipScreen);
  assert.equal(p.hay('Video'), true);
});

await prueba('Planes sin red: se ven, con el aviso, y no se puede comprar ni restaurar', () => {
  const s = { nav: [], sinRed: true };
  const m = enRed(s, {
    'src/config/monetizacion.ts': { COBROS_ACTIVOS: true, ANUNCIOS_ACTIVOS: false },
    'src/features/planes/hooks/useCobros.ts': { useCobros: () => ({ precios: {}, miPlan: null, ocupado: false, aviso: null, comprar() {}, restaurar() {}, administrar() {} }) },
  });
  const { PlanesScreen } = m.cargar('src/features/planes/screens/PlanesScreen.tsx');
  let p = ver(m, PlanesScreen);
  assert.match(p.texto, /No hay conexión\. Puedes ver los planes/);
  for (const b of [/^Suscribirme/, /^Restaurar/]) assert.equal(p.boton(b).props.disabled, true);
  s.sinRed = false;
  p = ver(m, PlanesScreen);
  for (const b of [/^Suscribirme/, /^Restaurar/]) assert.equal(p.boton(b).props.disabled, false);
});

console.log(`\ncheck:sin-internet ${total} pruebas ok`);
