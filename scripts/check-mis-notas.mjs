/**
 * Mis notas (tabla `nota`, src/data/repos/misNotas.ts y src/domain/notas.ts), en sql.js con las migraciones reales:
 *
 *   npm run check:mis-notas
 *
 *  - las notas de Gramática se copian una sola vez, con su fecha, y la tabla vieja se queda igual: abrir la app otra
 *    vez no las duplica ni regresa una copia borrada (corre el `getDb` real de cliente.ts, abriendo y cerrando);
 *  - crear, editar, fijar y borrar, sin tocar las de otra persona; una vacía no se guarda;
 *  - filtros, buscador, etiquetas, negrita, lista y fechas;
 *  - el ícono de nota está en las ocho pantallas donde se pidió, cada uno con su origen;
 *  - de dónde sale cada nota, y salir con cambios sin guardar pregunta primero;
 *  - borrar la cuenta se las lleva, y la pantalla de borrar lo dice.
 */
import assert from 'node:assert/strict';
import { baseConMigraciones, cacheDe, consulta, importarTs, leer, requerir } from './lib/importarTs.mjs';

const D = await importarTs('src/domain/notas.ts');
const { MIGRATIONS } = await importarTs('src/data/esquema.ts');
const SQL = await requerir('sql.js')();

/** Una conexión de expo-sqlite sobre una base sql.js. */
const conexion = (db) => ({
  execAsync: async (q) => void db.exec(q),
  getAllAsync: async (q, p = []) => consulta(db, q, p),
  getFirstAsync: async (q, p = []) => consulta(db, q, p)[0] ?? null,
  runAsync: async (q, p = []) => {
    db.run(q, p);
    const changes = db.getRowsModified();
    return { changes, lastInsertRowId: consulta(db, 'SELECT last_insert_rowid() AS id;')[0].id };
  },
  withTransactionAsync: async (fn) => {
    db.run('BEGIN;');
    try {
      await fn();
      db.run('COMMIT;');
    } catch (e) {
      db.run('ROLLBACK;');
      throw e;
    }
  },
  closeAsync: async () => undefined,
});
const cache = cacheDe({ 'expo-sqlite': 'export const openDatabaseAsync = async () => globalThis.__conexion;' });
const cliente = await importarTs('src/data/cliente.ts', cache);
const R = await importarTs('src/data/repos/misNotas.ts', cache);
const { vaciarTablasDelUsuario } = await importarTs('src/data/repos/borrado.ts', cache);

async function usar(db) {
  await cliente.closeDb();
  globalThis.__conexion = conexion(db);
  await cliente.getDb();
  assert.deepEqual(cliente.getFallosMigracion(), []);
  return db;
}
async function nueva() {
  const db = await baseConMigraciones();
  db.run(`PRAGMA user_version = ${MIGRATIONS.at(-1).version};`);
  return usar(db);
}

const YO = 1;
const OTRO = 2;
const HOY = new Date(2026, 11, 25, 9, 2).getTime();
const EN_BLANCO = { titulo: '', texto: '', etiquetas: [], origen: null };
const CLIP = { tipo: 'clip', id: 'c1', linea: 3, en: "You're not gonna believe this.", es: 'No vas a creer esto.' };
const TEMA = { tipo: 'tema', id: 'can', en: 'Can', es: '' };

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

