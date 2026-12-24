/**
 * The live voice conversation with Wero (src/services/conversacionVoz.ts + src/domain/vozEnVivo.ts), by behaviour:
 * the real session runs against a fake Worker, a fake socket and a fake microphone.
 *
 *   npm run check:voz-en-vivo
 *
 *  - nothing is opened and no minute is spent without a session, minutes and the microphone permission;
 *  - the microphone only flows once the model says it is ready, and the model's voice plays in order;
 *  - an interruption silences what was pending; the Worker cutting, the network dropping and the person hanging up
 *    each leave the microphone, the speaker and the socket closed, and tell the screen exactly once;
 *  - the app never configures the model, and no model key or endpoint lives in the app.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importarTs, ROOT } from './lib/importarTs.mjs';

const VACIO = 'export {};';
const REEMPLAZOS = {
  '@modules/wero-google-auth': 'export const iniciarSesionAutomatica = async () => null;',
  '@modules/wero-voz-audio': 'export const disponible = false;',
  'src/services/audio/nativo.ts': 'export const permisoMicrofono = async () => false;',
  'expo-modules-core': VACIO,
};
const servicio = await importarTs('src/services/conversacionVoz.ts', REEMPLAZOS);
const voz = await importarTs('src/domain/vozEnVivo.ts');
const conv = await importarTs('src/domain/conversacionVoz.ts');
const minutos = await importarTs('src/domain/minutosVoz.ts');
const { VOZ } = await importarTs('src/config/voz.ts');

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}
const tic = () => new Promise((r) => setImmediate(r));
/** Waits for the session to open its socket; gives up instead of hanging when it never does. */
async function haySocket(m) {
  for (let i = 0; i < 200 && !m.socket; i++) await tic();
  assert.ok(m.socket, `la sesión nunca abrió el socket; hizo: ${m.pasos.join(' | ')}`);
}
const SALDO = { plan: 'prueba', disponibleSeg: 300, reinicioMs: null };
/** The Google account the person is signed in with. */
const SUB = 'sub-de-la-cuenta';
const binario = (obj) => new TextEncoder().encode(JSON.stringify(obj)).buffer;
const audioDelModelo = (...datos) => ({
  serverContent: { modelTurn: { parts: datos.map((data) => ({ inlineData: { mimeType: 'audio/pcm;rate=24000', data } })) } },
});

/** A fake world: records, in order, everything the session does outside itself. */
function mundo(cambios = {}) {
  const pasos = [];
  const m = { pasos, socket: null, microfono: null, reloj: null, terminos: [] };
  const socket = { enviados: [], cerrado: false, onmessage: null, onerror: null, onclose: null };
  socket.send = (t) => { assert.equal(socket.cerrado, false, 'se mandó algo por un socket ya cerrado'); socket.enviados.push(JSON.parse(t)); };
  socket.close = () => { socket.cerrado = true; pasos.push('socket.close'); };
  m.piezas = {
    token: async () => { pasos.push('token'); return { idToken: 'tok-123', sub: SUB }; },
    permiso: async () => { pasos.push('permiso'); return true; },
    pedir: async (url, cabeceras) => { pasos.push(`pedir ${url} ${cabeceras.Authorization}`); return { status: 200, cuerpo: SALDO }; },
    abrirSocket: (url, cabeceras) => { pasos.push(`socket ${url} ${cabeceras.Authorization}`); m.socket = socket; return socket; },
    audio: {
      disponible: true,
      iniciar: async (mic, altavoz) => { pasos.push(`audio.iniciar ${mic} ${altavoz}`); },
      reproducir: (b) => pasos.push(`reproducir ${b}`),
      vaciar: () => pasos.push('vaciar'),
      detener: () => pasos.push('detener'),
      alAudio: (oyente) => { m.microfono = oyente; pasos.push('microfono.on'); return () => { m.microfono = null; pasos.push('microfono.off'); }; },
    },
    esperar: (ms, fn) => { m.reloj = { ms, fn }; return () => { m.reloj = null; }; },
  };
  m.piezas = { ...m.piezas, ...cambios, audio: { ...m.piezas.audio, ...cambios.audio } };
  m.abrir = (sub = SUB) => servicio.abrirConversacion(sub, (motivo) => m.terminos.push(motivo), m.piezas);
  /** Opens and gets the model to say it is ready. */
  m.conectar = async () => {
    const promesa = m.abrir();
    await haySocket(m);
    m.socket.onmessage({ data: binario({ setupComplete: {} }) });
    return promesa;
  };
  m.apagado = () => m.socket.cerrado && m.microfono === null && pasos.filter((p) => p === 'detener').length >= 1;
  return m;
}

