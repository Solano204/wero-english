/**
 * «Practica una palabra» (26 dic 2026):
 *
 *   npm run check:palabra
 *
 *  - qué se puede practicar, «Mis difíciles» y sus sugerencias (src/domain/palabraVoz.ts);
 *  - «Al azar» sale del Vocabulario real, sin repetir las últimas 20, 1 de repaso por cada 2 nuevas, sin groserías ni «ain't»;
 *  - la prueba gratis tiene una bolsa por modo y un plan de paga comparte la suya, contra SQLite;
 *  - la palabra viaja al abrir, nada de lo primero que dice Wero se pierde y todo cobra a su bolsa;
 *  - las pantallas: elegir, la palabra fija, el cierre que ofrece el otro modo y el botón apagado que se lee.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { baseConMigraciones, importarTs, leer, ROOT } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';

const P = await importarTs('src/domain/palabraVoz.ts');
const conv = await importarTs('src/domain/conversacionVoz.ts');
const { VOZ } = await importarTs('src/config/voz.ts');
const E = await importarTs('src/data/esquema.ts');

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}
const DATOS = { datos: { plan: 'prueba', usadosSeg: 0, disponiblesSeg: 300, reinicioEn: null } };
const leidos = [];
const tic = () => new Promise((r) => setImmediate(r));
const varios = async () => { for (let i = 0; i < 20; i++) await tic(); };

await prueba('se practica una palabra o frase corta: se limpia, y lo que el Worker rechazaría no pasa', () => {
  for (const [v, limpia] of [['Throughout', 'Throughout'], ['  I’m  gonna go! ', "I'm gonna go"], ['¿Really?', 'Really'], ['"take off"', 'take off'], ['well-known', 'well-known'], ['a'.repeat(40), 'a'.repeat(40)]]) assert.equal(P.palabraLimpia(v), limpia);
  for (const v of ['', '  ', '?!', "'", 'a'.repeat(41), 'say "hi" now', 'one. two', '24/7', 'a{b}']) assert.equal(P.palabraLimpia(v), null, JSON.stringify(v));
  assert.equal(P.PALABRA_MAX, 40, 'el Worker acepta hasta 40');
});

await prueba('«Mis difíciles»: la nueva va arriba, no se repite, se quita, y lo guardado no se da por bueno', () => {
  const lista = P.agregarDificil(P.agregarDificil(['often'], 'through'), 'Often');
  assert.deepEqual(lista, ['Often', 'through']);
  assert.deepEqual(P.quitarDificil(lista, 'THROUGH'), ['Often']);
  assert.equal(P.agregarDificil(Array.from({ length: P.MAX_DIFICILES }, (_, i) => `w${'a'.repeat(i % 30)}${i}`), 'new').length, P.MAX_DIFICILES);
  assert.deepEqual(P.dificilesValidas(['take off', 5, null, 'a"b', 'well’s']), ['take off', "well's"]);
  assert.deepEqual(P.dificilesValidas({ no: 'lista' }), []);
});

await prueba('las sugerencias salen de lo que Wero corrigió: lo nuevo primero, corto, sin repetir ni lo que ya está', () => {
  const err = (correcto, clase = 'error') => ({ clase, dijo: 'x', correcto, porque: 'y' });
  const c = (inicio, ...errores) => ({ inicio, lineas: [{ id: 1, quien: 'tu', texto: 't', cerrada: true, errores }] });
  const historial = [c(1, err('went'), err('children')), c(2, err('Went'), err('one two three four five'), err('maybe', 'sugerencia'), err('depends on'), err('24/7'))];
  assert.deepEqual(P.sugerencias(historial, ['children']), ['Went', 'depends on']);
  assert.equal(P.sugerencias([c(1, ...['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((x) => err(x)))], []).length, 5);
});

const db = await baseConMigraciones();
const filas = (sql, params) => {
  const st = db.prepare(sql);
  st.bind(params);
  const out = [];
  while (st.step()) out.push(st.getAsObject());
  st.free();
  return out;
};
const { entries } = JSON.parse(leer('assets/data/catalogo.json'));
{
  const columnas = filas('PRAGMA table_info(entrada);', []);
  const valor = (e, c) => {
    const v = e[c.name];
    if (v === null || v === undefined) return c.notnull ? (c.type === 'INTEGER' ? 0 : '') : null;
    return typeof v === 'object' ? JSON.stringify(v) : typeof v === 'boolean' ? Number(v) : v;
  };
  db.run('BEGIN;');
  const st = db.prepare(`INSERT INTO entrada (${columnas.map((c) => c.name).join(', ')}) VALUES (${columnas.map(() => '?').join(', ')});`);
  for (const e of entries) st.run(columnas.map((c) => valor(e, c)));
  st.free();
  db.run('COMMIT;');
}
const { consultaAzar } = await importarTs('src/data/repos/palabraAzarSql.ts');
const azar = (usuario) => { const q = consultaAzar(usuario); return filas(q.sql, q.params).map((f) => f.phrase); };
const tarjeta = (usuario, id, repasada, dominada) => {
  const datos = { usuario_id: usuario, entry_id: id, ultimo_repaso: repasada ? 1000 : null, dominada };
  db.run(`INSERT INTO tarjeta (${Object.keys(datos).join(', ')}) VALUES (?, ?, ?, ?);`, Object.values(datos));
};

await prueba('«Al azar»: del Vocabulario limpio, cortas, sin groserías, sin reglas de pronunciación y sin «ain’t»', () => {
  const porFrase = new Map();
  for (const e of entries) porFrase.set(e.phrase, [...(porFrase.get(e.phrase) ?? []), e]);
  // Every phrase it could ever give, not a sample: the same query without its limit.
  const q = consultaAzar(1);
  const vistas = new Set(filas(q.sql, [...q.params.slice(0, -1), entries.length]).map((f) => f.phrase));
  assert.ok(vistas.size > 500, `solo salen ${vistas.size} distintas: no es el Vocabulario`);
  for (const f of vistas) {
    assert.doesNotMatch(f, /\bain['’]?t\b/i);
    assert.ok(porFrase.get(f).some((e) => e.is_canonical && !e.revisar && e.tipo !== 'regla_fonetica' && e.vulgaridad + e.vulgaridad_en + e.vulgaridad_es === 0 && e.word_count <= 3), f);
  }
  const ain = entries.filter((e) => /\bain['’]t\b/i.test(e.phrase) && e.word_count <= 3 && e.is_canonical && !e.revisar && e.vulgaridad === 0);
  assert.ok(ain.length > 0, 'el catálogo ya no trae «ain’t»: esta prueba no prueba nada');
});

const discoAzar = new Map();
globalThis.__azar = {
  disco: { getItem: async (k) => discoAzar.get(k) ?? null, setItem: async (k, v) => { discoAzar.set(k, v); } },
  db: { getAllAsync: async (sql, p) => filas(sql, p) },
};
const { palabraAlAzar } = await importarTs('src/data/repos/palabraAzar.ts', {
  'src/data/cliente.ts': 'export const getDb = async () => globalThis.__azar.db;',
  '@react-native-async-storage/async-storage': 'export default globalThis.__azar.disco;',
});

await prueba('«Al azar»: de todo el catálogo corto con Modo limpio, sin repetir las últimas 20 de la cuenta, y 1 de repaso por cada 2 nuevas', async () => {
  const limpias = entries.filter((e) => e.is_canonical && !e.revisar && !e.especializado && e.tipo !== 'regla_fonetica' && e.vulgaridad + e.vulgaridad_en + e.vulgaridad_es === 0 && e.word_count <= 3 && e.phrase.length <= P.PALABRA_MAX && !/\bain['’]t\b/i.test(e.phrase));
  const palabras = limpias.filter((e) => e.tipo === 'palabra' && /^[A-Za-z]+$/.test(e.phrase) && limpias.filter((o) => P.palabraLimpia(o.phrase)?.toLowerCase() === e.phrase.toLowerCase()).length === 1);
  const vistas = (usuario, desde, n, dominada = 0) => palabras.slice(desde, desde + n).map((e) => { tarjeta(usuario, e.id, true, dominada); return e.phrase; });
  const tocar = async (usuario, n) => { const s = []; for (let i = 0; i < n; i++) s.push(await palabraAlAzar(usuario, s.at(-1) ?? '')); return s; };
  const sinRepetir = (s) => s.forEach((f, i) => assert.ok(f && !s.slice(Math.max(0, i - 20), i).includes(f), `«${f}» salió otra vez en menos de 20`));

  db.run("INSERT INTO usuario (id, username, pass_hash, pass_salt, created_at) VALUES (3, 'tres', '', '', 0), (4, 'cuatro', '', '', 0), (5, 'cinco', '', '', 0);");
  // Account 2: 30 of review, 5 mastered and 5 saved without studying them (still new).
  const repaso = new Set(vistas(2, 0, 30));
  const dominadas = new Set(vistas(2, 30, 5, 1));
  for (const e of palabras.slice(35, 40)) tarjeta(2, e.id, false, 0);
  // The whole short, clean catalog can come out, on either turn.
  for (const toca of [true, false]) {
    const q = consultaAzar(2, toca);
    const todas = filas(q.sql, [...q.params.slice(0, -1), entries.length]).map((f) => f.phrase);
    assert.deepEqual(new Set(todas), new Set(limpias.map((e) => e.phrase)));
    assert.deepEqual(new Set(todas.slice(-5)), dominadas, 'lo dominado no es ni repaso ni nuevo: va al final');
  }
  const dos = await tocar(2, 150);
  sinRepetir(dos);
  assert.ok(new Set(dos).size > 80, `solo ${new Set(dos).size} distintas en 150`);
  const permitidas = new Set(limpias.map((e) => P.palabraLimpia(e.phrase)));
  assert.ok(dos.every((f) => permitidas.has(f)));
  assert.deepEqual(dos.map((f) => repaso.has(f)), dos.map((_, i) => i % 3 === 2), 'dos nuevas y una de repaso, siempre');

  // Few of review: they wait their 20, and new ones take their place.
  const pocas = new Set(vistas(3, 0, 2));
  const tres = await tocar(3, 60);
  sinRepetir(tres);
  assert.ok(tres.filter((f) => pocas.has(f)).length >= 4, 'las de repaso vuelven cuando ya pasaron 20');
  // None of review: all new.
  const cuatro = await tocar(4, 60);
  sinRepetir(cuatro);
  assert.equal(new Set([...discoAzar.keys()]).size, 3, 'cada cuenta guarda las suyas');
  for (const v of discoAzar.values()) assert.equal(JSON.parse(v).length, 20);
  assert.ok(JSON.parse(discoAzar.get('wero:ultimas-al-azar:4')).every((u) => u.repaso === false));
  // Quick taps are not answered with the same one.
  sinRepetir(await Promise.all(Array.from({ length: 15 }, () => palabraAlAzar(5, ''))));
  assert.equal(JSON.parse(discoAzar.get('wero:ultimas-al-azar:5')).length, 15, 'cada toque rápido cuenta el anterior');

  const fila = (phrase) => ({ phrase, repaso: 0 });
  assert.equal(P.elegirAlAzar([fila("I ain't"), fila('24/7'), fila('Fly!')], '', [])?.frase, 'Fly');
  assert.equal(P.elegirAlAzar([fila('Fly!'), fila('Go')], 'FLY ', [])?.frase, 'Go');
  assert.equal(P.elegirAlAzar([fila('Go')], '', [{ frase: 'go', repaso: false }]), null);
  assert.deepEqual(P.ultimasValidas([{ frase: 'Go', repaso: true }, { frase: 1 }, null, 'x']), [{ frase: 'Go', repaso: true }]);
});

globalThis.__db = {
  getFirstAsync: async (sql, p) => filas(sql, p)[0] ?? null,
  runAsync: async (sql, p) => { db.run(sql, p); },
};
const repo = await importarTs('src/data/repos/minutosVoz.ts', { 'src/data/cliente.ts': 'export const getDb = async () => globalThis.__db; export const esTablaInexistente = () => false;' });

await prueba('la prueba gratis tiene 5 y 5 minutos en bolsas separadas; no se mezclan ni entre personas', async () => {
  assert.deepEqual([VOZ.minutosPrueba, VOZ.minutosPruebaPalabra], [5, 5]);
  assert.equal((await repo.descontarMinutos(1, 100, 'palabra')).disponiblesSeg, 200);
  assert.equal((await repo.descontarMinutos(1, 40)).disponiblesSeg, 260);
  assert.deepEqual([(await repo.leerMinutos(1)).disponiblesSeg, (await repo.leerMinutos(1, 'palabra')).disponiblesSeg], [260, 200]);
  assert.equal((await repo.leerMinutos(2, 'palabra')).disponiblesSeg, 300);
});

await prueba('con un plan de paga los dos modos gastan los mismos minutos', async () => {
  const plan = { plan: 'suscrito', usadosSeg: 0, disponiblesSeg: 7200, reinicioEn: Date.now() + 86_400_000 };
  await repo.guardarMinutos(2, plan, 'palabra');
  await repo.descontarMinutos(2, 600, 'palabra');
  await repo.descontarMinutos(2, 300);
  for (const modo of ['libre', 'palabra']) assert.equal((await repo.leerMinutos(2, modo)).disponiblesSeg, 6300, modo);
  db.run('DELETE FROM usuario WHERE id = 1;');
  assert.equal(filas('SELECT COUNT(*) AS n FROM minutos_palabra WHERE usuario_id = 1;', [])[0].n, 0, 'se va con la cuenta');
  const { MIGRATIONS, SCHEMA_VERSION } = E;
  assert.equal(SCHEMA_VERSION, MIGRATIONS.at(-1).version, 'abrir la app con la base al día no avisa que la base es más nueva');
});

/* ── la conexión ── */
const servicio = await importarTs('src/services/conversacionVoz.ts', {
  '@modules/wero-google-auth': 'export const iniciarSesionAutomatica = async () => null;',
  '@modules/wero-voz-audio': 'export const disponible = false;',
  'src/services/audio/nativo.ts': 'export const permisoMicrofono = async () => false;',
  'src/services/sesionVoz.ts': 'export const leerSesionVoz = async () => null; export const guardarSesionVoz = async () => {}; export const olvidarSesionVoz = async () => {};',
});
const SALDO = { plan: 'prueba', disponibleSeg: 0, palabraSeg: 300, reinicioMs: null };
async function abre(palabra, saldo = SALDO) {
  const m = { url: null, sonido: [], sucesos: [], abrirMicrofono: null };
  const socket = { send() {}, close() {} };
  const piezas = {
    token: async () => ({ idToken: 't', sub: 's' }), permiso: async () => true, tokenDeEntrada: () => null, tokenSilencioso: async () => null,
    sesion: { leer: async () => null, guardar: async () => {}, olvidar: async () => {} },
    enviar: async () => ({ status: 503, cuerpo: null }), ahora: () => 0, pedir: async () => ({ status: 200, cuerpo: saldo }),
    abrirSocket: (url) => { m.url = url; return socket; },
    audio: { disponible: true, iniciar: () => new Promise((r) => { m.abrirMicrofono = r; }), reproducir: (b) => m.sonido.push(b), vaciar() {}, detener() {}, alAudio: () => () => {} },
    esperar: () => () => {},
  };
  m.resultado = servicio.abrirConversacion({ sub: 's', correo: null }, () => {}, piezas, (s) => m.sucesos.push(s), palabra);
  m.llega = (obj) => socket.onmessage({ data: JSON.stringify(obj) });
  await varios();
  return m;
}