await prueba('las notas de Gramática se copian una sola vez, como regla y con su fecha', async () => {
  // Un teléfono en v18 con dos notas mías y una de otra persona.
  const db = new SQL.Database();
  for (const m of MIGRATIONS.filter((x) => x.version <= 18)) db.exec(m.sql);
  db.run("INSERT INTO usuario (id, username, pass_hash, pass_salt, created_at) VALUES (1, 'uno', '', '', 0), (2, 'dos', '', '', 0);");
  db.run("INSERT INTO nota_tema VALUES (1, 'can', 'nunca lleva -s', 1000), (1, 'must', 'sin to', 2000), (2, 'can', 'de otra persona', 3000), (2, 'must', '  ', 4000);");
  db.run('PRAGMA user_version = 18;');
  const antes = consulta(db, 'SELECT * FROM nota_tema ORDER BY usuario_id, tema_id;');

  await usar(db);
  const mias = await R.listarNotas(YO);
  assert.deepEqual(
    mias.map((n) => [n.tipo, n.texto, n.creada_en, n.editada_en, n.origen.tipo, n.origen.id]),
    [['regla', 'sin to', 2000, 2000, 'tema', 'must'], ['regla', 'nunca lleva -s', 1000, 1000, 'tema', 'can']]
  );
  assert.equal((await R.listarNotas(OTRO)).length, 1, 'la vacía no se copia y cada quien se queda con las suyas');

  // Abrir la app otra vez, y otra: ni duplica ni regresa la que se borró.
  await R.borrarNota(YO, mias[0].id);
  for (let i = 0; i < 2; i++) {
    await usar(db);
    assert.deepEqual((await R.listarNotas(YO)).map((n) => n.texto), ['nunca lleva -s']);
  }
  assert.deepEqual(consulta(db, 'SELECT * FROM nota_tema ORDER BY usuario_id, tema_id;'), antes, 'la tabla vieja no se toca');
});

await prueba('crear y leer: tipo, etiquetas y origen con su línea', async () => {
  await nueva();
  const id = await R.crearNota(YO, { titulo: ' Sorpresa ', texto: 'Suena gonna', etiquetas: ['Expresiones'], origen: CLIP }, HOY);
  assert.deepEqual(await R.getNota(YO, id), {
    id, tipo: 'clip', titulo: 'Sorpresa', texto: 'Suena gonna', etiquetas: ['Expresiones'], fijada: false, creada_en: HOY, editada_en: HOY, origen: CLIP,
  });
  assert.equal(await R.getNota(OTRO, id), null);
  assert.deepEqual([...(await R.lineasConNota(YO, 'c1'))], [3]);
  assert.equal((await R.lineasConNota(OTRO, 'c1')).size, 0);
  const suelta = await R.crearNota(YO, { ...EN_BLANCO, origen: { tipo: 'frase', id: null, en: 'I goed', es: '' } }, HOY);
  assert.equal((await R.getNota(YO, suelta)).origen.id, null);
});

await prueba('el tipo sale del origen y una nota en blanco no se guarda', async () => {
  const db = await nueva();
  assert.deepEqual(['frase', 'clip', 'tema', 'error'].map((tipo) => D.tipoDeNota({ tipo })), ['frase', 'clip', 'regla', 'regla']);
  assert.equal(D.tipoDeNota(null), 'apunte');
  for (const b of [EN_BLANCO, { ...EN_BLANCO, titulo: ' ', texto: '\n ' }, { ...EN_BLANCO, origen: TEMA }]) assert.equal(await R.crearNota(YO, b), null);
  assert.equal(consulta(db, 'SELECT COUNT(*) AS n FROM nota;')[0].n, 0);
  const id = await R.crearNota(YO, { ...EN_BLANCO, texto: 'algo' }, HOY);
  assert.equal(await R.editarNota(YO, id, EN_BLANCO), false);
  assert.equal((await R.getNota(YO, id)).texto, 'algo');
});

await prueba('una nota en blanco que se vincula antes de guardarse sigue siendo apunte', async () => {
  await nueva();
  const id = await R.crearNota(YO, { ...EN_BLANCO, texto: 'algo', origen: CLIP }, HOY, D.tipoDeNota(null));
  assert.equal((await R.getNota(YO, id)).tipo, 'apunte');
  assert.match(leer('src/features/notas/hooks/useEditorNota.ts'), /crearNota\(usuarioId, borrador, Date\.now\(\), tipoDeNota\(inicial\.origen\)\)/);
});

await prueba('editar cambia la fecha y nada más; fijar la sube sin cambiar la fecha', async () => {
  await nueva();
  const a = await R.crearNota(YO, { ...EN_BLANCO, texto: 'a' }, 1000);
  const b = await R.crearNota(YO, { ...EN_BLANCO, texto: 'b' }, 2000);
  assert.deepEqual((await R.listarNotas(YO)).map((n) => n.id), [b, a]);
  await R.fijarNota(YO, a, true);
  assert.deepEqual((await R.listarNotas(YO)).map((n) => [n.id, n.fijada, n.editada_en]), [[a, true, 1000], [b, false, 2000]]);
  // Vincular un apunte no le cambia el tipo.
  assert.equal(await R.editarNota(YO, a, { ...EN_BLANCO, texto: 'a2', origen: CLIP }, 3000), true);
  const n = await R.getNota(YO, a);
  assert.deepEqual([n.tipo, n.texto, n.creada_en, n.editada_en, n.fijada, n.origen.linea], ['apunte', 'a2', 1000, 3000, true, 3]);
});