await prueba('protocolo: el micrófono sale como realtimeInput con su tasa; lo que llega se entiende en texto o en binario', () => {
  assert.deepEqual(JSON.parse(voz.mensajeAudio('QUJD', 16000)), { realtimeInput: { audio: { data: 'QUJD', mimeType: 'audio/pcm;rate=16000' } } });
  assert.deepEqual(voz.leerMensaje('{"setupComplete":{}}'), [{ tipo: 'lista' }]);
  assert.deepEqual(voz.leerMensaje(binario({ setupComplete: {} })), [{ tipo: 'lista' }]);
  assert.deepEqual(voz.leerMensaje(new Uint8Array(binario(audioDelModelo('AA', 'BB')))), [{ tipo: 'audio', trozos: ['AA', 'BB'] }]);
  assert.deepEqual(voz.leerMensaje(binario({ wero: 'fin', motivo: 'sesion_max' })), [{ tipo: 'fin', motivo: 'sesion_max' }]);
  assert.deepEqual(voz.leerMensaje(binario({ wero: 'fin', motivo: 'algo_nuevo' })), [{ tipo: 'fin', motivo: 'error' }]);
});

await prueba('protocolo: solo suena audio PCM; una interrupción manda sobre el audio del mismo mensaje; la basura no truena', () => {
  const mixto = { serverContent: { modelTurn: { parts: [{ text: 'hola ñ' }, { inlineData: { mimeType: 'image/png', data: 'XX' } }, { inlineData: { mimeType: 'audio/pcm;rate=24000', data: 'OK' } }] } } };
  assert.deepEqual(voz.leerMensaje(binario(mixto)), [{ tipo: 'audio', trozos: ['OK'] }]);
  assert.deepEqual(voz.leerMensaje(binario({ serverContent: { interrupted: true, ...audioDelModelo('AA').serverContent } })), [{ tipo: 'interrumpido' }]);
  assert.deepEqual(voz.leerMensaje(binario({ serverContent: { turnComplete: true } })), []);
  for (const basura of ['', 'no es json', '[1,2]', 'null', 42, null, undefined, binario({ usageMetadata: {} })]) assert.deepEqual(voz.leerMensaje(basura), []);
});

await prueba('abrir: sesión, saldo y permiso antes que nada; el micrófono no se abre hasta que el modelo está listo', async () => {
  const m = mundo();
  const promesa = m.abrir();
  await haySocket(m);
  assert.deepEqual(m.pasos, [
    'token',
    `pedir ${VOZ.workerUrl}/voz/saldo Bearer tok-123`,
    'permiso',
    `socket ${VOZ.workerUrl.replace('https', 'wss')}/voz Bearer tok-123`,
  ]);
  assert.equal(m.microfono, null, 'el micrófono se abrió antes de que el modelo estuviera listo');
  m.socket.onmessage({ data: binario({ setupComplete: {} }) });
  const r = await promesa;
  assert.equal(r.ok, true);
  assert.deepEqual(r.saldo, SALDO);
  assert.deepEqual(m.pasos.slice(4), [`audio.iniciar ${VOZ.tasaMicrofonoHz} ${VOZ.tasaVozHz}`, 'microfono.on']);
  assert.equal(m.reloj, null, 'la espera de conexión siguió corriendo con la conversación ya abierta');
});

