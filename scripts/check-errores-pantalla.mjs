/**
 * Ningún error técnico llega a la pantalla: ni códigos, ni mensajes internos, ni rutas, ni nombres de servicios.
 *
 *   npm run check:errores-pantalla
 *
 *  - lo que dicen los avisos (entrar, conversación, cobros) es general y sirve de algo;
 *  - el inicio de sesión real, con un error de Google inventado: en pantalla el mensaje general, el detalle en el registro;
 *  - el registro guarda el detalle sin correos ni tokens;
 *  - ningún texto fijo de una pantalla nombra archivos, servicios ni códigos;
 *  - en src/ nadie lee el mensaje, el código o la pila de un error fuera de los lugares revisados aquí.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { ROOT, cacheDe, importarTs, leer } from './lib/importarTs.mjs';

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

/** Lo que delata un mensaje técnico. */
const TECNICO = /\b[A-Z]+_[A-Z_]+\b|c[óo]digo|exception|undefined|null\b|\b\d{3,}\b|worker|cloudflare|gemini|\bR2\b|sqlite|\bSQL\b|migraci|json|https?:|assets\/|scripts\/|\[\d+\]/i;

const g = (globalThis.__ep = { fallas: [], falla: null, red: true, pidioGoogle: 0, entradas: [] });
const nada = 'export const x = 1;';
const cache = cacheDe({
  zustand: `export const create = (f) => { let s; const set = (p) => { s = { ...s, ...(typeof p === 'function' ? p(s) : p) }; }; const get = () => s; s = f(set, get); return { getState: get, setState: set }; };`,
  'src/estado/useUnlockStore.ts': 'export const useUnlockStore = { getState: () => ({ cargar() {} }) };',
  'src/estado/useSettingsStore.ts': 'export const useSettingsStore = { getState: () => ({ load: async () => {} }) };',
  'src/services/cuenta/auth.ts': `export class AuthFailure extends Error { constructor(code) { super(code); this.code = code; } }
    export const resolverGoogle = async () => { throw globalThis.__ep.falla; }; export const signOut = async () => {};`,
  'modules/wero-google-auth/index.ts': `const g = globalThis.__ep;
    export const iniciarSesion = async () => { g.pidioGoogle++; throw g.falla; }; export const cerrarSesion = async () => {};`,
  '@modules/wero-google-auth': `const g = globalThis.__ep;
    export const iniciarSesion = async () => { g.pidioGoogle++; throw g.falla; }; export const cerrarSesion = async () => {};`,
  'src/services/canjeSesionVoz.ts': 'export const canjearSesionDeVoz = async () => {}; export const olvidarCuentaDeVoz = async () => {};',
  'src/services/sesionVoz.ts': 'export const olvidarSesionVoz = async () => {};',
  'src/services/tokenGoogle.ts': 'export const olvidarTokenDeEntrada = () => {}; export const recordarTokenDeEntrada = () => {};',
  'src/services/trasArranque.ts': 'export const trasArranque = () => {};',
  'src/services/audio.ts': 'export const detenerTodo = () => {}; export const releaseAudio = () => {};',
  'src/services/notificaciones.ts': 'export const cancelAll = async () => {};',
  'src/services/cuenta/borrado.ts': 'export const borrarCuenta = async () => { throw globalThis.__ep.falla; }; export const borrarMisDatos = borrarCuenta;',
  'src/services/conexion.ts': 'export const escucharRed = async () => {}; export const sinConexion = () => !globalThis.__ep.red;',
  'src/data/local/registroFallas.ts': 'export const anotarFalla = async (f) => { globalThis.__ep.fallas.push(f); }; export const leerFallas = async () => globalThis.__ep.fallas;',
  'expo-clipboard': nada,
  'expo-constants': 'export default {};',
  'react-native': "export const Platform = { OS: 'android', Version: 35 };",
});
globalThis.__DEV__ = false;

