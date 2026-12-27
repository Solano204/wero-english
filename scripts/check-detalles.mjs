/**
 * Los detalles que se arreglaron el 25 dic 2026 tras ver la app en el teléfono:
 *
 *   npm run check:detalles
 *
 *  - la racha sube al contestar algo, no al abrir Estudiar y salir;
 *  - una pantalla vacía dibuja su texto, y Mi mazo y Se me atoran dicen qué son y cómo se llenan;
 *  - un grupo de Practicar que aparece abierto enseña lo de adentro sin tocarlo;
 *  - las columnas de Progreso se vuelven a dibujar cuando suben;
 *  - Ajustes dice la verdad sobre a dónde va la voz.
 */
import assert from 'node:assert/strict';
import { baseConMigraciones, consulta, importarTs, leer } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}
const estiloDe = (n) => Object.assign({}, ...[n.props?.style].flat(Infinity).filter(Boolean));

await prueba('la racha: abrir Estudiar y salir no la toca; contestar una sí la sube', async () => {
  const db = await baseConMigraciones();
  globalThis.__DEV__ = false;
  globalThis.__db = {
    getAllAsync: async (q, p) => consulta(db, q, p),
    getFirstAsync: async (q, p) => consulta(db, q, p)[0] ?? null,
    runAsync: async (q, p) => (db.run(q, p), { lastInsertRowId: 1, changes: 1 }),
    withTransactionAsync: async (fn) => fn(),
  };
  const nada = (nombres) => nombres.map((n) => `export const ${n} = async () => null;`).join('\n');
  const { newCardState } = await importarTs('src/domain/sm2.ts');
  const entradas = JSON.parse(leer('assets/data/catalogo.json'));
  const nuevas = (entradas.entries ?? entradas).filter((e) => e.tipo !== 'regla_fonetica').slice(0, 3);
  globalThis.__nuevas = nuevas.map((entry) => ({ entry, state: newCardState(entry.id, Date.now()) }));
  const { useSessionStore } = await importarTs('src/features/estudio/hooks/useSessionStore.ts', {
    zustand: 'export const create = (f) => { let s; const get = () => s; const set = (p) => { s = { ...s, ...(typeof p === "function" ? p(s) : p) }; }; s = f(set, get); return { getState: get }; };',
    'src/data/cliente.ts': 'export const getDb = async () => globalThis.__db;',
    'src/data/repos/lote.ts': 'export const correr = async () => {};',
    'src/data/local/nuevasSinContestar.ts': 'export const guardarSinContestar = async () => {}; export const leerSinContestar = async () => new Set();',
    'src/data/repos/rutina.ts': nada(['marcarRutinaHecha', 'nuevaRutina']),
    'src/data/repos/tarjetas.ts': `${nada(['getProximoRepaso', 'upsertCardState'])}
      export const countDue = async () => 0; export const countNew = async () => 0;
      export const getVencidasApagadas = async () => []; export const getDueCards = async () => []; export const getListCards = async () => [];
      export const getNewCards = async () => globalThis.__nuevas;`,
    'src/data/repos/distractores.ts': 'export const precargarOpcionesSesion = async () => ({ distractorMap: new Map(), wordMap: new Map() });',
    'src/data/semilla/semillaAleatoria.ts': 'export const nuevaSemilla = () => 1;',
    'src/services/audio.ts': 'export const stop = () => {}; export const reiniciaRacha = () => {}; export const playRoundResultBilingue = async () => {};',
    'src/services/haptics.ts': 'export const success = () => {}; export const failure = () => {};',
    'src/services/fallas.ts': 'export const registrarFalla = async (e) => { throw e; };',
  });
  const AYER = Date.now() - 86_400_000;
  const { dayKey } = await importarTs('src/domain/fechas.ts');
  db.run('INSERT OR REPLACE INTO progreso (usuario_id, racha, racha_max, ultimo_dia) VALUES (1, 2, 2, ?);', [dayKey(AYER)]);
  const racha = () => consulta(db, 'SELECT racha, ultimo_dia FROM progreso WHERE usuario_id = 1;')[0];
  const antes = racha();
  const s = () => useSessionStore.getState();
  const abrir = async () => {
    s().reset();
    await s().start(1, { modoLimpio: false, niveles: [1, 2, 3] }, 3, 3);
    assert.equal(s().phase, 'active', 'la sesión de prueba no arrancó');
  };

  await abrir();
  await s().finish(1);
  assert.deepEqual(racha(), antes, 'abrir y salir subió la racha');
  assert.equal(s().summary.streak, 2, 'el resumen debe decir la racha que había');
  await abrir();
  s().skip();
  await s().finish(1);
  assert.deepEqual(racha(), antes, 'saltar una frase no es contestar');
  await abrir();
  await s().answer(1, false, 1000, false);
  await s().finish(1);
  assert.equal(racha().racha, 3, 'contestar, aunque sea mal, sí cuenta el día');
  s().reset();

  // The app is closed in the middle of a session (26 dec 2026): what was answered had been saved already.
  db.run('UPDATE sesion SET respuestas = 0, aciertos = 0, nuevas = 0;');
  db.run('UPDATE progreso SET racha = 2, ultimo_dia = ? WHERE usuario_id = 1;', [dayKey(AYER)]);
  const guardado = () => ({
    ...consulta(db, 'SELECT SUM(respuestas) AS hoy, SUM(aciertos) AS bien, SUM(nuevas) AS nuevas FROM sesion;')[0],
    ...consulta(db, 'SELECT total_sesiones, total_respuestas, total_aciertos FROM progreso WHERE usuario_id = 1;')[0],
  });
  const inicio = guardado();
  await abrir();
  await s().answer(1, true, 1000, false);
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  const contestada = { hoy: 1, bien: 1, nuevas: 1, total_sesiones: inicio.total_sesiones, total_respuestas: inicio.total_respuestas + 1, total_aciertos: inicio.total_aciertos + 1 };
  assert.deepEqual(guardado(), contestada, 'la tarjeta contestada no cuenta para la meta hasta terminar la sesión');
  assert.equal(racha().racha, 3, 'la racha tampoco');
  await s().finish(1);
  assert.deepEqual(guardado(), { ...contestada, total_sesiones: inicio.total_sesiones + 1 }, 'al terminar se contó dos veces la misma respuesta');
  s().reset();
});