await prueba('la palabra viaja al abrir; en plática libre la dirección es la de siempre', async () => {
  const m = await abre("I'm gonna go");
  assert.equal(new URL(m.url).searchParams.get('palabra'), "I'm gonna go");
  assert.equal((await abre('', { ...SALDO, disponibleSeg: 10 })).url, `${VOZ.workerUrl.replace('https', 'wss')}/voz`);
});

await prueba('cada modo mira sus propios minutos, y un Worker que no conoce el modo no abre una plática libre', async () => {
  for (const [palabra, saldo, error] of [
    ['', SALDO, 'sin_minutos'],
    ['take off', { ...SALDO, disponibleSeg: 300, palabraSeg: 0 }, 'sin_minutos'],
    ['take off', { plan: 'prueba', disponibleSeg: 300, reinicioMs: null }, 'no_disponible'],
  ]) {
    const m = await abre(palabra, saldo);
    assert.deepEqual(await m.resultado, { ok: false, error });
    assert.equal(m.url, null);
  }
});

await prueba('Wero habla primero: lo que dice mientras el micrófono abre no se pierde, y suena una sola vez y en orden', async () => {
  const m = await abre('take off');
  const audio = (d, texto) => ({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: d } }] }, outputTranscription: { text: texto } } });
  m.llega({ setupComplete: {} });
  m.llega(audio('A', 'Take '));
  assert.deepEqual([m.sonido, m.sucesos], [[], []], 'sonó sin el altavoz listo');
  m.abrirMicrofono();
  assert.equal((await m.resultado).ok, true);
  m.llega(audio('B', 'off.'));
  assert.deepEqual(m.sonido, ['A', 'B']);
  assert.deepEqual(m.sucesos.map((s) => s.texto), ['Take ', 'off.']);
});