await prueba('nadie edita, fija ni borra la nota de otra persona', async () => {
  await nueva();
  const id = await R.crearNota(YO, { ...EN_BLANCO, texto: 'mía' }, 1000);
  assert.equal(await R.editarNota(OTRO, id, { ...EN_BLANCO, texto: 'x' }), false);
  await R.fijarNota(OTRO, id, true);
  await R.borrarNota(OTRO, id);
  const n = await R.getNota(YO, id);
  assert.deepEqual([n.texto, n.fijada], ['mía', false]);
});

await prueba('filtros y buscador: título, texto, etiquetas y frase de origen, sin acentos ni mayúsculas', () => {
  const nota = (id, tipo, extra) => ({ ...EN_BLANCO, id, tipo, fijada: false, creada_en: 0, editada_en: 0, ...extra });
  const notas = [
    nota(1, 'apunte', { titulo: 'Make vs do' }),
    nota(2, 'clip', { origen: CLIP }),
    nota(3, 'regla', { texto: 'nunca lleva **-s**', etiquetas: ['Pronunciación'], origen: TEMA }),
    nota(4, 'frase', { origen: { tipo: 'frase', id: '9', en: 'Touch base', es: 'Platicamos' } }),
  ];
  const ids = (f, q) => D.filtrarNotas(notas, f, q).map((n) => n.id);
  assert.deepEqual(ids('todas', ''), [1, 2, 3, 4]);
  assert.deepEqual(D.FILTROS_NOTAS.slice(1).map((f) => ids(f.id, '')), [[1], [4], [3], [2]]);
  assert.deepEqual(['MAKE', 'creer', 'pronunciacion', 'platicamos', 'nunca lleva -s', 'zzz'].map((q) => ids('todas', q)), [[1], [2], [3], [4], [3], []]);
  assert.deepEqual(ids('clip', 'make'), []);
  assert.equal(D.conTituloDeTema(notas[2], new Map([['can', 'Can y can’t']])).origen.en, 'Can y can’t');
  assert.equal(D.conTituloDeTema(notas[1], new Map()), notas[1]);
});

await prueba('negrita y lista: lo seleccionado, el cursor y quitar la viñeta', () => {
  assert.deepEqual(D.ponerNegrita('make a cake', { start: 0, end: 4 }), { texto: '**make** a cake', seleccion: { start: 2, end: 6 } });
  assert.deepEqual(D.ponerNegrita('ab', { start: 1, end: 1 }), { texto: 'a****b', seleccion: { start: 3, end: 3 } });
  const lista = D.alternarLista('uno\ndos\ntres', { start: 5, end: 9 });
  assert.equal(lista.texto, 'uno\n• dos\n• tres');
  assert.equal(D.alternarLista(lista.texto, { start: 5, end: 13 }).texto, 'uno\ndos\ntres');
  assert.deepEqual(D.alternarLista('', { start: 0, end: 0 }), { texto: '• ', seleccion: { start: 2, end: 2 } });
  assert.equal(D.sinMarcas('**Make** = crear'), 'Make = crear');
});

await prueba('fechas: hoy, ayer, este año y otro año', () => {
  const dia = (...f) => D.diaDeNota(new Date(...f).getTime(), HOY);
  assert.deepEqual([dia(2026, 11, 25, 0, 1), dia(2026, 11, 24, 23, 59), dia(2026, 11, 22), dia(2025, 0, 3)], ['Hoy', 'Ayer', '22 dic', '3 ene 2025']);
  assert.equal(D.fechaDeNota(HOY, HOY), 'Hoy, 9:02');
});