await prueba('hablando: el micrófono va al modelo, la voz suena en orden y una interrupción calla lo pendiente', async () => {
  const m = mundo();
  await m.conectar();
  m.microfono('MIC1');
  m.microfono('MIC2');
  assert.deepEqual(m.socket.enviados, [JSON.parse(voz.mensajeAudio('MIC1', VOZ.tasaMicrofonoHz)), JSON.parse(voz.mensajeAudio('MIC2', VOZ.tasaMicrofonoHz))]);
  const antes = m.pasos.length;
  m.socket.onmessage({ data: binario(audioDelModelo('V1', 'V2')) });
  m.socket.onmessage({ data: binario(audioDelModelo('V3')) });
  m.socket.onmessage({ data: binario({ serverContent: { interrupted: true } }) });
  m.socket.onmessage({ data: binario(audioDelModelo('V4')) });
  assert.deepEqual(m.pasos.slice(antes), ['reproducir V1', 'reproducir V2', 'reproducir V3', 'vaciar', 'reproducir V4']);
});

await prueba('la app nunca configura al modelo: solo manda micrófono', async () => {
  const m = mundo();
  await m.conectar();
  m.microfono('MIC1');
  assert.ok(m.socket.enviados.length > 0);
  for (const msg of m.socket.enviados) assert.deepEqual(Object.keys(msg), ['realtimeInput']);
  assert.doesNotMatch(JSON.stringify(m.socket.enviados), /setup|system/i);
});

await prueba('sin sesión, sin minutos o sin permiso no se abre nada: ni socket ni micrófono', async () => {
  const casos = [
    [{ token: async () => null }, 'sesion'],
    [{ token: async () => ({ idToken: 'tok-de-otro', sub: 'otra-cuenta' }) }, 'otra_cuenta'],
    [{ pedir: async () => ({ status: 200, cuerpo: { ...SALDO, disponibleSeg: 0 } }) }, 'sin_minutos'],
    [{ pedir: async () => ({ status: 401, cuerpo: { error: 'no_autorizado' } }) }, 'sesion'],
    [{ pedir: async () => ({ status: 503, cuerpo: { error: 'sin_configurar' } }) }, 'no_disponible'],
    [{ pedir: async () => ({ status: 200, cuerpo: { cualquier: 'cosa' } }) }, 'red'],
    [{ pedir: async () => { throw new Error('sin red'); } }, 'red'],
    [{ permiso: async () => false }, 'microfono'],
    [{ audio: { disponible: false } }, 'no_disponible'],
  ];
  for (const [cambios, error] of casos) {
    const m = mundo(cambios);
    assert.deepEqual(await m.abrir(), { ok: false, error }, `se esperaba ${error}`);
    assert.equal(m.socket, null, `${error}: se abrió el socket`);
    assert.ok(!m.pasos.some((p) => p.startsWith('audio.iniciar') || p === 'microfono.on'), `${error}: se abrió el micrófono`);
    assert.deepEqual(m.terminos, []);
  }
});

await prueba('el Worker rechaza el socket: el motivo sale del código HTTP y no queda nada abierto', async () => {
  for (const [mensaje, error] of [
    ["Expected HTTP 101 response but was '402 Payment Required'", 'sin_minutos'],
    ["Expected HTTP 101 response but was '409 Conflict'", 'ocupada'],
    ["Expected HTTP 101 response but was '503 Service Unavailable'", 'tope_global'],
    ["Expected HTTP 101 response but was '401 Unauthorized'", 'sesion'],
    ['Software caused connection abort', 'red'],
    [undefined, 'red'],
  ]) {
    const m = mundo();
    const promesa = m.abrir();
    await haySocket(m);
    m.socket.onerror({ message: mensaje });
    m.socket.onclose();
    assert.deepEqual(await promesa, { ok: false, error });
    assert.equal(m.socket.cerrado, true);
    assert.equal(m.microfono, null);
    assert.deepEqual(m.terminos, [], 'no había conversación: no hay nada que terminar');
  }
});

await prueba('si el modelo nunca contesta, se rinde a los segundos acordados y cierra', async () => {
  const m = mundo();
  const promesa = m.abrir();
  await haySocket(m);
  assert.equal(m.reloj.ms, VOZ.esperaConexionSeg * 1000);
  m.reloj.fn();
  assert.deepEqual(await promesa, { ok: false, error: 'red' });
  assert.equal(m.socket.cerrado, true);
  m.socket.onmessage({ data: binario({ setupComplete: {} }) });
  await tic();
  assert.equal(m.microfono, null, 'el micrófono se abrió después de rendirse');
});

