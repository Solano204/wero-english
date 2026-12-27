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
import { crearMundo, cualquiera } from './lib/montar.mjs';

const VACIO = 'export {};';
const REEMPLAZOS = {
  '@modules/wero-google-auth': 'export const iniciarSesionAutomatica = async () => null;',
  '@modules/wero-voz-audio': 'export const disponible = false;',
  'src/services/audio/nativo.ts': 'export const permisoMicrofono = async () => false;',
  'src/services/sesionVoz.ts': 'export const leerSesionVoz = async () => null; export const guardarSesionVoz = async () => {}; export const olvidarSesionVoz = async () => {};',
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
const CORREO = 'persona@example.com';
const CUENTA = { sub: SUB, correo: CORREO };
const AHORA = Date.UTC(2026, 11, 24, 18);
const DIA = 86_400_000;
const binario = (obj) => new TextEncoder().encode(JSON.stringify(obj)).buffer;
const audioDelModelo = (...datos) => ({
  serverContent: { modelTurn: { parts: datos.map((data) => ({ inlineData: { mimeType: 'audio/pcm;rate=24000', data } })) } },
});

/** A fake world: records, in order, everything the session does outside itself. */
function mundo(cambios = {}) {
  const pasos = [];
  const m = { pasos, socket: null, microfono: null, reloj: null, terminos: [], guardadas: new Map(), ahora: AHORA };
  const socket = { enviados: [], cerrado: false, onmessage: null, onerror: null, onclose: null };
  socket.send = (t) => { assert.equal(socket.cerrado, false, 'se mandó algo por un socket ya cerrado'); socket.enviados.push(JSON.parse(t)); };
  socket.close = () => { socket.cerrado = true; pasos.push('socket.close'); };
  m.piezas = {
    token: async () => { pasos.push('token'); return { idToken: 'tok-123', sub: SUB }; },
    permiso: async () => { pasos.push('permiso'); return true; },
    // The phone keeps no session unless the test puts one; the Worker has no sessions to give unless the test says so.
    sesion: {
      leer: async (sub) => m.guardadas.get(sub) ?? null,
      guardar: async (sub, sesion) => { pasos.push(`guardar ${sub}`); m.guardadas.set(sub, sesion); },
      olvidar: async (sub) => { pasos.push(`olvidar ${sub}`); m.guardadas.delete(sub); },
    },
    tokenDeEntrada: () => null,
    // Asking for one named account without UI: by default the phone cannot give it, as on a brand-new install.
    tokenSilencioso: async (correo) => { pasos.push(`silencioso ${correo}`); return null; },
    enviar: async () => ({ status: 503, cuerpo: { error: 'sin_sesiones' } }),
    ahora: () => m.ahora,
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
  m.abrir = (cuenta = CUENTA) => servicio.abrirConversacion(cuenta, (motivo) => m.terminos.push(motivo), m.piezas);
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
  // Spec changed on purpose (24 dec 2026): the end now carries who closed and why, when the Worker says it.
  assert.deepEqual(voz.leerMensaje(binario({ wero: 'fin', motivo: 'sesion_max' })), [{ tipo: 'fin', motivo: 'sesion_max', detalle: '' }]);
  assert.deepEqual(voz.leerMensaje(binario({ wero: 'fin', motivo: 'algo_nuevo' })), [{ tipo: 'fin', motivo: 'error', detalle: '' }]);
  assert.deepEqual(voz.leerMensaje(binario({ wero: 'fin', motivo: 'cerrada', origen: 'modelo', codigo: 1011, razon: ' Internal error encountered. ' })), [{ tipo: 'fin', motivo: 'cerrada', detalle: 'modelo · 1011 · Internal error encountered.' }]);
});

await prueba('protocolo: solo suena audio PCM; una interrupción manda sobre el audio del mismo mensaje; la basura no truena', () => {
  const mixto = { serverContent: { modelTurn: { parts: [{ text: 'hola ñ' }, { inlineData: { mimeType: 'image/png', data: 'XX' } }, { inlineData: { mimeType: 'audio/pcm;rate=24000', data: 'OK' } }] } } };
  assert.deepEqual(voz.leerMensaje(binario(mixto)), [{ tipo: 'audio', trozos: ['OK'] }]);
  // Spec changed on purpose (24 dec 2026): the end of a turn is now an event, so the text on screen knows where a line ends.
  assert.deepEqual(voz.leerMensaje(binario({ serverContent: { interrupted: true, ...audioDelModelo('AA').serverContent } })), [{ tipo: 'interrumpido' }, { tipo: 'turno' }]);
  assert.deepEqual(voz.leerMensaje(binario({ serverContent: { turnComplete: true } })), [{ tipo: 'turno' }]);
  for (const basura of ['', 'no es json', '[1,2]', 'null', 42, null, undefined, binario({ usageMetadata: {} })]) assert.deepEqual(voz.leerMensaje(basura), []);
});

await prueba('abrir: sesión, saldo y permiso antes que nada; el micrófono no se abre hasta que el modelo está listo', async () => {
  const m = mundo();
  const promesa = m.abrir();
  await haySocket(m);
  assert.deepEqual(m.pasos, [
    `silencioso ${CORREO}`,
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
  assert.deepEqual(m.pasos.slice(5), [`audio.iniciar ${VOZ.tasaMicrofonoHz} ${VOZ.tasaVozHz}`, 'microfono.on']);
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
  // With the voice session kept on the phone it can ask right away, still without touching Google (25 dec 2026: the
  // phone said "no minutes" after they were given back, and there was no way to start).
  const conSesion = mundo({ pedir: async (url, cabeceras) => { conSesion.pasos.push(`pedir ${url} ${cabeceras.Authorization}`); return { status: 200, cuerpo: SALDO }; } });
  conSesion.guardadas.set(SUB, { token: `w1.${SUB}.firmado`, expiraMs: AHORA + 20 * DIA });
  assert.deepEqual(await fresco.saldoServidor(conSesion.piezas, SUB), SALDO);
  assert.deepEqual(conSesion.pasos, [`pedir ${VOZ.workerUrl}/voz/saldo Bearer w1.${SUB}.firmado`], 'el saldo debe pedirse con la sesión guardada y nada más');
  const vencida = mundo();
  vencida.guardadas.set(SUB, { token: `w1.${SUB}.firmado`, expiraMs: AHORA - DIA });
  assert.equal(await fresco.saldoServidor(vencida.piezas, SUB), null);
  assert.ok(!vencida.pasos.some((p) => p === 'token' || p.startsWith('silencioso')), 'por saber el saldo no se le pregunta nada a Google');

  const m = mundo();
  const promesa = fresco.abrirConversacion(CUENTA, () => {}, m.piezas);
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

/* ── no account chooser (24 dec 2026): the Worker's own session, kept on the phone, proves who is talking ── */

const sesionDe = (sub, dias) => ({ token: `w1.${sub}.firmado`, expiraMs: AHORA + dias * DIA });
const workerConSesiones = (m) => async (url, cabeceras) => {
  m.pasos.push(`enviar ${url} ${cabeceras.Authorization}`);
  return { status: 200, cuerpo: { sub: SUB, ...sesionDe(SUB, 30) } };
};

await prueba('con la sesión guardada en el teléfono no se le pregunta nada a Google: ni selector ni token', async () => {
  const m = mundo();
  m.guardadas.set(SUB, sesionDe(SUB, 20));
  const r = await m.conectar();
  assert.equal(r.ok, true);
  assert.ok(!m.pasos.includes('token'), 'se le pidió la cuenta a Google teniendo una sesión guardada');
  assert.ok(m.pasos.includes(`pedir ${VOZ.workerUrl}/voz/saldo Bearer w1.${SUB}.firmado`), 'el saldo no se pidió con la sesión guardada');
  assert.ok(m.pasos.some((p) => p.startsWith('socket ') && p.endsWith(`Bearer w1.${SUB}.firmado`)), 'la conversación no se abrió con la sesión guardada');
});

await prueba('la primera vez se pide la cuenta a Google una sola vez, se cambia por una sesión y la siguiente ya es en silencio', async () => {
  const m = mundo();
  m.piezas.enviar = workerConSesiones(m);
  (await m.conectar()).cerrar();
  assert.equal(m.pasos.filter((p) => p === 'token').length, 1);
  assert.ok(m.pasos.includes(`enviar ${VOZ.workerUrl}/voz/sesion Bearer tok-123`), 'el token de Google no se cambió por una sesión');
  assert.deepEqual(m.guardadas.get(SUB), sesionDe(SUB, 30), 'la sesión no quedó guardada para esta cuenta');

  const otraVez = mundo();
  otraVez.guardadas = m.guardadas;
  otraVez.piezas.sesion.leer = async (sub) => m.guardadas.get(sub) ?? null;
  assert.equal((await otraVez.conectar()).ok, true);
  assert.ok(!otraVez.pasos.includes('token'), 'la segunda vez volvió a pedir la cuenta a Google');
});

await prueba('recién iniciada la sesión en la app se usa ese token: tampoco se le pregunta a Android', async () => {
  const m = mundo({ tokenDeEntrada: (sub) => (sub === SUB ? 'tok-de-entrada' : null) });
  m.piezas.enviar = workerConSesiones(m);
  assert.equal((await m.conectar()).ok, true);
  assert.ok(!m.pasos.includes('token'), 'se le pidió la cuenta a Android teniendo el token de la entrada');
  assert.ok(m.pasos.includes(`enviar ${VOZ.workerUrl}/voz/sesion Bearer tok-de-entrada`));
});

await prueba('una sesión de otra cuenta, vencida o por vencer no se usa: se vuelve a probar quién es', async () => {
  for (const [nombre, preparar] of [
    ['de otra cuenta', (m) => m.guardadas.set('otra-cuenta', sesionDe('otra-cuenta', 20))],
    ['vencida', (m) => m.guardadas.set(SUB, sesionDe(SUB, -1))],
    ['por vencer', (m) => m.guardadas.set(SUB, sesionDe(SUB, 0.5))],
  ]) {
    const m = mundo();
    preparar(m);
    assert.equal((await m.conectar()).ok, true);
    assert.equal(m.pasos.filter((p) => p === 'token').length, 1, `${nombre}: no se volvió a pedir la cuenta`);
    assert.ok(m.pasos.some((p) => p.startsWith('socket ') && p.endsWith('Bearer tok-123')), `${nombre}: la conversación se abrió con una sesión que no servía`);
  }
});

await prueba('si el Worker ya no acepta la sesión guardada, se olvida y se prueba la cuenta de nuevo, sin cortar a la persona', async () => {
  const m = mundo();
  m.guardadas.set(SUB, sesionDe(SUB, 20));
  m.piezas.pedir = async (url, cabeceras) => {
    m.pasos.push(`pedir ${cabeceras.Authorization}`);
    return cabeceras.Authorization.includes('w1.') ? { status: 401, cuerpo: { error: 'no_autorizado' } } : { status: 200, cuerpo: SALDO };
  };
  assert.equal((await m.conectar()).ok, true);
  assert.ok(m.pasos.includes(`olvidar ${SUB}`), 'la sesión rechazada se quedó guardada');
  assert.deepEqual(m.pasos.filter((p) => p.startsWith('pedir ') || p === 'token'), [`pedir Bearer w1.${SUB}.firmado`, 'token', 'pedir Bearer tok-123']);
});

await prueba('lo que el Worker devuelva como sesión solo se guarda si es de esta cuenta; con el token de otra cuenta no se guarda nada', async () => {
  const ajena = mundo();
  ajena.piezas.enviar = async () => ({ status: 200, cuerpo: { sub: 'otra-cuenta', ...sesionDe('otra-cuenta', 30) } });
  assert.equal((await ajena.conectar()).ok, true);
  assert.equal(ajena.guardadas.size, 0, 'se guardó la sesión de otra cuenta');
  const rara = mundo();
  rara.piezas.enviar = async () => ({ status: 200, cuerpo: { sub: SUB, token: 'no-es-una-sesion', expiraMs: AHORA + DIA } });
  assert.equal((await rara.conectar()).ok, true);
  assert.equal(rara.guardadas.size, 0);
  const otra = mundo({ token: async () => ({ idToken: 'tok-de-otro', sub: 'otra-cuenta' }) });
  otra.piezas.enviar = workerConSesiones(otra);
  assert.deepEqual(await otra.abrir(), { ok: false, error: 'otra_cuenta' });
  assert.equal(otra.guardadas.size, 0);
  assert.ok(!otra.pasos.some((p) => p.startsWith('enviar')), 'el token de otra cuenta se mandó al Worker');
});

// The case from the phone (24 dec 2026): signed in to the app, several Google accounts on the phone. `token` is
// Android's sheet, which there shows the account chooser: it must not be reached.
await prueba('con sesión iniciada en la app y varias cuentas en el teléfono, tocar «Hablar» no abre ningún selector', async () => {
  const m = mundo({ tokenSilencioso: async (correo) => (correo === CORREO ? { idToken: 'tok-callado', sub: SUB } : null) });
  m.piezas.token = async () => { m.pasos.push('SELECTOR'); return { idToken: 'tok-elegido', sub: SUB }; };
  m.piezas.enviar = workerConSesiones(m);
  assert.equal((await m.conectar()).ok, true);
  assert.ok(!m.pasos.includes('SELECTOR'), 'se abrió el selector de cuentas con la sesión ya iniciada');
  assert.ok(m.pasos.includes(`enviar ${VOZ.workerUrl}/voz/sesion Bearer tok-callado`), 'el token pedido en silencio no se cambió por una sesión');
  assert.deepEqual(m.guardadas.get(SUB), sesionDe(SUB, 30), 'tras la primera vez debe quedar la sesión guardada');
});

await prueba('el token silencioso tiene que ser de la cuenta exacta: el de otra no se usa, y solo si no hay otro camino sale la hoja', async () => {
  const deOtra = mundo({ tokenSilencioso: async () => ({ idToken: 'tok-de-otra', sub: 'otra-cuenta' }) });
  assert.equal((await deOtra.conectar()).ok, true);
  assert.ok(!deOtra.pasos.some((p) => p.includes('tok-de-otra')), 'se usó el token de otra cuenta');
  assert.equal(deOtra.pasos.filter((p) => p === 'token').length, 1, 'sin token callado válido, queda la hoja de Android como último recurso');

  const truena = mundo({ tokenSilencioso: async () => { throw new Error('servicios de Google caídos'); } });
  assert.equal((await truena.conectar()).ok, true, 'un fallo al pedir en silencio no debe impedir hablar');
  assert.equal(truena.pasos.filter((p) => p === 'token').length, 1);

  const sinCorreo = mundo();
  const promesa = servicio.abrirConversacion({ sub: SUB, correo: null }, () => {}, sinCorreo.piezas);
  await haySocket(sinCorreo);
  sinCorreo.socket.onmessage({ data: binario({ setupComplete: {} }) });
  assert.equal((await promesa).ok, true);
  assert.ok(!sinCorreo.pasos.some((p) => p.startsWith('silencioso')), 'sin correo no hay cuenta que nombrar');
});

await prueba('al entrar a la app la sesión de voz se obtiene ahí mismo y queda guardada; después nadie pregunta nada', async () => {
  const entrada = mundo();
  entrada.piezas.enviar = workerConSesiones(entrada);
  assert.deepEqual(await servicio.canjearSesionDeVoz(SUB, 'tok-de-entrada', entrada.piezas), sesionDe(SUB, 30));
  assert.deepEqual(entrada.guardadas.get(SUB), sesionDe(SUB, 30));

  const despues = mundo();
  despues.piezas.sesion.leer = async (sub) => entrada.guardadas.get(sub) ?? null;
  despues.piezas.token = async () => { despues.pasos.push('SELECTOR'); return null; };
  assert.equal((await despues.conectar()).ok, true);
  assert.ok(!despues.pasos.some((p) => p === 'SELECTOR' || p.startsWith('silencioso')), 'con la sesión de la entrada no hace falta pedirle nada a Google');

  // It never breaks signing in: no network, another account's session or a Worker without sessions leave nothing.
  for (const enviar of [async () => { throw new Error('sin red'); }, async () => ({ status: 503, cuerpo: {} }), async () => ({ status: 200, cuerpo: { sub: 'otra-cuenta', ...sesionDe('otra-cuenta', 30) } })]) {
    const m = mundo();
    m.piezas.enviar = enviar;
    assert.equal(await servicio.canjearSesionDeVoz(SUB, 'tok', m.piezas), null);
    assert.equal(m.guardadas.size, 0);
  }
});

/* ── the conversation as text (24 dec 2026): what the person said and what Wero answered, readable on screen ── */

const trans = await importarTs('src/domain/transcripcionVoz.ts');
const oyo = (text) => ({ serverContent: { inputTranscription: { text } } });
const dijo = (text, extra = {}) => ({ serverContent: { outputTranscription: { text }, ...extra } });

await prueba('texto: lo que oyó de la persona y lo que contesta Wero llegan como texto, con sus acentos, en texto o binario', () => {
  assert.deepEqual(voz.leerMensaje(binario(oyo('I goed to the store'))), [{ tipo: 'texto', quien: 'tu', texto: 'I goed to the store' }]);
  assert.deepEqual(voz.leerMensaje(JSON.stringify(dijo('Almost! We say “I went”.'))), [{ tipo: 'texto', quien: 'wero', texto: 'Almost! We say “I went”.' }]);
  assert.deepEqual(voz.leerMensaje(binario(dijo(' ¿Café? — sí, niño 👍'))), [{ tipo: 'texto', quien: 'wero', texto: ' ¿Café? — sí, niño 👍' }], 'los acentos, signos y emojis se rompen al leer el binario');
  assert.deepEqual(voz.leerMensaje(new Uint8Array(binario(dijo('naïve')))), [{ tipo: 'texto', quien: 'wero', texto: 'naïve' }]);
  // Text and audio in one message: both, text first. The end of the turn closes it.
  const junto = { serverContent: { outputTranscription: { text: 'Good.' }, ...audioDelModelo('V1').serverContent, turnComplete: true } };
  assert.deepEqual(voz.leerMensaje(binario(junto)), [{ tipo: 'texto', quien: 'wero', texto: 'Good.' }, { tipo: 'audio', trozos: ['V1'] }, { tipo: 'turno' }]);
  for (const vacio of [{ serverContent: { outputTranscription: {} } }, { serverContent: { outputTranscription: { text: '' } } }, { serverContent: { inputTranscription: { text: 7 } } }]) {
    assert.deepEqual(voz.leerMensaje(binario(vacio)), [], 'una transcripción vacía no es texto');
  }
});

await prueba('texto: las piezas se juntan en renglones; cambia de renglón al cambiar quien habla o al terminar el turno', () => {
  let l = [];
  for (const [q, t] of [['tu', ' I goed'], ['tu', ' to the store'], ['wero', 'Almost! We say'], ['wero', ' "I went to the store".']]) l = trans.agregarTexto(l, q, t);
  assert.deepEqual(l.map((x) => [x.quien, trans.textoVisible(x)]), [['tu', 'I goed to the store'], ['wero', 'Almost! We say "I went to the store".']]);
  l = trans.cerrarTurno(l);
  l = trans.agregarTexto(l, 'wero', 'Try again.');
  assert.deepEqual(l.map((x) => trans.textoVisible(x)), ['I goed to the store', 'Almost! We say "I went to the store".', 'Try again.'], 'tras terminar el turno, lo siguiente va en su propio renglón');
  assert.equal(new Set(l.map((x) => x.id)).size, l.length, 'cada renglón necesita su propio id');
  const antes = l;
  assert.deepEqual(trans.agregarTexto(l, 'tu', ''), antes, 'una pieza vacía no agrega nada');
  let muchas = [];
  for (let i = 0; i < trans.MAX_LINEAS_VOZ + 15; i++) muchas = trans.cerrarTurno(trans.agregarTexto(muchas, i % 2 ? 'tu' : 'wero', `linea ${i}`));
  assert.equal(muchas.length, trans.MAX_LINEAS_VOZ);
  assert.equal(trans.textoVisible(muchas.at(-1)), `linea ${trans.MAX_LINEAS_VOZ + 14}`, 'se queda lo más nuevo');
});

await prueba('texto: la sesión entrega cada pieza en orden y avisa el fin de turno; nada antes de empezar ni después de colgar', async () => {
  const m = mundo();
  const piezas = [];
  const promesa = servicio.abrirConversacion(CUENTA, () => {}, m.piezas, (p) => piezas.push(p));
  await haySocket(m);
  m.socket.onmessage({ data: binario(dijo('demasiado pronto')) });
  m.socket.onmessage({ data: binario({ setupComplete: {} }) });
  const r = await promesa;
  assert.deepEqual(piezas, [], 'llegó texto antes de que la conversación empezara');
  m.socket.onmessage({ data: binario(oyo('I goed')) });
  m.socket.onmessage({ data: binario(dijo('We say went.', { turnComplete: true })) });
  // Spec extended on purpose (24 dec 2026): what reaches the screen is now a list of happenings (text, end of turn,
  // interruption, correction), not only text.
  assert.deepEqual(piezas, [{ tipo: 'texto', quien: 'tu', texto: 'I goed' }, { tipo: 'texto', quien: 'wero', texto: 'We say went.' }, { tipo: 'turno' }]);
  r.cerrar();
  m.socket.onmessage({ data: binario(dijo('tarde')) });
  assert.equal(piezas.length, 3, 'siguió llegando texto después de colgar');
});

/** The real screen, hook and session, with a fake Worker behind the phone's own WebSocket and fetch. */
async function pantallaDeVoz(guardado = { historial: [] }, segundosEnElTelefono = 300, sesionGuardada = null) {
  const { color } = await importarTs('src/theme/paleta.ts');
  const g = { socket: null, saldo: { ...SALDO }, bajadas: 0, guardado, color };
  globalThis.fetch = async () => ({ status: 200, json: async () => g.saldo });
  globalThis.WebSocket = class {
    constructor(url, _protocolos, opciones) { Object.assign(this, { url, opciones, enviados: [], cerrado: false }); g.socket = this; }
    send(t) { this.enviados.push(t); }
    close() { this.cerrado = true; }
  };
  const caja = (nombre) => ({ children }) => mundo.jsx(nombre, { children });
  const mundo = crearMundo({
    'src/theme/index.ts': new Proxy({ color, font: { family: cualquiera(), size: { xs: 12, sm: 14, md: 16, lg: 20, xl: 26 } } }, { get: (o, k) => (k in o ? o[k] : cualquiera()) }),
    // The list is a host node here, so a test can see what it is given and play the part of the real list's ref.
    'react-native': {
      View: 'View', Text: 'Text', StyleSheet: { create: (x) => x },
      // An inverted list draws its data bottom-up: on screen the first item is the lowest one.
      FlatList: (p) => {
        const hijos = (p.data ?? []).map((item, index) => ({ ...p.renderItem({ item, index }), key: p.keyExtractor(item, index) }));
        return mundo.jsx('Lista', { ...p, children: p.inverted ? hijos.reverse() : hijos });
      },
    },
    'src/services/historialVoz.ts': {
      leerHistorialVoz: async () => g.guardado.historial,
      guardarHistorialVoz: async (_usuario, h) => { g.guardado.historial = JSON.parse(JSON.stringify(h)); },
    },
    '@react-navigation/native': { useNavigation: () => ({ goBack() {} }) },
    'modules/wero-google-auth/index.ts': { iniciarSesionAutomatica: async () => ({ idToken: 'tok-123', sub: SUB }), tokenDeCuenta: async () => null },
    'modules/wero-voz-audio/index.ts': { disponible: true, iniciar: async () => {}, reproducir() {}, vaciar() {}, detener() {}, alAudio: () => () => {} },
    'src/services/audio/nativo.ts': { permisoMicrofono: async () => true },
    'src/services/fallas.ts': { sinEsperar() {} },
    'src/estado/useAuthStore.ts': { useAuthStore: (sel) => sel({ user: { id: 1, google_sub: SUB, email: CORREO } }) },
    'src/services/sesionVoz.ts': { leerSesionVoz: async () => sesionGuardada, guardarSesionVoz: async () => {}, olvidarSesionVoz: async () => {} },
    'src/data/repos/minutosVoz.ts': { leerMinutos: async () => null, guardarMinutos: async () => {}, descontarMinutos: async () => ({ plan: 'prueba', usadosSeg: 0, disponiblesSeg: 290, reinicioEn: null }) },
    'src/shared/hooks/useCarga.ts': { useCarga: () => DATOS },
    'src/shared/hooks/useCortarAudioAlSalir.ts': { useCortarAudioAlSalir() {} },
    'src/shared/ui/HojaConsentimiento.tsx': { useConsentimiento: () => ({ pedir: async () => true, hoja: null }) },
    'src/shared/ui/index.ts': {
      Button: ({ label, onPress }) => mundo.jsx('Pressable', { onPress, accessibilityLabel: label, children: mundo.jsx('Text', { children: label }) }),
      Card: caja('Card'), Screen: caja('Screen'), NotaInfo: caja('Nota'), Header: () => null, Icon: (p) => mundo.jsx('Icon', p),
      Presionable: ({ children, ...p }) => mundo.jsx('Pressable', { ...p, children }),
      Carga: ({ carga, children }) => children(carga.datos),
    },
  });
  const DATOS = { datos: { plan: 'prueba', usadosSeg: 0, disponiblesSeg: segundosEnElTelefono, reinicioEn: null }, estado: 'listo', demora: false, reintentar() {} };
  const { ConversacionVozScreen } = mundo.cargar('src/features/conversacion/screens/ConversacionVozScreen.tsx');
  const dibujar = async () => {
    let arbol = mundo.montar(mundo.jsx(ConversacionVozScreen, {}));
    for (let k = 0; k < 30; k++) {
      for (let i = 0; i < 12; i++) await tic();
      if (!mundo.sucio()) break;
      arbol = mundo.montar(mundo.jsx(ConversacionVozScreen, {}));
    }
    return mundo.aplanar(arbol);
  };
  const textos = (arbol) => arbol.filter((n) => n.texto).map((n) => n.texto);
  return { g, dibujar, textos, mundo };
}

await prueba('pantalla: al llegar una respuesta con corrección, lo que dijiste y la corrección de Wero quedan escritos, y siguen ahí al colgar', async () => {
  const { g, dibujar, textos } = await pantallaDeVoz();
  let arbol = await dibujar();
  assert.ok(!textos(arbol).some((t) => t === 'Tú' || t === 'Wero'), 'antes de hablar no debe haber conversación en pantalla');
  arbol.find((n) => n.props?.onPress && n.props.accessibilityLabel === 'Hablar con Wero').props.onPress();
  for (let i = 0; i < 40 && !g.socket; i++) await tic();
  assert.ok(g.socket, 'tocar «Hablar» no abrió la conversación');
  assert.equal(g.socket.opciones.headers.Authorization, 'Bearer tok-123');
  g.socket.onmessage({ data: binario({ setupComplete: {} }) });
  arbol = await dibujar();
  assert.ok(arbol.some((n) => n.props?.accessibilityLabel === 'Terminar la conversación'), 'la conversación no quedó abierta');

  g.socket.onmessage({ data: binario(oyo(' I goed to')) });
  g.socket.onmessage({ data: binario(oyo(' the store yesterday')) });
  g.socket.onmessage({ data: binario(dijo('Almost! We say')) });
  g.socket.onmessage({ data: binario(dijo(' “I went to the store”, not “goed”.', { turnComplete: true })) });
  arbol = await dibujar();
  const vistos = textos(arbol);
  const iTu = vistos.indexOf('I goed to the store yesterday');
  const iWero = vistos.indexOf('Almost! We say “I went to the store”, not “goed”.');
  assert.ok(iTu >= 0, `lo que dijo la persona no está en pantalla: ${vistos.join(' | ')}`);
  assert.ok(iWero > iTu, 'la corrección de Wero no está en pantalla, completa y después de lo que dijo la persona');
  assert.equal(vistos[iTu - 1], 'Tú', 'no dice de quién es el renglón');
  assert.equal(vistos[iWero - 1], 'Wero', 'no dice de quién es el renglón');

  arbol.find((n) => n.props?.onPress && n.props.accessibilityLabel === 'Terminar la conversación').props.onPress();
  arbol = await dibujar();
  assert.equal(g.socket.cerrado, true);
  assert.ok(textos(arbol).includes('Almost! We say “I went to the store”, not “goed”.'), 'al colgar se borró la corrección: ya no se puede releer');
});

await prueba('al cortarse, la app se entera de quién cerró y por qué: lo dice el Worker o, si se cayó la conexión, el propio socket', async () => {
  const delWorker = mundo();
  const fines = [];
  let promesa = servicio.abrirConversacion(CUENTA, (motivo, detalle) => fines.push([motivo, detalle]), delWorker.piezas);
  await haySocket(delWorker);
  delWorker.socket.onmessage({ data: binario({ setupComplete: {} }) });
  await promesa;
  delWorker.socket.onmessage({ data: binario({ wero: 'fin', motivo: 'cerrada', origen: 'modelo', codigo: 1011, razon: 'Internal error encountered.' }) });
  delWorker.socket.onclose({ code: 1000, reason: 'cerrada' });
  assert.deepEqual(fines, [['cerrada', 'modelo · 1011 · Internal error encountered.']]);

  const caida = mundo();
  fines.length = 0;
  promesa = servicio.abrirConversacion(CUENTA, (motivo, detalle) => fines.push([motivo, detalle]), caida.piezas);
  await haySocket(caida);
  caida.socket.onmessage({ data: binario({ setupComplete: {} }) });
  await promesa;
  caida.socket.onclose({ code: 1006, reason: '' });
  assert.deepEqual(fines, [['red', 'conexión · 1006']]);
});

/* ── corrections as data, history, the list following the newest line, interruptions (24 dec 2026, second round) ── */

const hist = await importarTs('src/domain/historialVoz.ts');
/** What the Worker's corrector says about one turn of the person. */
const revision = (turno, dijo, errores) => ({ wero: 'correccion', turno, dijo, errores });
const err = (dijo, correcto, porque = 'Porque así se dice.', clase = 'error') => ({ clase, dijo, correcto, porque });
const estiloDe = (n) => Object.assign({}, ...[n.props?.style].flat(Infinity).filter((x) => x && typeof x === 'object'));
/** Opens a conversation on the mounted screen and leaves it talking. */
async function hablando(p) {
  const arbol = await p.dibujar();
  arbol.find((n) => n.props?.onPress && n.props.accessibilityLabel === 'Hablar con Wero').props.onPress();
  for (let i = 0; i < 40 && !p.g.socket; i++) await tic();
  p.g.socket.onmessage({ data: binario({ setupComplete: {} }) });
  return p.dibujar();
}
/** The burbuja (its flattened nodes) that holds this exact text among its descendants. */
const burbujaCon = (p, arbol, texto) => {
  const candidatas = arbol.filter((n) => n.type === 'View' && n.hijos && p.mundo.textoDe(n).includes(texto));
  return p.mundo.aplanar([candidatas.at(-1)]);
};

// Design changed on purpose (24 dec 2026): the voice model no longer reports corrections through a tool. The Worker has
// a text model review each whole sentence and sends `{wero:'correccion', turno, dijo, errores}`.
await prueba('corrección: llega del corrector del Worker con el número de su turno, y solo un dato válido cuenta', async () => {
  const bueno = err('goes', 'go', 'Con "we" el verbo va sin -s: we go.');
  assert.deepEqual(voz.leerMensaje(binario(revision(2, 'We goes there.', [bueno, { ...bueno, clase: 'regular' }, { ...bueno, porque: ' ' }, { ...bueno, correcto: '' }, { dijo: 'x' }, null, 'goes']))), [{ tipo: 'revision', turno: 2, dijo: 'We goes there.', errores: [bueno] }]);
  assert.deepEqual(voz.leerMensaje(binario(revision(1, 'I went home.', []))), [{ tipo: 'revision', turno: 1, dijo: 'I went home.', errores: [] }], 'una frase sin errores también es un dato');
  for (const malo of [revision(0, 'a b', []), revision(1.5, 'a b', []), revision('1', 'a b', []), revision(1, null, []), revision(1, 'a b', 'nada'), { wero: 'correccion' }]) {
    assert.deepEqual(voz.leerMensaje(binario(malo)), [], `se aceptó como corrección: ${JSON.stringify(malo)}`);
  }
  // The voice model's tool is gone: a tool call is nothing to the app, and the app answers nothing.
  const m = mundo();
  const sucesos = [];
  const promesa = servicio.abrirConversacion(CUENTA, () => {}, m.piezas, (x) => sucesos.push(x));
  await haySocket(m);
  m.socket.onmessage({ data: binario({ setupComplete: {} }) });
  await promesa;
  const antes = m.socket.enviados.length;
  m.socket.onmessage({ data: binario({ toolCall: { functionCalls: [{ id: 'c1', name: 'anotar_correccion', args: { clase: 'error', dijo: 'I go', correcto: 'I went' } }] } }) });
  m.socket.onmessage({ data: binario(revision(1, 'We goes there.', [bueno])) });
  m.socket.onmessage({ data: binario(revision(1, 'We goes there.', 'basura')) });
  assert.deepEqual(sucesos, [{ tipo: 'revision', turno: 1, dijo: 'We goes there.', errores: [bueno] }]);
  assert.equal(m.socket.enviados.length, antes, 'la app ya no le contesta nada al modelo por una corrección');
});

const FRASE_LARGA = 'The most of the time uh with my brother goes goes there because we likes a lot to listen music.';
const ERRORES_LARGA = [
  err('The most of the time', 'Most of the time', '"Most of the time" va sin "the" al inicio.'),
  err('likes', 'like', 'Con "we" el verbo va sin -s: we like.'),
  err('listen music', 'listen to music', '"Listen" siempre lleva "to": listen to music.'),
];
const marcados = (burbuja) => burbuja.filter((n) => n.type === 'Text' && n.hijos?.length === 1 && n.hijos[0].texto !== undefined && estiloDe(n).textDecorationLine === 'underline');

// Red is allowed for voice mistakes (Javier's decision, 24 dec 2026; check:color lets only this screen use it).
await prueba('corrección en pantalla: en mi burbuja solo las palabras equivocadas van en rojo y subrayadas, y abajo cada error trae lo correcto en verde y su porqué en español', async () => {
  const p = await pantallaDeVoz();
  await hablando(p);
  p.g.socket.onmessage({ data: binario(oyo(FRASE_LARGA)) });
  p.g.socket.onmessage({ data: binario(dijo('Most of the time, you go with your brother because you LIKE listening to music.', { turnComplete: true })) });
  p.g.socket.onmessage({ data: binario(revision(1, FRASE_LARGA, ERRORES_LARGA)) });
  const arbol = await p.dibujar();
  const mia = burbujaCon(p, arbol, 'with my brother goes goes there because we');
  assert.deepEqual(marcados(mia).map((n) => n.hijos[0].texto), ['The most of the time', 'likes', 'listen music'], 'deben ir señaladas las palabras equivocadas y nada más (nunca la frase entera)');
  for (const n of marcados(mia)) assert.equal(estiloDe(n).color, p.g.color.riskStrong, `«${n.hijos[0].texto}» no va en rojo`);
  assert.ok(p.g.color.riskStrong !== p.g.color.correct && p.g.color.riskStrong !== p.g.color.accent, 'el rojo de un error no puede ser el verde de lo correcto ni el azul de una sugerencia');
  assert.ok(mia.some((n) => n.texto === ' uh with my brother goes goes there because we '), 'lo que no es error (titubeos, palabras repetidas) se pinta normal');
  assert.equal(mia.filter((n) => n.type === 'Icon' && n.props.name === 'close' && n.props.color === p.g.color.riskStrong).length, 3, 'cada error lleva su ícono: no puede depender solo del color');
  assert.equal(mia.filter((n) => n.texto === 'Se dice: ').length, 3);
  for (const e of ERRORES_LARGA) {
    const correcto = mia.find((n) => n.type === 'Text' && n.hijos?.length === 1 && n.hijos[0].texto === e.correcto);
    assert.ok(correcto, `falta la forma correcta «${e.correcto}»`);
    assert.equal(estiloDe(correcto).color, p.g.color.correct, 'la forma correcta va en verde');
    assert.ok(mia.some((n) => n.texto === e.porque), `falta la explicación en español: ${e.porque}`);
  }
  assert.ok(!mia.some((n) => n.texto === 'Bien dicho'));
});

await prueba('corrección en pantalla: cada corrección se pinta en la burbuja de su turno, nunca en otra, llegue en el orden que llegue', async () => {
  const p = await pantallaDeVoz();
  await hablando(p);
  p.g.socket.onmessage({ data: binario(oyo('Walk around.')) });
  p.g.socket.onmessage({ data: binario(dijo('Where do you walk?', { turnComplete: true })) });
  p.g.socket.onmessage({ data: binario(oyo("We doesn't have a good relationship.")) });
  p.g.socket.onmessage({ data: binario(dijo('I see.', { turnComplete: true })) });
  p.g.socket.onmessage({ data: binario(oyo("What's going?")) });
  p.g.socket.onmessage({ data: binario(dijo('Ok.', { turnComplete: true })) });
  // The second turn's review arrives first (the first one took longer), as on 24 dec 2026.
  p.g.socket.onmessage({ data: binario(revision(2, "We doesn't have a good relationship.", [err("doesn't", "don't", 'Con "we" se usa "don\'t".')])) });
  let arbol = await p.dibujar();
  const walk = () => burbujaCon(p, arbol, 'Walk around.');
  assert.ok(!walk().some((n) => n.type === 'Icon' || n.texto === 'Se dice: '), '«Walk around.» muestra la corrección de otra frase');
  assert.deepEqual(marcados(burbujaCon(p, arbol, 'have a good relationship.')).map((n) => n.hijos[0].texto), ["doesn't"]);
  p.g.socket.onmessage({ data: binario(revision(1, 'Walk around.', [])) });
  arbol = await p.dibujar();
  assert.ok(walk().some((n) => n.texto === 'Bien dicho') && walk().some((n) => n.type === 'Icon' && n.props.name === 'check' && n.props.color === p.g.color.correct), 'una frase bien dicha lleva su palomita verde');
  assert.equal(marcados(walk()).length, 0);
  // A review whose sentence is not the one in that bubble, or of a turn that does not exist, paints nothing.
  p.g.socket.onmessage({ data: binario(revision(3, "We doesn't have a good relationship.", [err("doesn't", "don't")])) });
  p.g.socket.onmessage({ data: binario(revision(9, "What's going?", [err("What's going", "What's going on")])) });
  arbol = await p.dibujar();
  const tercera = burbujaCon(p, arbol, "What's going?");
  assert.ok(!tercera.some((n) => n.type === 'Icon' || estiloDe(n).textDecorationLine === 'underline'), 'se pintó una corrección que no era de esa frase');
  p.g.socket.onmessage({ data: binario(revision(3, "What's going?", [err("What's going", "What's going on", 'La expresión completa lleva "on".'), err('palabras que no dijo', 'x')])) });
  arbol = await p.dibujar();
  assert.deepEqual(marcados(burbujaCon(p, arbol, "What's going?")).map((n) => n.hijos[0].texto), ["What's going"]);
  assert.equal(burbujaCon(p, arbol, "What's going?").filter((n) => n.texto === 'Se dice: ').length, 1, 'un error cuyas palabras no están en la frase no se pinta');
});

await prueba('corrección en pantalla: cuando Wero repite mi frase corregida, primero va lo que dije en rojo, chico y tachado, y enseguida lo correcto en verde', async () => {
  const p = await pantallaDeVoz();
  await hablando(p);
  p.g.socket.onmessage({ data: binario(oyo("We doesn't have a good relationship.")) });
  p.g.socket.onmessage({ data: binario(dijo("That is very honest of you. We DON'T have a good relationship. Why is that?", { turnComplete: true })) });
  let arbol = await p.dibujar();
  let deWero = burbujaCon(p, arbol, 'That is very honest of you.');
  assert.ok(!deWero.some((n) => estiloDe(n).textDecorationLine), 'sin dato del corrector no se pinta nada en la respuesta de Wero');
  p.g.socket.onmessage({ data: binario(revision(1, "We doesn't have a good relationship.", [err("doesn't", "don't", 'Con "we" se usa "don\'t".')])) });
  arbol = await p.dibujar();
  deWero = burbujaCon(p, arbol, 'That is very honest of you.');
  const hojas = deWero.filter((n) => n.type === 'Text' && n.hijos?.length === 1 && n.hijos[0].texto !== undefined);
  const iAntes = hojas.findIndex((n) => n.hijos[0].texto === "doesn't");
  const iBien = hojas.findIndex((n) => n.hijos[0].texto === "DON'T");
  assert.ok(iAntes >= 0 && iBien === iAntes + 1, 'lo que dije debe ir justo antes de la forma correcta');
  const antes = estiloDe(hojas[iAntes]);
  assert.equal(antes.color, p.g.color.riskStrong, 'lo que dije va en rojo');
  assert.equal(antes.textDecorationLine, 'line-through', 'lo que dije va tachado: no puede depender solo del color');
  const base = estiloDe(deWero.find((n) => n.type === 'Text' && n.props.accessibilityLanguage === 'en-US'));
  assert.ok(antes.fontSize < base.fontSize, 'lo que dije va más chico que el resto');
  assert.equal(estiloDe(hojas[iBien]).color, p.g.color.correct, 'lo correcto va en verde');
  // "go" inside "going" is not the right form being said.
  p.g.socket.onmessage({ data: binario(oyo('We goes there.')) });
  p.g.socket.onmessage({ data: binario(dijo('Are you going today?', { turnComplete: true })) });
  p.g.socket.onmessage({ data: binario(revision(2, 'We goes there.', [err('goes', 'go', 'Con "we" el verbo va sin -s: we go.')])) });
  arbol = await p.dibujar();
  assert.ok(!burbujaCon(p, arbol, 'Are you going today?').some((n) => estiloDe(n).textDecorationLine), 'se marcó «go» dentro de «going»');
  assert.deepEqual(marcados(burbujaCon(p, arbol, 'We goes there.')).map((n) => n.hijos[0].texto), ['goes']);
});

await prueba('corrección en pantalla: una sugerencia va en un tercer color con su ícono, y sin dato no se pinta nada', async () => {
  const p = await pantallaDeVoz();
  await hablando(p);
  p.g.socket.onmessage({ data: binario(oyo('I will tell my pop.')) });
  p.g.socket.onmessage({ data: binario(dijo('Nice. When?', { turnComplete: true })) });
  p.g.socket.onmessage({ data: binario(revision(1, 'I will tell my pop.', [err('my pop', 'my dad', 'Es más común decir "my dad".', 'sugerencia')])) });
  p.g.socket.onmessage({ data: binario(oyo('We played soccer.')) });
  p.g.socket.onmessage({ data: binario(dijo('Great.', { turnComplete: true })) });
  const arbol = await p.dibujar();
  const tercer = p.g.color.accent;
  assert.ok(tercer !== p.g.color.riskStrong && tercer !== p.g.color.correct, 'la sugerencia necesita un color propio');
  const sugerida = burbujaCon(p, arbol, 'I will tell my pop.');
  assert.deepEqual(marcados(sugerida).map((n) => [n.hijos[0].texto, estiloDe(n).color]), [['my pop', tercer]], 'una sugerencia no es un error: no va en rojo');
  assert.ok(sugerida.some((n) => n.type === 'Icon' && n.props.name === 'hint' && n.props.color === tercer));
  assert.ok(sugerida.some((n) => n.texto === 'También puedes decir: '));
  for (const texto of ['We played soccer.', 'Great.', 'Nice. When?']) {
    const sinDato = burbujaCon(p, arbol, texto);
    assert.ok(!sinDato.some((n) => n.type === 'Icon' || estiloDe(n).textDecorationLine), `sin dato del corrector se pintó algo en «${texto}»`);
  }
});

await prueba('historial: al quedarse sin minutos la conversación sigue arriba y el aviso va abajo, y al volver a entrar sigue ahí', async () => {
  const guardado = { historial: [] };
  const p = await pantallaDeVoz(guardado);
  await hablando(p);
  p.g.socket.onmessage({ data: binario(oyo('I goed to the store.')) });
  p.g.socket.onmessage({ data: binario(dijo('We say went.', { turnComplete: true })) });
  p.g.socket.onmessage({ data: binario(revision(1, 'I goed to the store.', [err('goed', 'went', 'El pasado de "go" es "went".')])) });
  await p.dibujar();
  assert.equal(guardado.historial.length, 1, 'la conversación no se guardó al terminar el turno');
  assert.deepEqual(guardado.historial[0].lineas.map((l) => l.texto.trim()), ['I goed to the store.', 'We say went.']);
  assert.deepEqual(guardado.historial[0].lineas[0].errores, [err('goed', 'went', 'El pasado de "go" es "went".')], 'la corrección no se guardó con su frase');
  assert.ok(!JSON.stringify(guardado.historial).includes('inlineData'), 'en el teléfono solo se guarda texto, nunca audio');

  p.g.socket.onmessage({ data: binario({ wero: 'fin', motivo: 'sin_minutos' }) });
  const cerrada = p.textos(await p.dibujar());
  const iAviso = cerrada.indexOf('Se acabó tu prueba gratis');
  // Wero's line is drawn in pieces (the right form is marked), so it is found by its first piece.
  const iTexto = cerrada.indexOf('We say ');
  assert.ok(iAviso >= 0, 'no se avisa que se acabaron los minutos');
  assert.ok(iTexto >= 0, 'al acabarse los minutos se pierde de vista la conversación');
  // Design changed on purpose (26 dec 2026): the notice used to go above and pushed the conversation down.
  assert.ok(iAviso > iTexto, 'el aviso quedó arriba de la conversación (debe ir abajo)');

  // Another day, another visit, no minutes left: what was said is still there to read.
  const otraVisita = await pantallaDeVoz(guardado, 0);
  const vistos = otraVisita.textos(await otraVisita.dibujar());
  assert.ok(vistos.includes('We say ') && vistos.includes('went') && vistos.includes('goed'), 'la conversación guardada (con su corrección) no se ve al volver a entrar');
  assert.ok(vistos.includes('Se acabó tu prueba gratis'), 'sin minutos, la segunda visita también debe decirlo');
});

await prueba('historial: guarda lo dicho, sustituye la misma conversación, no guarda vacías y tiene tope', () => {
  const linea = (id, quien, texto) => ({ id, quien, texto, cerrada: false });
  let h = hist.conConversacion([], { inicio: 100, lineas: [linea(1, 'tu', 'Hi')] });
  h = hist.conConversacion(h, { inicio: 100, lineas: [linea(1, 'tu', 'Hi'), linea(2, 'wero', 'Hello')] });
  assert.equal(h.length, 1, 'guardar otra vez la misma conversación la duplicó');
  assert.deepEqual(h[0].lineas.map((l) => l.texto), ['Hi', 'Hello']);
  assert.deepEqual(hist.conConversacion(h, { inicio: 200, lineas: [linea(1, 'tu', '   ')] }), h, 'una conversación sin nada dicho no se guarda');
  for (let i = 0; i < hist.MAX_CONVERSACIONES_VOZ + 5; i++) h = hist.conConversacion(h, { inicio: 1000 + i, lineas: [linea(1, 'tu', `c${i}`)] });
  assert.equal(h.length, hist.MAX_CONVERSACIONES_VOZ);
  assert.equal(h.at(-1).lineas[0].texto, `c${hist.MAX_CONVERSACIONES_VOZ + 4}`, 'se queda lo más reciente');
  // What comes back from storage is not trusted.
  assert.deepEqual(hist.historialValido('basura'), []);
  assert.deepEqual(hist.historialValido([{ inicio: 'x', lineas: [] }, { inicio: 5, lineas: [{ id: 1, quien: 'otro', texto: 'x' }] }, null]), []);
  // The conversation going on is listed once even if it is already saved.
  const items = hist.itemsDeVoz([{ inicio: 100, lineas: [linea(1, 'tu', 'Hi')] }], { inicio: 100, lineas: [linea(1, 'tu', 'Hi'), linea(2, 'wero', 'Hello')] });
  assert.deepEqual(items.map((i) => (i.tipo === 'fecha' ? 'fecha' : i.linea.texto)), ['fecha', 'Hi', 'Hello']);
});

// Storage changed on purpose (24 dec 2026): the voice session and the conversations left AsyncStorage (which Android
// backs up) for files in `voz/`, a folder the backup leaves out (check:privacidad proves the rule).
await prueba('guardado: sesión e historial viven en archivos de voz/, lo que había en AsyncStorage se muda, y al borrar no queda nada en ningún lado', async () => {
  const disco = new Map();
  const viejo = new Map([['wero:voz:historial:7', JSON.stringify([{ inicio: 5, lineas: [{ id: 1, quien: 'tu', texto: 'Hi there', cerrada: true }] }])], ['wero:voz:sesion:123456', JSON.stringify({ token: 'w1.123456.9.firma', expiraMs: 99 })]]);
  globalThis.__voz = { disco, viejo };
  const FALSOS = {
    'expo-file-system': `const d = globalThis.__voz.disco;
      export const Paths = { document: 'doc' };
      export class Directory { constructor(...p) { this.uri = p.map((x) => x.uri ?? x).join('/'); } get exists() { return d.has(this.uri + '/'); } create() { d.set(this.uri + '/', null); } }
      export class File { constructor(...p) { this.uri = p.map((x) => x.uri ?? x).join('/'); this.dir = p[0].uri + '/'; } get exists() { return d.has(this.uri); }
        create() { if (!d.has(this.dir)) throw new Error('no folder'); d.set(this.uri, ''); } write(t) { if (!d.has(this.uri)) throw new Error('no file'); d.set(this.uri, t); }
        async text() { return d.get(this.uri); } delete() { d.delete(this.uri); } }`,
    '@react-native-async-storage/async-storage': `const v = globalThis.__voz.viejo; export default { getItem: async (k) => v.get(k) ?? null, removeItem: async (k) => { v.delete(k); }, setItem: async () => { throw new Error('lo de voz no se escribe en AsyncStorage'); } };`,
  };
  const historial = await importarTs('src/services/historialVoz.ts', FALSOS);
  const sesion = await importarTs('src/services/sesionVoz.ts', FALSOS);
  assert.deepEqual((await historial.leerHistorialVoz(7)).map((c) => c.lineas[0].texto), ['Hi there'], 'lo guardado antes no se debe perder');
  assert.deepEqual(await sesion.leerSesionVoz('123456'), { token: 'w1.123456.9.firma', expiraMs: 99 });
  assert.equal(viejo.size, 0, 'lo de voz sigue en AsyncStorage, que sí entra al respaldo');
  assert.deepEqual([...disco.keys()].sort(), ['doc/voz/', 'doc/voz/historial-7.json', 'doc/voz/sesion-123456.json']);
  await historial.guardarHistorialVoz(7, [{ inicio: 6, lineas: [{ id: 1, quien: 'tu', texto: 'Bye', cerrada: true }] }]);
  assert.deepEqual((await historial.leerHistorialVoz(7)).map((c) => c.inicio), [6]);
  assert.deepEqual(await historial.leerHistorialVoz(8), [], 'cada usuario tiene lo suyo');
  viejo.set('wero:voz:historial:7', '[]');
  await historial.borrarHistorialVoz(7);
  await sesion.olvidarSesionVoz('123456');
  assert.deepEqual([...disco.keys()], ['doc/voz/'], 'al borrar quedó algo de voz en el teléfono');
  assert.equal(viejo.size, 0);
  // Deleting the user's data goes through that same function.
  const borrado = fs.readFileSync(path.join(ROOT, 'src/services/cuenta/borrado.ts'), 'utf8');
  assert.match(borrado.match(/async function vaciarUsuario[\s\S]*?\n}/)?.[0] ?? '', /await borrarHistorialVoz\(usuarioId\)/, 'borrar la cuenta o los datos dejaría las conversaciones de voz en el teléfono');
});

await prueba('borrar la cuenta le avisa al Worker con la sesión guardada, para que esa sesión deje de servir; sin red no truena', async () => {
  const canje = await importarTs('src/services/canjeSesionVoz.ts', REEMPLAZOS);
  const pedidos = [];
  const enviar = async (url, cabeceras) => { pedidos.push([url, cabeceras.Authorization]); return { status: 200, cuerpo: { olvidada: true } }; };
  assert.equal(await canje.olvidarCuentaDeVoz(SUB, enviar, async () => ({ token: 'w1.sesion', expiraMs: 1 })), true);
  assert.equal(pedidos.length, 1);
  assert.match(pedidos[0][0], /\/voz\/olvidar$/);
  assert.equal(pedidos[0][1], 'Bearer w1.sesion');
  assert.equal(await canje.olvidarCuentaDeVoz(SUB, enviar, async () => null), false, 'sin sesión guardada no hay nada que invalidar');
  assert.equal(pedidos.length, 1);
  assert.equal(await canje.olvidarCuentaDeVoz(SUB, async () => { throw new Error('sin red'); }, async () => ({ token: 'w1.sesion', expiraMs: 1 })), false);
  assert.equal(await canje.olvidarCuentaDeVoz(SUB, async () => ({ status: 401, cuerpo: null }), async () => ({ token: 'w1.sesion', expiraMs: 1 })), false);
  // The account deletion calls it before forgetting the session on the phone.
  const tienda = fs.readFileSync(path.join(ROOT, 'src/estado/useAuthStore.ts'), 'utf8');
  const eliminar = tienda.slice(tienda.indexOf('eliminarCuenta: async'));
  assert.ok(eliminar.indexOf('olvidarCuentaDeVoz(') > 0 && eliminar.indexOf('olvidarCuentaDeVoz(') < eliminar.indexOf('olvidarSesionVoz('), 'al borrar la cuenta hay que avisar al Worker antes de tirar la sesión');
});

// Mechanism changed on purpose (24 dec 2026): scrolling to the end after each piece of text arrived late on the phone
// and left the last message cut off. The list is now inverted, so the newest line is pinned to its bottom edge.
await prueba('el último mensaje queda siempre pegado abajo, completo y arriba del botón, conforme llega texto', async () => {
  const p = await pantallaDeVoz();
  await hablando(p);
  p.g.socket.onmessage({ data: binario(oyo('Hi there.')) });
  p.g.socket.onmessage({ data: binario(dijo('Hello', { turnComplete: true })) });
  let arbol;
  for (const pieza of ['That works', ' too! Listening at home', ' is a great way to relax.']) {
    p.g.socket.onmessage({ data: binario(dijo(pieza)) });
    arbol = await p.dibujar();
    const lista = arbol.find((n) => n.type === 'Lista');
    assert.equal(lista.props.inverted, true, 'la lista debe anclar lo más nuevo abajo sin depender de desplazarse a tiempo');
    const primero = lista.props.data[0];
    assert.equal(primero.tipo, 'linea');
    assert.ok(primero.linea.texto.endsWith(pieza), `lo más nuevo («${pieza}») no es lo que queda pegado abajo`);
    assert.equal(primero.linea.quien, 'wero');
  }
  const lista = arbol.find((n) => n.type === 'Lista');
  // Reading order is kept: oldest at the far end of the inverted list, with its date heading last.
  assert.deepEqual(lista.props.data.map((i) => (i.tipo === 'fecha' ? 'fecha' : i.linea.texto.trim())), ['That works too! Listening at home is a great way to relax.', 'Hello', 'Hi there.', 'fecha']);
  const iLista = arbol.findIndex((n) => n.type === 'Lista');
  const iBoton = arbol.findIndex((n) => n.props?.accessibilityLabel === 'Terminar la conversación');
  assert.ok(iLista >= 0 && iBoton > iLista, 'el botón quedó antes o encima de la lista');
  assert.equal(estiloDe(lista).flex, 1, 'la lista debe ocupar el espacio que queda, no pasar por debajo del botón');
  assert.ok(!arbol.some((n) => estiloDe(n).position === 'absolute'), 'nada debe flotar encima de la conversación');
});

await prueba('si al modelo lo interrumpen, la frase cortada de Wero lo dice en pantalla', async () => {
  const p = await pantallaDeVoz();
  await hablando(p);
  p.g.socket.onmessage({ data: binario(dijo('We were just talking about your dad. Are you going to')) });
  p.g.socket.onmessage({ data: binario({ serverContent: { interrupted: true } }) });
  p.g.socket.onmessage({ data: binario(dijo('Sorry, go ahead.', { turnComplete: true })) });
  const arbol = await p.dibujar();
  assert.ok(burbujaCon(p, arbol, 'Are you going to').some((n) => n.texto === 'Se interrumpió'), 'no se ve que a Wero lo interrumpieron');
  assert.ok(!burbujaCon(p, arbol, 'Sorry, go ahead.').some((n) => n.texto === 'Se interrumpió'), 'una frase completa quedó marcada como interrumpida');
  // An interruption with nothing of Wero's still open (it had finished its turn) marks nothing.
  p.g.socket.onmessage({ data: binario(oyo('Okay.')) });
  p.g.socket.onmessage({ data: binario({ serverContent: { interrupted: true } }) });
  const despues = await p.dibujar();
  assert.ok(!burbujaCon(p, despues, 'Sorry, go ahead.').some((n) => n.texto === 'Se interrumpió'), 'una frase que Wero ya había terminado quedó marcada como interrumpida');
});

await prueba('si el teléfono dice «sin minutos» pero el Worker ya los devolvió, la pantalla se pone al día sola y deja hablar', async () => {
  const p = await pantallaDeVoz({ historial: [] }, 0, { token: `w1.${SUB}.firmado`, expiraMs: Date.now() + 20 * DIA });
  const arbol = await p.dibujar();
  assert.ok(!p.textos(arbol).includes('Se acabó tu prueba gratis'), 'la pantalla siguió diciendo que no hay minutos con 5 minutos en el Worker');
  assert.ok(p.textos(arbol).includes('Te quedan 5 minutos'));
  assert.ok(arbol.some((n) => n.props?.onPress && !n.props.disabled && n.props.accessibilityLabel === 'Hablar con Wero'), 'no hay botón para empezar a hablar');
});

// Beginner mode (26 dec 2026): the Worker sends {wero:'traduccion', dijo, es} for each line of Wero's.
await prueba('traducción: sale en chico y en español debajo de la frase de Wero que traduce, nunca en otra ni en la mía, y se guarda en el historial', async () => {
  const traduccion = (dijo, es) => ({ wero: 'traduccion', dijo, es });
  assert.deepEqual(voz.leerMensaje(binario(traduccion('Hi!', ' ¡Hola! '))), [{ tipo: 'traduccion', dijo: 'Hi!', es: '¡Hola!' }]);
  for (const malo of [traduccion('', 'x'), traduccion('Hi!', ' '), traduccion(3, 'x'), traduccion('Hi!', null), { wero: 'traduccion' }]) assert.deepEqual(voz.leerMensaje(binario(malo)), []);

  const p = await pantallaDeVoz();
  await hablando(p);
  p.g.socket.onmessage({ data: binario(dijo('Hi! How is')) });
  p.g.socket.onmessage({ data: binario(dijo(' your day going?', { turnComplete: true })) });
  p.g.socket.onmessage({ data: binario(oyo('It is very good.')) });
  p.g.socket.onmessage({ data: binario(dijo('Great! What did you do?', { turnComplete: true })) });
  // The first line's translation arrives late, when the conversation is already further on.
  p.g.socket.onmessage({ data: binario(traduccion('Hi! How is your day going?', '¡Hola! ¿Cómo va tu día?')) });
  p.g.socket.onmessage({ data: binario(traduccion('It is very good.', 'Está muy bien.')) });
  p.g.socket.onmessage({ data: binario(traduccion('Otra frase', 'de otra llamada')) });
  const arbol = await p.dibujar();
  const vistos = p.textos(arbol);
  const i = vistos.indexOf('Hi! How is your day going?');
  assert.equal(vistos[i + 1], '¡Hola! ¿Cómo va tu día?', 'la traducción no quedó justo debajo de su frase');
  assert.ok(!vistos.includes('Está muy bien.') && !vistos.includes('de otra llamada'), 'se pintó una traducción que no es de una frase de Wero');
  assert.ok(vistos.includes('Great! What did you do?'), 'sin traducción la frase se ve igual');
  const nodo = arbol.find((n) => n.type === 'Text' && n.hijos?.length === 1 && n.hijos[0].texto === '¡Hola! ¿Cómo va tu día?');
  assert.equal(nodo.props.accessibilityLanguage, 'es-MX', 'el lector de pantalla la leería con voz en inglés');
  assert.equal(estiloDe(nodo).fontSize, 14, 'va en chico');
  assert.equal(p.g.guardado.historial.at(-1).lineas[0].es, '¡Hola! ¿Cómo va tu día?', 'la traducción se pierde al volver a entrar');
});

// The screen felt stuck (26 dec 2026): every piece of text prepared again the twenty kept conversations.
await prueba('durante la llamada solo se dibuja la plática de ahora; al terminar vuelven las guardadas, con la última traducción', async () => {
  const vieja = { inicio: 5, lineas: [{ id: 1, quien: 'wero', texto: 'An old talk', cerrada: true }] };
  const p = await pantallaDeVoz({ historial: [vieja] });
  await hablando(p);
  p.g.socket.onmessage({ data: binario(dijo('See you ')) });
  p.g.socket.onmessage({ data: binario(dijo('soon!')) });
  p.g.socket.onmessage({ data: binario({ wero: 'traduccion', dijo: 'See you soon!', es: '¡Nos vemos pronto!' }) });
  const durante = p.textos(await p.dibujar());
  assert.ok(durante.includes('See you soon!') && durante.includes('¡Nos vemos pronto!'), 'no se ve la plática de ahora completa');
  assert.ok(!durante.includes('An old talk'), 'las pláticas guardadas se dibujan durante la llamada');
  p.g.socket.onmessage({ data: binario({ wero: 'fin', motivo: 'sin_minutos' }) });
  const despues = p.textos(await p.dibujar());
  for (const texto of ['An old talk', 'See you soon!', '¡Nos vemos pronto!']) assert.ok(despues.includes(texto), `al terminar falta «${texto}»`);
  assert.deepEqual(p.g.guardado.historial.map((c) => c.lineas.at(-1).texto), ['An old talk', 'See you soon!']);
});

await prueba('historial: se escribe entero y válido aunque solo se convierta a texto la plática que cambió', async () => {
  let escrito = '';
  globalThis.__escribir = (texto) => { escrito = texto; };
  const { guardarHistorialVoz } = await importarTs('src/services/historialVoz.ts', {
    'src/services/guardadoVoz.ts': 'export const guardarVoz = (_n, _v, texto) => globalThis.__escribir(texto); export const leerVoz = async () => null; export const borrarVoz = async () => {};',
  });
  const de = (inicio, texto) => ({ inicio, lineas: [{ id: 1, quien: 'tu', texto, cerrada: true }] });
  const vieja = de(1, 'Say “hi”, ok?');
  for (const h of [[], [vieja], [vieja, de(2, 'Hi')], [vieja, de(2, 'Hi there')]]) {
    await guardarHistorialVoz(1, h);
    assert.deepEqual(JSON.parse(escrito), h);
  }
});

console.log(`\ncheck:voz-en-vivo ${total} pruebas ok`);
process.exit(0);