/* ── las pantallas ── */
const ui = (mundo) => ({
  Button: ({ label, onPress, disabled, style, variant }) => mundo.jsx('Pressable', { accessibilityLabel: label, onPress, disabled, style, variant, children: mundo.jsx('Text', { children: label }) }),
  Presionable: ({ children, ...p }) => mundo.jsx('Pressable', { ...p, children }),
  IconButton: ({ etiqueta, onPress }) => mundo.jsx('Pressable', { accessibilityLabel: etiqueta, onPress }),
  Input: (p) => mundo.jsx('Input', p),
  Icon: () => null,
  Header: ({ title, right }) => mundo.jsx('View', { children: [mundo.jsx('Text', { children: title }), right] }),
  Screen: ({ children, footer }) => mundo.jsx('View', { children: [children, footer] }),
  NotaInfo: ({ children }) => mundo.jsx('View', { children }),
  Carga: ({ carga, children }) => children(carga.datos),
});
function monta(archivo, nombre, props, extra) {
  const idas = [];
  const nav = { goBack: () => idas.push(['atras']), navigate: (...a) => idas.push(a), replace: (...a) => idas.push(['replace', ...a]) };
  const mundo = crearMundo({
    'src/theme/index.ts': new Proxy({}, { get: () => cualquiera() }),
    '@react-navigation/native': { useNavigation: () => nav },
    'src/shared/ui/index.ts': new Proxy({}, { get: (_, k) => ui(mundo)[k] }),
    'src/shared/ui/SectionTitle.tsx': { SectionTitle: ({ title }) => mundo.jsx('Text', { children: title }) },
    'src/services/fallas.ts': { sinEsperar() {} },
    'src/features/planes/hooks/useCobros.ts': { useCobros: () => ({ precios: {}, miPlan: null, ocupado: false, aviso: null }) },
    'src/estado/useAuthStore.ts': { useAuthStore: (sel) => sel({ user: { id: 1, google_sub: 's', email: 'e' } }) },
    ...extra,
  });
  const Pieza = mundo.cargar(archivo)[nombre];
  const arbol = () => mundo.aplanar(mundo.montar(mundo.jsx(Pieza, props)));
  return { idas, mundo, arbol, textos: () => arbol().filter((n) => n.texto).map((n) => n.texto), boton: (e) => arbol().find((n) => n.type === 'Pressable' && n.props.accessibilityLabel === e) };
}