await prueba('el origen lleva la frase, su traducción y con qué se vuelve a abrir', () => {
  assert.deepEqual(D.origenDeFrase({ id: 7, phrase: 'My bad', spanish_main: 'Fue mi culpa' }), { tipo: 'frase', id: '7', en: 'My bad', es: 'Fue mi culpa' });
  const linea = D.origenDeLinea('c1', 3, { en: 'Hi', es: 'Hola' });
  assert.deepEqual(linea, { tipo: 'clip', id: 'c1', linea: 3, en: 'Hi', es: 'Hola' });
  assert.equal(D.nombreDeOrigen(linea), 'Clip, línea 3');
  assert.equal(D.origenDeError({ id: 'e1', lo_correcto: 'I have a cold', lo_que_dices: 'I am constipated' }).en, 'I have a cold');
  assert.equal(D.tieneContenido(D.borradorVacio(linea)), true);
  assert.equal(D.tieneContenido(D.borradorVacio(D.origenDeTema({ id: 't', titulo: 'Can' }))), false);
});

await prueba('el ícono de nota está en frase, estudio, clip, tema, error, Repite en voz alta y Shadowing', () => {
  const LUGARES = {
    'src/features/detalle/screens/DetailScreen.tsx': 'origenDeFrase(entry)',
    'src/features/estudio/components/HojaVeredicto.tsx': 'origen',
    'src/features/clips/components/LineasClip.tsx': 'origenDeLinea(clipId, index + 1, item)',
    'src/features/gramatica/screens/GramaticaTemaScreen.tsx': 'origenDeTema(tema)',
    'src/features/errores/components/TarjetaError.tsx': 'origenDeError(e)',
    'src/features/errores/screens/ErrorDetailScreen.tsx': 'origenDeError(err)',
    'src/features/hablar/screens/HablarScreen.tsx': 'origenDeFrase(actual)',
    'src/features/shadowing/screens/ShadowingScreen.tsx': 'origenDeFrase(',
  };
  for (const [archivo, origen] of Object.entries(LUGARES)) {
    assert.ok(leer(archivo).replace(/\s+/g, ' ').includes(`<BotonNota origen={${origen}`), archivo);
  }
  assert.equal(D.origenDeFrase({ phrase: 'Hi', spanish_main: 'Hola' }).id, null, 'una frase de una conversación no trae id');
});

await prueba('salir con cambios pregunta antes de perderlos, y atrás en Estudiar no cierra la sesión con una nota encima', () => {
  const editor = leer('src/features/notas/hooks/useEditorNota.ts');
  assert.match(editor, /usePreventRemove\(conCambios && estado !== 'guardada', \(\{ data \}\) => setSalida\(data\.action\)\)/);
  assert.match(editor, /if \(salida\) nav\.dispatch\(salida\)/);
  assert.match(editor, /visible: salida !== null/);
  for (const f of ['components/EditorNota.tsx', 'screens/NotaRapidaScreen.tsx']) {
    assert.match(leer(`src/features/notas/${f}`), /<AvisoSinGuardar \{\.\.\.aviso\} \/>/, f);
  }
  assert.match(leer('src/features/estudio/hooks/useSesionEstudio.ts'), /hardwareBackPress', \(\) => \{[^}]*if \(!nav\.isFocused\(\)\) return false;/);
});

await prueba('sin la tabla (migración fallida) se lee como sin notas', async () => {
  const db = await nueva();
  db.run('ALTER TABLE nota RENAME TO otra;');
  assert.deepEqual(await R.listarNotas(YO), []);
  assert.equal(await R.getNota(YO, 1), null);
  assert.equal((await R.lineasConNota(YO, 'c1')).size, 0);
});

await prueba('borrar la cuenta se lleva las notas, y la pantalla de borrar lo dice', async () => {
  await nueva();
  await R.crearNota(YO, { ...EN_BLANCO, texto: 'mía' });
  await R.crearNota(OTRO, { ...EN_BLANCO, texto: 'de otra persona' });
  await vaciarTablasDelUsuario(YO);
  assert.equal((await R.listarNotas(YO)).length, 0);
  assert.equal((await R.listarNotas(OTRO)).length, 1);
  assert.match(leer('src/features/cuenta/screens/BorrarScreen.tsx'), /const avance = \[[^\]]*'Tus notas'/);
});

console.log(`\ncheck:mis-notas ${total} pruebas ok`);
