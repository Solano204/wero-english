/**
 * Nadie queda dentro de la app sin cuenta de Google (declarado a Play en Seguridad de los datos).
 *
 *   npm run check:sesion-google
 *
 * check:login lee el código; este CORRE el store y los servicios reales de la cuenta contra una base con las migraciones
 * reales. Dos trampas vigilan cada paso, sin importar cómo se llame la función que lo haga:
 *  - el store nunca pasa por un usuario puesto o status 'signed' sin google_sub;
 *  - la sesión guardada nunca apunta a un usuario sin google_sub.
 * Además se llama a TODA acción del store y a TODA función de auth.ts con Google caído: ninguna puede dejar entrar.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, baseConMigraciones, consulta, importarTs } from './lib/importarTs.mjs';

const LLAVE = 'wero.session.userId';
const PERFIL = { sub: '777', email: 'a@b.c', nombre: 'Ana', foto: null, idToken: 't' };
const g = (globalThis.__sesion = { db: null, disco: new Map(), trampas: [], google: null, automatico: null });

g.revisarStore = (s) => {
  if ((s.status === 'signed' || s.user) && !s.user?.google_sub) g.trampas.push(`store: ${s.status}, usuario ${s.user?.username}`);
};
g.escribir = (k, v) => {
  g.disco.set(k, v);
  if (!/session/i.test(k)) return;
  const [u] = consulta(g.db, 'SELECT username, google_sub FROM usuario WHERE id = ?', [Number(v)]);
  if (!u?.google_sub) g.trampas.push(`sesión guardada: ${k} = ${v} (${u?.username})`);
};
g.todas = (sql, p = []) => consulta(g.db, sql, p);

const vacio = (...nombres) => nombres.map((n) => `export const ${n} = async () => {};`).join('\n');
const REEMPLAZOS = {
  // The voice session lives in files (expo-file-system), which this check does not exercise: check:voz-en-vivo does.
  'src/services/guardadoVoz.ts': 'export const guardarVoz = () => {}; export const leerVoz = async () => null; export const borrarVoz = async () => {};',
  zustand: `export const create = (fn) => {
    let s; const g = globalThis.__sesion;
    const get = () => s;
    const set = (p) => { s = { ...s, ...(typeof p === 'function' ? p(s) : p) }; g.revisarStore(s); };
    s = fn(set, get); return Object.assign(() => s, { getState: get, setState: set });
  };`,
  '@react-native-async-storage/async-storage': `const g = globalThis.__sesion; export default {
    getItem: async (k) => g.disco.get(k) ?? null, setItem: async (k, v) => g.escribir(k, v), removeItem: async (k) => { g.disco.delete(k); },
    multiGet: async (ks) => ks.map((k) => [k, g.disco.get(k) ?? null]), multiSet: async (ps) => ps.forEach(([k, v]) => g.escribir(k, v)),
    multiRemove: async (ks) => ks.forEach((k) => g.disco.delete(k)), getAllKeys: async () => [...g.disco.keys()] };`,
  'expo-crypto': `export const CryptoDigestAlgorithm = { SHA256: 'x' }; export const digestStringAsync = async (_, t) => t;
    export const getRandomBytes = (n) => new Uint8Array(n).fill(7); export const getRandomValues = (a) => a.fill(7);`,
  '@modules/wero-google-auth': `const g = globalThis.__sesion; export const disponible = true;
    export const iniciarSesion = async () => { if (!g.google) throw Object.assign(new Error('x'), { code: 'ERR_SIN_INTERNET' }); return g.google; };
    export const iniciarSesionAutomatica = async () => g.automatico; export const cerrarSesion = async () => {};`,
  'src/data/cliente.ts': `const g = globalThis.__sesion; const db = {
    getAllAsync: async (q, p) => g.todas(q, p), getFirstAsync: async (q, p) => g.todas(q, p)[0] ?? null,
    runAsync: async (q, p = []) => { g.db.run(q, p); return { lastInsertRowId: g.todas('SELECT last_insert_rowid() AS id')[0].id, changes: g.db.getRowsModified() }; },
    execAsync: async (q) => { g.db.exec(q); }, withTransactionAsync: async (f) => f(), withExclusiveTransactionAsync: async (f) => f(db) };
    export const getDb = async () => db;`,
  'src/estado/useUnlockStore.ts': 'export const useUnlockStore = { getState: () => ({ cargar() {} }) };',
  'src/estado/useSettingsStore.ts': 'export const useSettingsStore = { getState: () => ({ load: async () => {} }) };',
  'src/services/trasArranque.ts': 'export const trasArranque = () => {};',
  'src/services/audio.ts': 'export const releaseAudio = () => {}; export const detenerTodo = () => {};',
  'src/services/audio/grabaciones.ts': 'export const borrarGrabaciones = () => {};',
  'src/services/notificaciones.ts': vacio('cancelAll'),
  'src/services/descargas.ts': vacio('deletePackMedia'),
  'src/services/fallas.ts': vacio('registrarFalla'),
};
globalThis.__DEV__ = false;
const { useAuthStore } = await importarTs('src/estado/useAuthStore.ts', REEMPLAZOS);
const auth = await importarTs('src/services/cuenta/auth.ts', REEMPLAZOS);
const INICIAL = { ...useAuthStore.getState() };
const estado = () => useAuthStore.getState();

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}
/** Base nueva con estos usuarios ([username, google_sub]; el primero es el 1), sin sesión y con Google caído. */
async function preparar(usuarios = []) {
  g.db = await baseConMigraciones();
  g.db.run('DELETE FROM usuario;');
  usuarios.forEach(([nombre, sub], i) =>
    g.db.run("INSERT INTO usuario (id, username, pass_hash, pass_salt, google_sub, created_at) VALUES (?, ?, '', '', ?, 0);", [i + 1, nombre, sub]),
  );
  g.disco.clear();
  Object.assign(g, { google: null, automatico: null });
  useAuthStore.setState({ ...INICIAL });
  g.trampas = [];
}
const sinTrampas = (donde) => assert.deepEqual(g.trampas, [], `${donde}: hay un camino sin google_sub`);
const usuarios = () => g.todas('SELECT username, google_sub FROM usuario ORDER BY id');
const LOCALES = [['invitado_abc', null], ['javier', null], ['google:5', null]];