await prueba('el micrófono falla al abrir: se avisa y no queda el socket abierto', async () => {
  const m = mundo({ audio: { iniciar: async () => { throw Object.assign(new Error('x'), { code: 'ERR_MICROFONO' }); } } });
  assert.deepEqual(await m.conectar(), { ok: false, error: 'microfono' });
  assert.equal(m.socket.cerrado, true);
});

await prueba('el Worker corta: se avisa una sola vez con su motivo y todo queda cerrado', async () => {
  for (const motivo of ['sin_minutos', 'tope_global', 'sesion_max', 'error']) {
    const m = mundo();
    await m.conectar();
    const oyente = m.microfono;
    m.socket.onmessage({ data: binario({ wero: 'fin', motivo }) });
    m.socket.onclose();
    m.socket.onerror({ message: 'closed' });
    assert.deepEqual(m.terminos, [motivo]);
    assert.ok(m.apagado(), `${motivo}: quedó algo abierto`);
    const antes = m.pasos.length;
    oyente('TARDE');
    m.socket.onmessage({ data: binario(audioDelModelo('TARDE')) });
    assert.equal(m.pasos.length, antes, 'siguió sonando o mandando audio después del corte');
  }
});

await prueba('se cae la conexión a media conversación: se avisa «red» una vez y todo queda cerrado', async () => {
  const m = mundo();
  await m.conectar();
  m.socket.onerror({ message: 'Connection reset' });
  m.socket.onclose();
  assert.deepEqual(m.terminos, ['red']);
  assert.ok(m.apagado());
});

await prueba('la persona cuelga: todo se cierra, no se avisa de un corte y colgar dos veces no hace nada', async () => {
  const m = mundo();
  const r = await m.conectar();
  const oyente = m.microfono;
  r.cerrar();
  assert.ok(m.apagado());
  const pasos = m.pasos.length;
  r.cerrar();
  m.socket.onclose();
  oyente('TARDE');
  assert.deepEqual(m.terminos, []);
  assert.equal(m.pasos.length, pasos);
  assert.equal(m.socket.enviados.length, 0);
});

await prueba('sin una cuenta con la que se entró a Wero no se le pide nada a Google ni se abre nada', async () => {
  const m = mundo();
  assert.deepEqual(await m.abrir(null), { ok: false, error: 'sesion' });
  assert.deepEqual(m.pasos, [], 'se pidió un token sin saber de quién tiene que ser');
});

await prueba('con el token de otra cuenta de Google no se consulta el saldo ni se abre nada: los minutos serían de otra persona', async () => {
  const m = mundo({ token: async () => ({ idToken: 'tok-de-otro', sub: 'otra-cuenta' }) });
  assert.deepEqual(await m.abrir(), { ok: false, error: 'otra_cuenta' });
  assert.ok(!m.pasos.some((p) => p.startsWith('pedir')), 'se mandó al Worker el token de otra cuenta');
  assert.match(conv.avisoDeError('otra_cuenta'), /misma cuenta/);
});

// Asking Google for a token can pop up its account chooser (seen on the phone, 24 dec 2026): only a tap to talk does it.
await prueba('el saldo del Worker se pregunta con el token de la conversación; nunca se le pide uno nuevo a Google', async () => {
  const fresco = await importarTs('src/services/conversacionVoz.ts', { ...REEMPLAZOS, 'src/config/voz.ts': `export const VOZ = ${JSON.stringify(VOZ)};` });
  const antes = mundo();
  assert.equal(await fresco.saldoServidor(antes.piezas), null, 'antes de cualquier conversación no hay con qué preguntar');
  assert.deepEqual(antes.pasos, [], 'preguntar el saldo le pidió un token a Google o llamó al Worker sin token');

  const m = mundo();
  const promesa = fresco.abrirConversacion(SUB, () => {}, m.piezas);
  await haySocket(m);
  m.socket.onmessage({ data: binario({ setupComplete: {} }) });
  (await promesa).cerrar();
  const despues = mundo({ pedir: async (url, cabeceras) => { despues.pasos.push(`pedir ${url} ${cabeceras.Authorization}`); return { status: 200, cuerpo: { ...SALDO, disponibleSeg: 240 } }; } });
  assert.deepEqual(await fresco.saldoServidor(despues.piezas), { ...SALDO, disponibleSeg: 240 });
  assert.deepEqual(despues.pasos, [`pedir ${VOZ.workerUrl}/voz/saldo Bearer tok-123`], 'el saldo debe pedirse con el token ya usado, sin tocar a Google');
  assert.equal(await fresco.saldoServidor(mundo({ pedir: async () => { throw new Error('x'); } }).piezas), null);
  assert.equal(await fresco.saldoServidor(mundo({ pedir: async () => ({ status: 401, cuerpo: SALDO }) }).piezas), null);
  assert.equal(await fresco.saldoServidor(mundo({ pedir: async () => ({ status: 200, cuerpo: { plan: 'otro' } }) }).piezas), null);
});