const { AUTH_MESSAGES } = await importarTs('src/types/auth.ts', cache);
const voz = await importarTs('src/domain/conversacionVoz.ts', cache);
const cobros = await importarTs('src/domain/cobros.ts', cache);
const { useAuthStore } = await importarTs('src/estado/useAuthStore.ts', cache);
const estado = () => useAuthStore.getState();

await prueba('los avisos de entrar, de la conversación y de los cobros no traen nada técnico', () => {
  const textos = [
    ...Object.values(AUTH_MESSAGES),
    ...['sesion', 'otra_cuenta', 'microfono', 'ocupada', 'red'].map(voz.avisoDeError),
    ...['cerrada', 'error', 'sesion_max'].map(voz.avisoDeFin),
    ...['pendiente', 'sin_compras', 'otra_cuenta', 'ya_tiene_plan', 'vencida', 'sesion', 'red', 'no_disponible'].map(cobros.avisoDeCobro),
  ];
  for (const t of textos) {
    assert.ok(t && t.length > 15, String(t));
    assert.doesNotMatch(t, TECNICO);
  }
});

const CAPTURA = Object.assign(new Error('Call to function rejected.\n→ Caused by: android.credentials.GetCredentialException.TYPE_USER_CANCELED: [16] Account reauth failed. ana.perez@correo.mx eyJhbGciOi.eyJzdWIiOiI.x1-Y'), { code: 'ERR_CANCELADO' });

await prueba('Google cancela o falla: el mensaje general en pantalla y el detalle solo en el registro', async () => {
  for (const code of ['ERR_CANCELADO', 'ERR_RECHAZADO', 'ERR_CONFIGURACION', 'ERR_NO_DISPONIBLE', 'ERR_NUEVO', undefined]) {
    g.fallas = [];
    g.falla = Object.assign(new Error(CAPTURA.message), { code });
    assert.equal(await estado().entrarConGoogle(), false);
    assert.equal(estado().error, 'No pudimos iniciar sesión. Inténtalo de nuevo.', String(code));
    assert.equal(estado().busy, false);
    assert.match(g.fallas[0].mensaje, /TYPE_USER_CANCELED: \[16\] Account reauth failed/, 'el detalle se perdió');
  }
});

await prueba('sin internet no se intenta entrar: se dice que no hay conexión', async () => {
  g.red = false;
  g.pidioGoogle = 0;
  assert.equal(await estado().entrarConGoogle(), false);
  assert.equal(g.pidioGoogle, 0, 'abrió la hoja de Google sin red');
  assert.equal(estado().error, 'No hay conexión. Revisa tu internet e inténtalo de nuevo.');
  g.red = true;
  g.falla = Object.assign(new Error('NETWORK_ERROR'), { code: 'ERR_SIN_INTERNET' });
  await estado().entrarConGoogle();
  assert.equal(estado().error, 'No hay conexión. Revisa tu internet e inténtalo de nuevo.');
});

await prueba('borrar la cuenta o los datos y fallar: mensaje general, detalle en el registro', async () => {
  useAuthStore.setState({ user: { id: 1, google_sub: null } });
  g.falla = new Error('SQLITE_CONSTRAINT: FOREIGN KEY constraint failed');
  for (const accion of ['eliminarCuenta', 'borrarMisDatos']) {
    g.fallas = [];
    assert.equal(await estado()[accion](), false);
    assert.equal(estado().error, 'Algo salió mal. Inténtalo en un momento.');
    assert.match(g.fallas[0].mensaje, /SQLITE_CONSTRAINT/);
  }
});

await prueba('el registro de fallas no guarda correos ni tokens', async () => {
  const { registrarFalla } = await importarTs('src/services/fallas.ts', cache);
  g.fallas = [];
  await registrarFalla(CAPTURA, 'prueba');
  const { mensaje, pila } = g.fallas[0];
  assert.match(mensaje, /reauth failed\. \[correo\] \[token\]/);
  assert.doesNotMatch(`${mensaje}${pila}`, /ana\.perez|eyJ/);
});