await prueba('elegir: se escribe, se toca de la lista o sale al azar; lo que no sirve dice por qué y no abre nada', async () => {
  const guardadas = [];
  const historial = [{ inicio: P.CORRECTOR_CONFIABLE_DESDE, lineas: [{ id: 1, quien: 'tu', texto: 't', cerrada: true, errores: [{ clase: 'error', dijo: 'goed', correcto: 'went', porque: 'p' }] }] }];
  const p = monta('src/features/conversacion/screens/PracticaPalabraScreen.tsx', 'PracticaPalabraScreen', {}, {
    'react-native': {
      View: 'View', Text: 'Text', StyleSheet: { create: (x) => x }, KeyboardAvoidingView: 'View',
      SectionList: (l) => [l.ListHeaderComponent, ...l.sections.map((section) => [l.renderSectionHeader({ section }), ...section.data.map((item) => ({ ...l.renderItem({ item, section }), key: item })), l.renderSectionFooter({ section })])],
    },
    'src/features/conversacion/components/InicioVoz.tsx': { LetraWero: () => null },
    'src/services/palabrasDificiles.ts': { leerDificiles: async () => ['through'], guardarDificiles: async (_u, l) => { guardadas.push(l); } },
    'src/services/historialVoz.ts': { leerHistorialVoz: async () => historial },
    'src/data/repos/palabraAzar.ts': { palabraAlAzar: async (_u, actual) => (actual === 'Fly' ? null : 'Fly') },
  });
  p.arbol();
  await varios();
  const campo = () => p.arbol().find((n) => n.type === 'Input').props;
  p.boton('Practicar con Wero').props.onPress();
  assert.match(campo().error, /palabra o frase corta/);
  assert.deepEqual(p.idas, []);
  campo().onChangeText(' take off! ');
  assert.equal(campo().error, null);
  p.boton('Practicar con Wero').props.onPress();
  p.boton('Elegir through').props.onPress();
  p.boton('Practicar con Wero').props.onPress();
  p.boton('Al azar').props.onPress();
  await varios();
  assert.equal(campo().value, 'Fly');
  p.boton('Al azar').props.onPress();
  await varios();
  assert.match(campo().error, /No se pudo/);
  assert.deepEqual(p.idas, [['ConversacionVoz', { palabra: 'take off' }], ['ConversacionVoz', { palabra: 'through' }]]);
  p.boton('Guardar went en mi lista').props.onPress();
  assert.equal(p.boton('Guardar went en mi lista'), undefined, 'ya está en la lista: no se sugiere otra vez');
  p.boton('Quitar through de mi lista').props.onPress();
  p.boton('Guardar en mi lista').props.onPress();
  assert.deepEqual(guardadas, [['went', 'through'], ['went'], ['Fly', 'went']]);
});

