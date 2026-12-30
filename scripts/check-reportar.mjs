/**
 * Reportar algo que dijo Wero (30 dic 2026): npm run check:reportar
 *
 *  - cada burbuja de Wero trae «Reportar» (las de la persona no), en Plática libre y en Practica una palabra;
 *  - en vivo no sale: abrir la hoja colgaría la plática;
 *  - la hoja pide motivo, el comentario es opcional, y al enviar da las gracias, también sin internet;
 *  - solo sale del teléfono la respuesta, el motivo, el comentario y el modo;
 *  - lo que no se pudo mandar espera en el teléfono, se manda una sola vez y se va al borrar los datos.
 */
import assert from 'node:assert/strict';
import { importarTs, leer } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}
const RN = { View: 'View', Text: 'Text', ScrollView: 'ScrollView', KeyboardAvoidingView: 'View', StyleSheet: { create: (x) => x, absoluteFill: {} } };
const TEMA = new Proxy({}, { get: () => cualquiera() });
const { itemsDeVoz } = await importarTs('src/domain/historialVoz.ts');
const { COMENTARIO_MAX, MOTIVOS_REPORTE } = await importarTs('src/domain/reporteWero.ts');
const DIJO = 'I go yesterday';
const WERO = 'You WENT yesterday. Where did you go?';
const platica = (inicio, extra = {}) => ({ inicio, lineas: [{ id: 1, quien: 'tu', texto: DIJO, cerrada: true }, { id: 2, quien: 'wero', texto: WERO, cerrada: true }], ...extra });

const ui = (jsx) => ({
  Icon: () => null, Header: () => null, EmptyState: () => null, NotaInfo: () => null, Screen: ({ children }) => children, Carga: ({ carga, children }) => children(carga.datos),
  Presionable: ({ children, ...p }) => jsx('Pressable', { ...p, children }),
  Button: ({ label, ...p }) => jsx('Pressable', { ...p, accessibilityLabel: label, children: label }),
  Input: (p) => jsx('Campo', p),
});
const botones = (nodos) => nodos.filter((n) => n.type === 'Pressable' && n.props.accessibilityLabel === 'Reportar esta respuesta de Wero');

function burbujas(items, onReportar) {
  const m = crearMundo({
    'react-native': { ...RN, FlatList: (p) => p.data.map((item, index) => ({ ...p.renderItem({ item, index }), key: String(index) })) },
    'src/theme/index.ts': TEMA,
    'src/shared/ui/index.ts': ui((...a) => m.jsx(...a)),
  });
  const { LoDicho } = m.cargar('src/features/conversacion/components/Dicho.tsx');
  return m.aplanar(m.montar(m.jsx(LoDicho, { items, onReportar })));
}

await prueba('cada burbuja de Wero trae «Reportar», las de la persona no, y dice de qué modo es', () => {
  const pedidos = [];
  const nodos = burbujas(itemsDeVoz([platica(1), platica(2, { palabra: 'went' })], null), (r) => pedidos.push(r));
  const suyos = botones(nodos);
  assert.equal(suyos.length, 2, 'dos respuestas de Wero, dos botones');
  assert.ok(nodos.some((n) => n.texto === 'Reportar'), 'se lee qué hace');
  suyos.forEach((b) => b.props.onPress());
  assert.deepEqual(pedidos.sort((a, b) => a.modo.localeCompare(b.modo)), [{ respuesta: WERO, modo: 'libre' }, { respuesta: WERO, modo: 'palabra' }]);
});