await prueba('restore() cierra la sesión de cualquier usuario sin google_sub, se llame como se llame', async () => {
  for (const [i, [nombre]] of LOCALES.entries()) {
    await preparar(LOCALES);
    g.disco.set(LLAVE, String(i + 1));
    await estado().restore();
    sinTrampas(nombre);
    assert.equal(estado().status, 'anon', nombre);
    assert.equal(estado().user, null, nombre);
    assert.equal(g.disco.has(LLAVE), false, `${nombre}: la sesión guardada sigue ahí`);
    assert.equal(usuarios().length, LOCALES.length, 'cerrar la sesión no borra ni crea usuarios');
  }
});

await prueba('restore() sí deja entrar a quien tiene Google, aunque se llame invitado_', async () => {
  for (const nombre of ['google:777', 'invitado_vinculado']) {
    await preparar([[nombre, '777']]);
    g.disco.set(LLAVE, '1');
    await estado().restore();
    assert.equal(estado().status, 'signed', nombre);
    sinTrampas(nombre);
  }
});

await prueba('entrar con Google y vincular terminan siempre con google_sub', async () => {
  await preparar();
  g.google = PERFIL;
  assert.equal(await estado().entrarConGoogle(), true);
  sinTrampas('cuenta nueva');
  for (const vincular of [true, false]) {
    await preparar([['javier', null]]);
    g.google = PERFIL;
    assert.equal(await estado().entrarConGoogle(), false);
    assert.equal(estado().user, null, 'mientras se ofrece vincular todavía no se entra');
    assert.equal(await estado().resolverVinculo(vincular), true);
    assert.equal(estado().user.google_sub, '777');
    sinTrampas(`resolverVinculo(${vincular})`);
  }
});

await prueba('borrar los datos deja al mismo usuario; borrar la cuenta o salir, a nadie', async () => {
  for (const [accion, status] of [['borrarMisDatos', 'signed'], ['eliminarCuenta', 'anon'], ['signOut', 'anon']]) {
    await preparar([['google:777', '777']]);
    g.disco.set(LLAVE, '1');
    await estado().restore();
    await estado()[accion]();
    sinTrampas(accion);
    assert.equal(estado().status, status, accion);
    assert.equal(estado().error, null, `${accion} falló`);
    assert.equal(g.disco.has(LLAVE), status === 'signed', accion);
    assert.deepEqual(usuarios(), accion === 'eliminarCuenta' ? [] : [{ username: 'google:777', google_sub: '777' }], accion);
  }
});

/** Quién tiene qué: [username, google_sub, racha] de cada usuario. */
const avances = () =>
  g.todas('SELECT username, google_sub, racha FROM usuario u LEFT JOIN progreso p ON p.usuario_id = u.id ORDER BY u.id').map((u) => [u.username, u.google_sub, u.racha]);
/** Usuarios con su racha y un ajuste, y entra una cuenta de Google que este teléfono no conoce. */
async function entraOtraCuenta(con) {
  await preparar(con.map(([nombre, sub]) => [nombre, sub]));
  g.db.run("INSERT INTO ajuste (usuario_id, clave, valor) SELECT id, 'meta', username FROM usuario;");
  con.forEach(([, , racha], i) => g.db.run('INSERT INTO progreso (usuario_id, racha) VALUES (?, ?);', [i + 1, racha]));
  g.google = PERFIL;
  assert.equal(await estado().entrarConGoogle(), true);
  return Object.fromEntries(g.todas('SELECT username, valor FROM ajuste a JOIN usuario u ON u.id = a.usuario_id').map((f) => [f.username, f.valor]));
}