const voz = (estado, extra = {}) => ({
  carga: { datos: {} }, saldo: { plan: 'prueba', usadosSeg: 0, disponiblesSeg: 0, reinicioEn: null }, saldoOtro: null, estado, aviso: null, detalle: '', lineas: [], historial: [], inicio: null, hablar: async () => {}, terminar: async () => {}, ...extra,
});
function platica(palabra, hook) {
  const pedidas = [];
  const p = monta('src/features/conversacion/screens/ConversacionVozScreen.tsx', 'ConversacionVozScreen', palabra ? { route: { params: { palabra } } } : {}, {
    'src/features/conversacion/hooks/useConversacionVoz.ts': { useConversacionVoz: (x) => { pedidas.push(x); return hook; } },
    'src/shared/ui/HojaConsentimiento.tsx': { useConsentimiento: () => ({ pedir: async () => true, hoja: null }) },
    'src/features/conversacion/components/RelojVoz.tsx': { RelojVoz: () => null },
  });
  return { ...p, pedidas };
}

await prueba('la plática con palabra: la palabra se queda fija arriba y dice que Wero empieza; la libre no cambia', () => {
  const p = platica('take off', voz({ tipo: 'hablando' }));
  assert.ok(p.textos().includes('take off') && p.textos().includes('Wero empieza. Escúchalo.') && p.textos().includes('Practica una palabra'));
  assert.equal(p.pedidas[0], 'take off');
  const libre = platica('', voz({ tipo: 'hablando' }));
  assert.ok(libre.textos().includes('Di algo en inglés para empezar.') && libre.textos().includes('Hablar con Wero') && !libre.textos().includes('Practicas'));
  assert.equal(libre.pedidas[0], '');
});