function pantallaDeVoz(tipo) {
  const idas = [];
  let recibido;
  const nada = () => null;
  const m = crearMundo({
    'react-native': RN,
    'src/theme/index.ts': TEMA,
    '@react-navigation/native': { useNavigation: () => ({ navigate: (...a) => idas.push(a), goBack() {} }) },
    'src/shared/ui/index.ts': ui((...a) => m.jsx(...a)),
    'src/shared/ui/AvisoSinRed.tsx': { AvisoSinRed: nada },
    'src/shared/hooks/useSinConexion.ts': { useSinConexion: () => false },
    'src/shared/ui/HojaConsentimiento.tsx': { useConsentimiento: () => ({ pedir: async () => true, hoja: null }) },
    'src/features/conversacion/hooks/useConversacionVoz.ts': { useConversacionVoz: () => ({ carga: {}, saldo: { plan: 'prueba', disponiblesSeg: 300, usadosSeg: 0, reinicioEn: null }, saldoOtro: null, estado: { tipo }, aviso: null, lineas: platica(9).lineas, historial: [], inicio: 9, hablar: async () => {}, terminar: async () => {} }) },
    ...Object.fromEntries(['CierreVoz', 'InicioVoz', 'PanelVoz', 'RelojVoz'].map((n) => [`src/features/conversacion/components/${n}.tsx`, { [n]: nada }])),
    'src/features/conversacion/components/Dicho.tsx': { LoDicho: (p) => ((recibido = p), null) },
  });
  m.montar(m.jsx(m.cargar('src/features/conversacion/screens/ConversacionVozScreen.tsx').ConversacionVozScreen, { route: {} }));
  return { idas, recibido };
}

await prueba('la plática abre la hoja al terminar; en vivo no hay botón, porque salir de la pantalla cuelga', () => {
  const lista = pantallaDeVoz('lista');
  lista.recibido.onReportar({ respuesta: WERO, modo: 'libre' });
  assert.deepEqual(lista.idas, [['ReportarWero', { respuesta: WERO, modo: 'libre' }]]);
  for (const tipo of ['hablando', 'conectando']) assert.equal(pantallaDeVoz(tipo).recibido.onReportar, undefined, tipo);
  assert.match(leer('src/features/conversacion/screens/ConversacionesVozScreen.tsx'), /<LoDicho[^\n]*onReportar=\{\(reporte\) => nav\.navigate\('ReportarWero', reporte\)\}/, 'también en «Tus conversaciones»');
  assert.match(leer('src/app/navegacion/RootNavigator.tsx'), /name="ReportarWero"[\s\S]{0,180}OPCIONES_HOJA/);
});

function hoja(s) {
  const m = crearMundo({
    'react-native': RN,
    'src/theme/index.ts': TEMA,
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
    '@react-navigation/native': { useNavigation: () => ({ goBack: () => s.cerrada++ }), useRoute: () => ({ params: { respuesta: WERO, modo: 'palabra' } }) },
    'src/estado/useAuthStore.ts': { useAuthStore: (sel) => sel({ user: { id: 7, google_sub: '123456', email: 'a@b.c' } }) },
    'src/services/fallas.ts': { registrarFalla: async () => {} },
    'src/services/reportesWero.ts': { guardarReporte: async (...a) => { if (s.falla) throw new Error('disco'); s.guardados.push(a); }, enviarReportes: async (...a) => { s.enviados.push(a); } },
    'src/shared/hooks/useSinConexion.ts': { useSinConexion: () => s.sinRed },
    'src/shared/ui/index.ts': ui((...a) => m.jsx(...a)),
  });
  const { ReportarWeroScreen } = m.cargar('src/features/conversacion/screens/ReportarWeroScreen.tsx');
  const ver = () => {
    const nodos = m.aplanar(m.montar(m.jsx(ReportarWeroScreen, {})));
    return { texto: nodos.map((n) => n.texto ?? '').join(' '), campo: nodos.find((n) => n.type === 'Campo'), boton: (e) => nodos.find((n) => n.type === 'Pressable' && n.props.accessibilityLabel === e) };
  };
  return ver;
}
const enviarHoja = async (ver) => {
  ver().boton('Enviar').props.onPress();
  await new Promise((r) => setTimeout(r, 5));
  return ver();
};

await prueba('la hoja: los cuatro motivos, sin motivo no se envía, y al enviar «Gracias, lo vamos a revisar»', async () => {
  assert.deepEqual(MOTIVOS_REPORTE.map((x) => x.label), ['Ofensivo o inapropiado', 'Información falsa o peligrosa', 'Corrección equivocada', 'Otro']);
  for (const sinRed of [false, true]) {
    const s = { guardados: [], enviados: [], cerrada: 0, sinRed };
    const ver = hoja(s);
    for (const { label } of MOTIVOS_REPORTE) assert.ok(ver().boton(label), label);
    assert.equal(ver().boton('Enviar').props.disabled, true);
    await enviarHoja(ver);
    assert.deepEqual(s.guardados, []);
    ver().boton('Corrección equivocada').props.onPress();
    assert.equal(ver().campo.props.maxLength, COMENTARIO_MAX);
    if (sinRed) ver().campo.props.onChangeText('  No era eso ');
    const fin = await enviarHoja(ver);
    assert.match(fin.texto, /Gracias, lo vamos a revisar/);
    assert.equal(/Se manda solo cuando vuelva/.test(fin.texto), sinRed);
    assert.deepEqual(s.guardados, [[7, { respuesta: WERO, motivo: 'correccion', comentario: sinRed ? 'No era eso' : '', modo: 'palabra' }]]);
    assert.deepEqual(s.enviados, [[7, '123456']]);
    fin.boton('Cerrar').props.onPress();
    assert.equal(s.cerrada, 1);
  }
});