await prueba('lo que el Worker dice que queda sustituye a lo apuntado en el teléfono', () => {
  const local = { plan: 'prueba', usadosSeg: 40, disponiblesSeg: 300, reinicioEn: null };
  assert.deepEqual(minutos.conSaldoServidor(local, { plan: 'prueba', disponibleSeg: 12.7, reinicioMs: null }), { plan: 'prueba', usadosSeg: 40, disponiblesSeg: 12, reinicioEn: null });
  assert.deepEqual(minutos.conSaldoServidor(local, { plan: 'suscrito', disponibleSeg: -3, reinicioMs: 99 }), { plan: 'suscrito', usadosSeg: 40, disponiblesSeg: 0, reinicioEn: 99 });
});

await prueba('la pantalla tras un fallo: sin minutos o tope cierran; lo demás deja reintentar y dice por qué', () => {
  assert.deepEqual(conv.trasFallar('sin_minutos'), { tipo: 'cerrada', motivo: 'sin_minutos' });
  assert.deepEqual(conv.trasFallar('tope_global'), { tipo: 'cerrada', motivo: 'tope_global' });
  assert.deepEqual(conv.trasFallar('no_disponible'), { tipo: 'no_disponible' });
  for (const e of ['sesion', 'otra_cuenta', 'microfono', 'ocupada', 'red']) {
    assert.deepEqual(conv.trasFallar(e), { tipo: 'lista' });
    assert.ok(conv.avisoDeError(e)?.length > 20, `${e} no le dice nada a la persona`);
  }
  assert.match(conv.avisoDeError('sesion'), /Google/);
  assert.match(conv.avisoDeError('microfono'), /micrófono/);
  assert.equal(conv.avisoDeFin('sin_minutos'), null);
  assert.match(conv.avisoDeFin('sesion_max'), /máximo/);
  assert.match(conv.avisoDeFin('red'), /cortó/);
});

await prueba('la llave del modelo no vive en la app: ni llave, ni su nombre, ni la dirección del modelo', () => {
  const PROHIBIDO = [/AIza[0-9A-Za-z_-]{20,}/, /GEMINI_API_KEY/, /generativelanguage\.googleapis/, /BidiGenerateContent/];
  const archivos = [];
  const anda = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!['node_modules', 'build', '.gradle'].includes(e.name)) anda(p); }
      else if (/\.(ts|tsx|js|json|kt|gradle|xml)$/.test(e.name)) archivos.push(p);
    }
  };
  anda(path.join(ROOT, 'src'));
  anda(path.join(ROOT, 'modules'));
  archivos.push(path.join(ROOT, 'app.json'));
  assert.ok(archivos.length > 100);
  for (const a of archivos) {
    const texto = fs.readFileSync(a, 'utf8');
    for (const re of PROHIBIDO) assert.doesNotMatch(texto, re, `${path.relative(ROOT, a)} trae algo del modelo que solo debe vivir en el Worker`);
  }
  assert.match(VOZ.workerUrl, /^https:\/\/[a-z0-9.-]+\.workers\.dev$/, 'la app habla con el Worker, por https');
});

console.log(`\ncheck:voz-en-vivo ${total} pruebas ok`);
process.exit(0);