await prueba('al acabarse una bolsa se ofrece la otra si tiene minutos, y siempre los planes', () => {
  const otro = { plan: 'prueba', usadosSeg: 0, disponiblesSeg: 300, reinicioEn: null };
  for (const [palabra, boton, ida] of [['take off', 'Ir a Plática libre', ['replace', 'ConversacionVoz']], ['', 'Ir a Practica una palabra', ['replace', 'PracticaPalabra']]]) {
    const p = platica(palabra, voz({ tipo: 'cerrada', motivo: 'sin_minutos' }, { saldoOtro: otro }));
    assert.ok(p.textos().some((t) => t.startsWith('Te quedan 5 minutos de prueba en')), p.textos().join(' | '));
    p.boton(boton).props.onPress();
    p.boton('Ver planes').props.onPress();
    assert.deepEqual(p.idas, [ida, ['Planes']]);
    const sinNada = platica(palabra, voz({ tipo: 'cerrada', motivo: 'sin_minutos' }, { saldoOtro: { ...otro, disponiblesSeg: 0 } }));
    assert.equal(sinNada.boton(boton), undefined);
    assert.ok(sinNada.textos().includes('Se acabó tu prueba gratis'));
  }
});

await prueba('por dentro: abre con la palabra, cobra a su bolsa, apunta las dos y guarda la palabra con la plática', async () => {
  const v = { cobros: [], guardados: [], historial: [], abierta: null };
  let alSuceso;
  const p = monta('src/features/conversacion/hooks/useConversacionVoz.ts', 'useConversacionVoz', null, {
    'src/data/repos/minutosVoz.ts': {
      leerMinutos: async () => null,
      guardarMinutos: async (_u, s, modo) => { v.guardados.push([modo, s.disponiblesSeg]); },
      descontarMinutos: async (_u, _s, modo) => { v.cobros.push(modo); return { plan: 'prueba', usadosSeg: 0, disponiblesSeg: 250, reinicioEn: null }; },
    },
    'src/services/conversacionVoz.ts': {
      servicioConfigurado: () => true, saldoServidor: async () => null,
      abrirConversacion: async (_c, _t, _p, suceso, palabra) => { v.abierta = palabra; alSuceso = suceso; return { ok: true, saldo: { plan: 'prueba', disponibleSeg: 120, palabraSeg: 280, reinicioMs: null }, cerrar() {} }; },
    },
    'src/services/historialVoz.ts': { leerHistorialVoz: async () => [], guardarHistorialVoz: async (_u, h) => { v.historial = h; } },
    'src/shared/hooks/useCarga.ts': { useCarga: () => DATOS },
    'src/shared/hooks/useCortarAudioAlSalir.ts': { useCortarAudioAlSalir() {} },
  });
  let r;
  const hook = p.mundo.cargar('src/features/conversacion/hooks/useConversacionVoz.ts').useConversacionVoz;
  const Sonda = () => { r = hook('take off'); return null; };
  const dibuja = async () => { for (let i = 0; i < 6; i++) { p.mundo.montar(p.mundo.jsx(Sonda, {})); await varios(); } };
  await dibuja();
  await r.hablar();
  await dibuja();
  assert.equal(v.abierta, 'take off');
  assert.deepEqual(v.guardados, [['palabra', 280], ['libre', 120]]);
  assert.deepEqual([r.saldo.disponiblesSeg, r.saldoOtro.disponiblesSeg], [280, 120]);
  alSuceso({ tipo: 'texto', quien: 'wero', texto: 'Take off.' });
  await r.terminar();
  await dibuja();
  assert.deepEqual([...new Set(v.cobros)], ['palabra']);
  assert.equal(v.historial[0].palabra, 'take off');
  const H = await importarTs('src/domain/historialVoz.ts');
  assert.deepEqual(H.historialValido(JSON.parse(JSON.stringify([{ ...v.historial[0] }, { ...v.historial[0], palabra: 7 }]))).map((c) => c.palabra), ['take off', undefined]);
  assert.match(leer('src/features/conversacion/screens/ResumenVozScreen.tsx'), /conversacion\.palabra \? `Practicaste: \$\{conversacion\.palabra\}`/);
});