await prueba('si el teléfono no lo pudo guardar, no da las gracias: lo dice y deja volver a intentar', async () => {
  const s = { guardados: [], enviados: [], cerrada: 0, sinRed: false, falla: true };
  const ver = hoja(s);
  ver().boton('Otro').props.onPress();
  const mal = await enviarHoja(ver);
  assert.match(mal.texto, /No se pudo guardar tu reporte/);
  assert.doesNotMatch(mal.texto, /Gracias/);
  s.falla = false;
  assert.match((await enviarHoja(ver)).texto, /Gracias/);
});

const disco = new Map();
globalThis.__reportes = disco;
const servicio = await importarTs('src/services/reportesWero.ts', {
  'expo-file-system': `const d = globalThis.__reportes;
    export const Paths = { document: 'doc' };
    export class Directory { constructor(...p) { this.uri = p.map((x) => x.uri ?? x).join('/'); } get exists() { return true; } create() {} }
    export class File { constructor(...p) { this.uri = p.map((x) => x.uri ?? x).join('/'); } get exists() { return d.has(this.uri); } create() { d.set(this.uri, ''); } write(t) { d.set(this.uri, t); } async text() { return d.get(this.uri); } delete() { d.delete(this.uri); } }`,
  '@react-native-async-storage/async-storage': 'export default { getItem: async () => null, removeItem: async () => {}, setItem: async () => { throw new Error("nada de voz va a AsyncStorage"); } };',
});
const ARCHIVO = 'doc/voz/reportes-7.json';
const SUB = '123456';
const conSesion = (expiraMs = Date.now() + 9e8) => disco.set(`doc/voz/sesion-${SUB}.json`, JSON.stringify({ token: 'w1.123456.9.firma', expiraMs }));
const enEspera = () => JSON.parse(disco.get(ARCHIVO) ?? '[]').length;
const reporte = (n) => ({ respuesta: `r${n}`, motivo: 'otro', comentario: '', modo: 'libre' });

await prueba('sin internet espera en el teléfono; al volver se manda en orden y una sola vez', async () => {
  conSesion();
  await Promise.all([1, 2, 3].map((n) => servicio.guardarReporte(7, reporte(n))));
  assert.equal(enEspera(), 3, 'guardar varios a la vez no pierde ninguno');
  await servicio.enviarReportes(7, SUB, async () => { throw new Error('sin red'); });
  assert.equal(enEspera(), 3);
  for (const status of [401, 429, 500, 503]) await servicio.enviarReportes(7, SUB, async () => status);
  assert.equal(enEspera(), 3, 'el tope del día o una falla del servidor no lo tiran');
  const mandados = [];
  const enviar = async (_t, r) => { mandados.push(r.respuesta); await new Promise((x) => setTimeout(x, 2)); return 200; };
  await Promise.all([servicio.enviarReportes(7, SUB, enviar), servicio.enviarReportes(7, SUB, enviar), servicio.guardarReporte(7, reporte(4))]);
  await servicio.enviarReportes(7, SUB, enviar);
  assert.deepEqual(mandados, ['r1', 'r2', 'r3', 'r4']);
  assert.equal(enEspera(), 0);
  await servicio.guardarReporte(7, reporte(5));
  await servicio.enviarReportes(7, SUB, async () => 400);
  assert.equal(enEspera(), 0, 'uno que el Worker nunca va a aceptar no se queda para siempre');
});