/** Dónde se lee por dentro un error, y por qué no llega a la pantalla. Un lugar nuevo se revisa y se anota aquí. */
const REVISADOS = {
  'src/data/cliente.ts': 'reconoce «no such table» y apunta la migración que falló, que va al registro',
  'src/estado/useAuthStore.ts': 'traduce el código a un mensaje de AUTH_MESSAGES',
  'src/services/audio/efectos.ts': 'diagnóstico de audio (registro)',
  'src/services/audio/rearranque.ts': 'diagnóstico de audio (registro)',
  'src/services/audio/reproductor.ts': 'diagnóstico de audio (registro)',
  'src/services/cobros.ts': 'traduce el código de Google Play a un ErrorCobro',
  'src/services/conversacionVoz.ts': 'el detalle del cierre, que useConversacionVoz anota en el registro',
  'src/services/fallas.ts': 'es el registro',
  'src/shared/ui/ErrorBoundary.tsx': 'arma el error que va al registro; en pantalla, un texto fijo',
  'src/shared/ui/fx/FxSeguro.tsx': 'solo en desarrollo (console.warn)',
  'src/app/arranque/BootScreen.tsx': 'pasa la migración que falló al registro',
};

await prueba('nadie más en src/ lee el mensaje, el código o la pila de un error', () => {
  const LEE = /\bas \{ (?:code|message)\??:|\b(?:e|err|error|ev|ex|fallo\w*|falla\w*|primerFallo|f)\??\.(?:message|mensaje|code|stack|reason)\b|\bString\((?:e|err|error|ex)\)|\$\{(?:e|err|error|ex)\}/;
  const sueltos = fs
    .readdirSync(path.join(ROOT, 'src'), { recursive: true })
    .map((f) => `src/${f.split(path.sep).join('/')}`)
    .filter((f) => /\.tsx?$/.test(f) && !(f in REVISADOS))
    .flatMap((f) => leer(f).split('\n').map((linea, i) => [linea, `${f}:${i + 1}`]))
    .filter(([linea]) => LEE.test(linea) && !/^\s*(\*|\/\/|\/\*)/.test(linea))
    .map(([linea, donde]) => `${donde} ${linea.trim()}`);
  assert.deepEqual(sueltos, []);
  for (const f of Object.keys(REVISADOS)) assert.match(leer(f), LEE, `${f} ya no lee errores: quítalo de la lista`);
});

/** Pantallas de desarrollo o escondidas (siete toques en la versión): enseñan datos técnicos a propósito. */
const INTERNAS = ['ProbarVozScreen.tsx', 'SfxSamplerScreen.tsx', 'DiagnosticoAudioScreen.tsx'];

await prueba('ningún texto fijo de una pantalla nombra archivos, servicios ni códigos', () => {
  const malos = [];
  const ver = (sf, f, n) => {
    const texto = ts.isJsxText(n) ? n.text : ts.isJsxAttribute(n) && n.initializer && /^(label|title|titulo|body|detalle|hint|nota|texto|subtitle|accessibilityLabel|accessibilityHint)$/.test(n.name.text) ? n.initializer.getText(sf) : null;
    if (texto && TECNICO.test(texto.replace(/\b\d+ niveles/, '').replace(/\$\{[^}]*\}/g, '').replace(/^\{(?!['"`]).*\}$/s, ''))) malos.push(`${f}: ${texto.trim()}`);
    ts.forEachChild(n, (h) => ver(sf, f, h));
  };
  for (const f of fs.readdirSync(path.join(ROOT, 'src'), { recursive: true }).filter((x) => /\.tsx$/.test(x) && !INTERNAS.includes(path.basename(x)))) {
    const sf = ts.createSourceFile(f, leer(`src/${f}`), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    ver(sf, f, sf);
  }
  assert.deepEqual(malos, []);
  assert.doesNotMatch(leer('src/features/conversacion/screens/ConversacionVozScreen.tsx'), /Detalle:/);
});

console.log(`\ncheck:errores-pantalla ${total} pruebas ok`);