await prueba('una pantalla vacía tiene alto para su texto; Mi mazo y Se me atoran dicen qué son y cómo se llenan', () => {
  const mundo = crearMundo({
    'src/theme/index.ts': cualquiera(),
    'src/shared/ui/Icon.tsx': { Icon: () => null },
    'src/shared/ui/Skeleton.tsx': { SkeletonLista: () => null },
    'src/shared/ui/EmptyState.tsx': { EmptyState: () => null },
  });
  const { Carga } = mundo.cargar('src/shared/ui/Carga.tsx');
  const [caja] = mundo.montar(mundo.jsx(Carga, { carga: { estado: 'vacio', datos: [], reintentar() {} }, vacio: 'vacío', children: () => null }));
  const e = estiloDe(caja);
  assert.ok(e.flex > 0 || e.flexGrow > 0 || e.minHeight > 0, 'sin alto, EmptyState mide 0 y no se ve su texto');
  for (const [archivo, como] of [['src/features/mazo/screens/DeckScreen.tsx', /Guardar/], ['src/features/atoradas/screens/StuckScreen.tsx', /falles la misma frase tres veces/]]) {
    const cuerpo = leer(archivo).match(/body="([^"]+)"/)?.[1] ?? '';
    assert.match(cuerpo, /^Aquí se juntan/, `${archivo} no dice qué es`);
    assert.match(cuerpo, como, `${archivo} no dice cómo se llena`);
  }
});