await prueba('del teléfono solo salen la respuesta, el motivo, el comentario y el modo', async () => {
  const antes = globalThis.fetch;
  const pedidos = [];
  globalThis.fetch = async (url, o) => (pedidos.push([url, o]), { status: 200 });
  try {
    await servicio.guardarReporte(7, reporte(1));
    await servicio.enviarReportes(7, SUB);
    assert.equal(pedidos.length, 1);
    const [url, o] = pedidos[0];
    assert.match(url, /^https:\/\/.+\/voz\/reporte$/);
    assert.deepEqual([o.method, JSON.parse(o.body)], ['POST', reporte(1)]);
    // Without a session that works, nothing is sent and Google is not asked for an account.
    conSesion(1);
    await servicio.guardarReporte(7, reporte(2));
    await servicio.enviarReportes(7, SUB);
    assert.deepEqual([pedidos.length, enEspera()], [1, 1]);
  } finally {
    globalThis.fetch = antes;
  }
});

await prueba('borrar los datos o la cuenta se lleva los que esperaban, aunque uno vaya saliendo', async () => {
  conSesion();
  let borrado;
  await servicio.enviarReportes(7, SUB, async () => { borrado = servicio.borrarReportes(7); await borrado; return 200; });
  assert.equal(disco.has(ARCHIVO), false);
  assert.match(leer('src/services/cuenta/borrado.ts'), /async function vaciarUsuario[\s\S]*?await borrarReportes\(usuarioId\);[\s\S]*?\n\}/);
});

await prueba('lo pendiente se manda al abrir la app, al regresar a ella y al volver la red', () => {
  const s = { red: true, enviados: 0 };
  let alRed, alEstado;
  const m = crearMundo({
    'react-native': { AppState: { addEventListener: (_, fn) => ((alEstado = fn), { remove() {} }) } },
    'src/services/conexion.ts': { sinConexion: () => !s.red, suscribirRed: (fn) => ((alRed = fn), () => {}) },
    'src/services/reportesWero.ts': { enviarReportes: async () => { s.enviados++; } },
    'src/services/trasArranque.ts': { trasArranque: (fn) => fn() },
  });
  const { useReportesPendientes } = m.cargar('src/app/arranque/useReportesPendientes.ts');
  const Prueba = ({ user }) => (useReportesPendientes(user), null);
  m.montar(m.jsx(Prueba, { user: { id: 7, google_sub: SUB } }));
  assert.equal(s.enviados, 1);
  s.red = false;
  alRed();
  alEstado('active');
  assert.equal(s.enviados, 1, 'sin red no lo intenta');
  s.red = true;
  alRed();
  alEstado('background');
  alEstado('active');
  assert.equal(s.enviados, 3);
  assert.match(leer('src/app/App.tsx'), /useReportesPendientes\(user\)/);
});

await prueba('los motivos y el largo del comentario son los del Worker', async () => {
  const fs = await import('node:fs');
  const ruta = new URL('../../wero-voz-worker/src/reportes.ts', import.meta.url);
  assert.deepEqual([MOTIVOS_REPORTE.map((m) => m.id), COMENTARIO_MAX], [['ofensivo', 'falso', 'correccion', 'otro'], 300]);
  if (!fs.existsSync(ruta)) return;
  const worker = fs.readFileSync(ruta, 'utf8');
  assert.ok(worker.includes(`MOTIVOS = [${MOTIVOS_REPORTE.map((m) => `'${m.id}'`).join(', ')}]`));
  assert.ok(worker.includes(`COMENTARIO_MAX = ${COMENTARIO_MAX};`));
});

await prueba('el aviso dice qué se guarda al reportar y por cuánto tiempo, igual en la app y en la página', () => {
  const frase = 'nuestro servidor guarda solo el texto de esa respuesta de Wero (que puede repetir algo que dijiste), el motivo, tu comentario si lo escribes, si fue en Plática libre o en Practica una palabra, y el día. Se guarda 90 días y luego se borra solo; el proveedor de nuestro servidor (Cloudflare) puede conservar copias de recuperación unos 30 días más. No se guarda con tu cuenta ni con ningún identificador';
  for (const f of ['docs/PRIVACIDAD.md', 'docs/web/privacidad.html', 'src/features/cuenta/legal/textos.ts']) assert.ok(leer(f).includes(frase), f);
});

console.log(`check:reportar ${total} pruebas ok`);