await prueba('Hablar enseña los dos modos con sus propios minutos', async () => {
  const saldos = { libre: 60, palabra: 300 };
  const datos = await Promise.all(['libre', 'palabra'].map(async (m) => ({ plan: 'prueba', usadosSeg: 0, disponiblesSeg: saldos[m], reinicioEn: null })));
  const p = monta('src/features/hablar/screens/HablarInicioScreen.tsx', 'HablarInicioScreen', {}, {
    'src/data/repos/minutosVoz.ts': { leerMinutos: async (_u, modo = 'libre') => datos[modo === 'libre' ? 0 : 1] },
    'src/data/repos/seguir.ts': { leerPendientes: async () => null },
    'src/estado/useSettingsStore.ts': { useSettingsStore: (sel) => sel({ modoLimpio: true }) },
    'src/shared/navegacion/iconosModo.ts': { ICONO_MODO: {} },
    'src/shared/hooks/useCarga.ts': { useCarga: (cargar) => { leidos.push(cargar); return { datos: leidos.length % 2 === 1 ? datos : null, estado: 'listo' }; } },
    'src/features/hablar/components/TarjetaModoHablar.tsx': { TarjetaModoHablar: (t) => p.mundo.jsx('Pressable', { accessibilityLabel: t.titulo, onPress: t.onPress, estado: t.estado }) },
    'src/shared/ui/index.ts': { Screen: ({ children }) => children, TituloGrande: () => null },
  });
  assert.deepEqual([p.boton('Plática libre').props.estado, p.boton('Practica una palabra').props.estado], ['Te quedan 1 minuto', 'Te quedan 5 minutos']);
  assert.deepEqual((await leidos[0]()).map((s) => s.disponiblesSeg), [60, 300], 'cada tarjeta lee su bolsa');
  p.boton('Plática libre').props.onPress();
  p.boton('Practica una palabra').props.onPress();
  assert.deepEqual(p.idas, [['ConversacionVoz'], ['PracticaPalabra']]);
});