// Hasta la v9 «Vincular tu avance» también se ofrecía a los invitados y no les cambiaba el nombre: hay cuentas de Google
// que se llaman invitado_*. El rescate las tomaba por invitados sueltos y le daba su avance a la siguiente cuenta.
await prueba('una cuenta nueva no se queda con el avance de un invitado_ que ya es de otra cuenta de Google', async () => {
  const ajustes = await entraOtraCuenta([['invitado_ana', '111', 40]]);
  assert.deepEqual(avances(), [['invitado_ana', '111', 40], ['google:777', '777', 0]]);
  assert.deepEqual(ajustes, { invitado_ana: 'invitado_ana' });
  g.google = { ...PERFIL, sub: '111' };
  await estado().signOut();
  assert.equal(await estado().entrarConGoogle(), true);
  assert.equal(estado().user.username, 'invitado_ana', 'su dueña ya no encuentra su cuenta');
});

await prueba('el invitado sin Google sí se rescata, también si hay otro ya vinculado; con dos sueltos no se adivina', async () => {
  assert.deepEqual(await entraOtraCuenta([['invitado_solo', null, 7]]), { 'google:777': 'invitado_solo' });
  assert.deepEqual(avances(), [['google:777', '777', 7]]);
  await entraOtraCuenta([['invitado_ana', '111', 40], ['invitado_solo', null, 7]]);
  assert.deepEqual(avances(), [['invitado_ana', '111', 40], ['google:777', '777', 7]]);
  await entraOtraCuenta([['invitado_a', null, 3], ['invitado_b', null, 4]]);
  assert.deepEqual(avances(), [['invitado_a', null, 3], ['invitado_b', null, 4], ['google:777', '777', 0]]);
});

await prueba('con Google caído, ninguna acción del store ni función de auth.ts deja entrar ni crea un usuario', async () => {
  const acciones = Object.keys(INICIAL).filter((k) => typeof INICIAL[k] === 'function');
  const servicios = Object.keys(auth).filter((k) => typeof auth[k] === 'function' && k !== 'AuthFailure');
  assert.ok(acciones.length >= 8 && servicios.length >= 6, 'no se encontraron las funciones que hay que probar');
  const ARGUMENTOS = [[], [true], [{ nuevo: true }], [2], ['javier', 'clave']];
  for (const [de, nombres, llamar] of [['store', acciones, (n, a) => estado()[n](...a)], ['auth', servicios, (n, a) => auth[n](...a)]]) {
    for (const nombre of nombres) {
      for (const args of ARGUMENTOS) {
        await preparar(LOCALES);
        try {
          await llamar(nombre, args);
        } catch {
          // Tronar con argumentos que no son los suyos está bien: lo que importa es que no deje entrar.
        }
        sinTrampas(`${de}.${nombre}(${JSON.stringify(args)})`);
        assert.equal(estado().user, null, `${de}.${nombre} dejó entrar`);
        assert.deepEqual(usuarios().map((u) => u.username), LOCALES.map(([n]) => n), `${de}.${nombre} creó o borró usuarios`);
      }
    }
  }
});

// Con el botón viejo, `when: visible` se saltaba la entrada sin avisar.
await prueba('las pruebas de Maestro entran por el botón que la app sí tiene', () => {
  const flujo = fs.readFileSync(path.join(ROOT, 'e2e/comun/entrar.yaml'), 'utf8');
  const boton = flujo.match(/when:\s+visible: "([^"]+)"\s+commands:\s+- tapOn: "\1"/)?.[1];
  assert.ok(boton, 'entrar.yaml ya no toca un botón de entrada');
  assert.ok(fs.readFileSync(path.join(ROOT, 'src/features/cuenta/components/BotonGoogle.tsx'), 'utf8').includes(`accessibilityLabel="${boton}"`), `«${boton}» no es el botón de la entrada`);
});

await prueba('fuera de la cuenta nadie crea usuarios, quita google_sub, cambia el store ni toca la sesión', () => {
  const REGLAS = [
    [/INSERT\s+(?:OR\s+\w+\s+)?INTO\s+["']?usuario["']?[\s(]/i, 'crea usuarios', ['src/data/repos/usuarios.ts'], 1],
    [/SET[^;`]*google_sub\s*=\s*(?:NULL|'')/i, 'quita google_sub', [], 0],
    [/useAuthStore\s*\.\s*setState/, 'cambia el store de la cuenta', [], 0],
    [/['"`]wero\.session/, 'toca la sesión guardada', ['src/services/cuenta/auth.ts'], 1],
  ];
  const archivos = ['src', 'modules']
    .flatMap((d) => fs.readdirSync(path.join(ROOT, d), { recursive: true }).map((f) => path.join(d, f).split(path.sep).join('/')))
    .filter((f) => /\.tsx?$/.test(f) && !f.includes('node_modules') && !f.startsWith('src/assets/'));
  const sinComentarios = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, '');
  for (const [re, que, permitidos, veces] of REGLAS) {
    const hallados = archivos.flatMap((f) => [...sinComentarios(f).matchAll(new RegExp(re, `${re.flags}g`))].map(() => f));
    assert.deepEqual(hallados.filter((f) => !permitidos.includes(f)), [], `${que} fuera de su lugar`);
    assert.equal(hallados.length, veces, `${que}: se esperaba ${veces} vez y hay ${hallados.length}`);
  }
});

console.log(`\ncheck:sesion-google ${total} pruebas ok`);