await prueba('un grupo que aparece abierto enseña sus renglones sin tocarlo; cerrado, no', () => {
  const valor = (v) => ({ get: () => v, set(n) { v = n; }, get value() { return v; } });
  const stubs = {
    'src/theme/index.ts': cualquiera(),
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => false },
    'src/shared/ui/index.ts': { Badge: () => null, Icon: () => null, Presionable: ({ children, ...p }) => mundo.jsx('Pressable', { ...p, children }) },
    'react-native-reanimated': { __esModule: true, default: { View: 'View' }, useSharedValue: valor, useAnimatedStyle: (fn) => fn(), withTiming: (v) => v },
  };
  const mundo = crearMundo(stubs);
  const { GrupoPlegable } = mundo.cargar('src/features/practicar/components/GrupoPlegable.tsx');
  /** Views around the row, from the outside in. */
  const camino = (nodos) => {
    for (const n of nodos) {
      if (n.type === 'Renglon') return [];
      const dentro = n.hijos && camino(n.hijos);
      if (dentro) return [n, ...dentro];
    }
    return null;
  };
  const dibujar = (abierto) =>
    camino(mundo.montar(mundo.jsx(GrupoPlegable, { titulo: 'Oír', icono: 'x', total: 4, abierto, onAlternar() {}, children: () => mundo.jsx('Renglon', {}) }, abierto)));
  const tapado = (vistas) => vistas.some((v) => estiloDe(v).height === 0 || estiloDe(v).position === 'absolute');
  const abierto = dibujar(true);
  assert.ok(abierto, 'el grupo abierto no dibuja sus renglones');
  assert.equal(tapado(abierto), false, 'se ve abierto y está vacío');
  const cerrado = dibujar(false);
  assert.ok(cerrado === null || tapado(cerrado), 'cerrado debe esconder sus renglones');
});

await prueba('Progreso: lo que mueve las columnas es justo lo que Reanimated vigila para volver a dibujarlas', () => {
  const movidos = new Set();
  const valor = () => { const v = { get: () => 0, set: () => movidos.add(v) }; return v; };
  const quieto = () => new Proxy(() => {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : quieto()), apply: () => quieto() });
  const mundo = crearMundo({
    'src/theme/index.ts': cualquiera(),
    'src/services/haptics.ts': cualquiera(),
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => true },
    'react-native-gesture-handler': { Gesture: quieto(), GestureDetector: ({ children }) => children },
    '@shopify/react-native-skia': { Canvas: 'Canvas', DashPathEffect: 'Dash', Line: 'Line', Path: 'Path', Rect: 'Rect', Skia: quieto(), vec: () => ({}) },
    'react-native-reanimated': {
      __esModule: true, default: { View: 'View' }, useSharedValue: valor, useAnimatedStyle: () => ({}), withTiming: (v) => v, withDelay: (_, v) => v, runOnJS: (f) => f,
      // As Reanimated does: the inputs are the values in the closure of the updater, and nothing deeper.
      useDerivedValue: (fn) => ({ vigila: Object.values(fn.__closure ?? {}) }),
    },
  });
  const { Grafica } = mundo.cargar('src/features/progreso/components/GraficaEspectrograma.tsx');
  const dias = Array.from({ length: 21 }, (_, i) => ({ dia: `2026-12-${String(i + 5).padStart(2, '0')}`, respuestas: i === 20 ? 3 : 0, aciertos: i === 20 ? 2 : 0 }));
  const arbol = mundo.aplanar(mundo.montar(mundo.jsx(Grafica, { dias, ancho: 300, activo: true })));
  const columnas = arbol.filter((n) => n.type === 'Path' && Array.isArray(n.props.path?.vigila));
  assert.equal(columnas.length, 2, 'deben dibujarse las respuestas y los aciertos');
  assert.ok(movidos.size > 0, 'al entrar a la vista nada hace subir las columnas');
  for (const c of columnas) assert.ok(c.props.path.vigila.some((v) => movidos.has(v)), 'las columnas se quedan en alto 0: nadie avisa que subieron');
});

await prueba('Ajustes dice a dónde va la voz: «Hablar con Wero» la manda a una IA y nada promete que no sale del teléfono', () => {
  const texto = leer('src/features/ajustes/screens/SettingsScreen.tsx');
  assert.doesNotMatch(texto, /no sale de tu teléfono|no se graba nada/i);
  assert.match(texto, /«Hablar con Wero»[^']*manda tu voz por internet a un servicio de inteligencia artificial/);
  // The phone's own service may use its servers (services/voz.ts), so the text cannot promise it all stays in the phone.
  assert.match(texto, /«Di la palabra»[^']*servicio de voz de tu teléfono, que a veces usa internet/);
});

console.log(`\ncheck:detalles ${total} pruebas ok`);