const luz = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((t, c, i) => t + c * [0.2126, 0.7152, 0.0722][i], 0);
await prueba('Planes: dice los 5 + 5 minutos, y «Muy pronto» sigue apagado pero se lee (4.5:1 o más)', async () => {
  const { color } = await importarTs('src/theme/paleta.ts');
  const p = monta('src/features/planes/screens/PlanesScreen.tsx', 'PlanesScreen', {}, { 'src/theme/index.ts': new Proxy({ color }, { get: (o, k) => o[k] ?? cualquiera() }) });
  assert.ok(p.textos().some((t) => t.includes('5 minutos de plática libre y 5 de Practica una palabra')), p.textos().join(' | '));
  const { disabled, style, variant } = p.boton('Muy pronto').props;
  assert.equal(disabled, true);
  assert.equal(style.opacity, 1, 'quedó con la transparencia de los apagados');
  assert.match(leer('src/shared/ui/Button.tsx'), new RegExp(`${variant}: color\\.text,`), 'el texto de esa variante es el oscuro');
  const [a, b] = [luz(color.text), luz(style.backgroundColor)].sort((x, y) => y - x);
  assert.ok((a + 0.05) / (b + 0.05) >= 4.5);
  assert.match(leer('src/shared/ui/Button.tsx'), /blocked: \{ opacity: 0\.45 \}/, 'los demás botones apagados no cambian');
});

await prueba('la lista se queda en el teléfono, fuera del respaldo, y se va al borrar la cuenta o los datos', () => {
  const s = leer('src/services/palabrasDificiles.ts');
  assert.match(s, /from '\.\/guardadoVoz'/);
  assert.doesNotMatch(s, /AsyncStorage|fetch\(/);
  assert.match(leer('src/services/cuenta/borrado.ts'), /async function vaciarUsuario[\s\S]*?await borrarDificiles\(usuarioId\);[\s\S]*?\n\}/);
  assert.ok(fs.existsSync(path.join(ROOT, 'src/features/conversacion/screens/PracticaPalabraScreen.tsx')));
  assert.match(leer('src/app/navegacion/RootNavigator.tsx'), /name="PracticaPalabra"/);
});

console.log(`\ncheck:palabra ${total} pruebas ok`);
