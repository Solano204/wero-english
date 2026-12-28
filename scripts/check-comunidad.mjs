/**
 * «Frases de la comunidad»: npm run check:comunidad
 *
 *  - el paquete entra completo o no entra (red cortada, archivo dañado, sin internet) y no se pregunta de más;
 *  - 2 al día como mucho, sumadas a las del catálogo; nunca se pierde avance (paquete nuevo, retiro, resiembra);
 *  - una corrección cambia una frase del catálogo, aguanta la resiembra y se puede deshacer;
 *  - el script rechaza lo que no debe entrar, no reutiliza números y pone el manifest al final.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ESTADO_VACIO, claveDe, conAudio, corregir, leerCsv, quitar, quitarCredito, revisarLista, textoDe, textoDelPaquete } from './lib/comunidad.mjs';
import { cacheDe, importarTs, leer, ROOT } from './lib/importarTs.mjs';

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

// ── la app, con una base real y el mundo de afuera de mentira ─────────────
const db = new DatabaseSync(':memory:');
const todas = (q, ...p) => db.prepare(q).all(...p).map((f) => ({ ...f }));
const una = (q, ...p) => todas(q, ...p)[0];
const mundo = { red: true, permiso: true, bucket: new Map(), audios: null, pedidos: [], fallas: [], disco: new Set() };
Object.assign(globalThis, {
  __mundo: mundo,
  __db: {
    getFirstAsync: async (q, p = []) => db.prepare(q).get(...p) ?? null,
    getAllAsync: async (q, p = []) => db.prepare(q).all(...p),
    runAsync: async (q, p = []) => db.prepare(q).run(...p),
    execAsync: async (q) => db.exec(q),
    withTransactionAsync: async (fn) => {
      db.exec('BEGIN;');
      try {
        await fn();
        db.exec('COMMIT;');
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }
    },
  },
  fetch: async (url) => {
    const ruta = new URL(url).pathname.slice(1);
    mundo.pedidos.push(ruta);
    const texto = mundo.bucket.get(ruta);
    return { ok: texto !== undefined, status: texto === undefined ? 404 : 200, text: async () => texto };
  },
});
const RUTA_DB = path.join(ROOT, 'assets/data/catalogo.db').replaceAll('\\', '/');
const cache = cacheDe({
  'src/data/cliente.ts': 'export const getDb = async () => globalThis.__db; export const esTablaInexistente = () => false;',
  'src/data/semilla/semillaAleatoria.ts': 'export const semillaDe = async () => 7;',
  'src/services/media.ts': `const m = globalThis.__mundo; export const redPermite = () => m.red;
    export const descargar = async (r) => { if (m.audios && !m.audios(r)) return false; m.disco.add(r); return true; };
    export const fileFor = (r) => ({ get exists() { return m.disco.has(r); }, delete: () => m.disco.delete(r) }); export const invalidateOne = () => {};`,
  'src/services/conexion.ts': 'export const escucharRed = async () => {};',
  'src/services/cuenta/consentimiento.ts': 'export const vigente = async () => globalThis.__mundo.permiso;',
  'src/services/fallas.ts': 'export const registrarFalla = async (e) => { globalThis.__mundo.fallas.push(String(e.message)); };',
  'expo-crypto': `export const CryptoDigestAlgorithm = { SHA256: 'SHA-256' };
    export const digestStringAsync = async (a, t) => Buffer.from(await crypto.subtle.digest(a, new TextEncoder().encode(t))).toString('hex');`,
  'expo-asset': `export const Asset = { fromModule: () => ({ downloadAsync: async () => ({ localUri: ${JSON.stringify(`file://${RUTA_DB}`)} }) }) };`,
});
globalThis.require = () => 0;
const { MIGRATIONS } = await importarTs('src/data/esquema.ts');
const servicio = await importarTs('src/services/comunidad.ts', cache);
const repo = await importarTs('src/data/repos/comunidad.ts', cache);
const { nuevaRutina } = await importarTs('src/data/repos/rutina.ts', cache);
const { searchEntries, getPackEntries, getEntry, getRandomEntries } = await importarTs('src/data/repos/frases.ts', cache);
const { seedCatalog } = await importarTs('src/data/semilla/sembrar.ts', cache);
const { filtroEstudio } = await importarTs('src/domain/cola.ts');
const { CORREO_COMUNIDAD } = await importarTs('src/config/legal.ts');
const { enlaceQuitar, esComunidad, usuarioValido } = await importarTs('src/domain/comunidad.ts');

db.exec('PRAGMA foreign_keys = ON;');
for (const m of MIGRATIONS) db.exec(m.sql);
db.exec("INSERT INTO usuario (id, username, pass_hash, pass_salt, created_at) VALUES (1, 'uno', '', '', 0);");
await seedCatalog();
const { entries } = JSON.parse(leer('assets/data/catalogo.json'));

const FILTRO = filtroEstudio({ modoLimpio: true, niveles: [1, 2, 3], especializados: false, packsEstudiados: [] });
const frase = (n, mas = {}) => conAudio({ id: 1_000_000 + n, en: `Community phrase number ${n}`, es: `Frase de prueba ${n}`, explicacion: 'Se usa entre amigos.', usuario: `@persona_${n}`, nivel: 1, fecha: `2026-12-${String(10 + n).padStart(2, '0')}`, imagen: null, ...mas });
const estadoCon = (frases, correcciones = {}) => ({ ...ESTADO_VACIO, frases, correcciones });
function publicar(version, estado, pendientes = []) {
  const texto = textoDelPaquete(estado, version, pendientes);
  mundo.bucket.set(`comunidad/v${version}/frases.json`, texto);
  mundo.bucket.set('comunidad/manifest.json', JSON.stringify({ version, sha256: crypto.createHash('sha256').update(texto).digest('hex') }));
}
/** Como volver a abrir la app pasadas 6 horas. */
async function abrir() {
  db.exec("UPDATE app_meta SET valor = '0' WHERE clave = 'comunidad_revisado';");
  mundo.pedidos.length = 0;
  mundo.fallas.length = 0;
  await servicio.revisarComunidad();
}
const visibles = () => todas('SELECT id FROM entrada WHERE id >= 1000000 AND revisar = 0 ORDER BY id;').map((f) => f.id);
const comunidad = (lista) => lista.map((c) => (c.entry ?? c).id).filter(esComunidad);
const rutina = async () => {
  const { due, fresh } = await nuevaRutina(1, FILTRO);
  return [...due, ...fresh];
};
const estudiar = (id, cuando) => db.prepare(`INSERT INTO tarjeta (usuario_id, entry_id, repeticiones, intervalo, facilidad, vence_en, ultimo_repaso, fallos, aciertos, dominada, favorito)
  VALUES (1, ?, 3, 9, 2.4, ?, ?, 1, 4, 0, 1);`).run(id, cuando + 9 * 86_400_000, cuando);

const CINCO = [1, 2, 3, 4, 5].map((n) => frase(n));

await prueba('sin internet, sin permiso o sin nada publicado: la app sigue igual y sin fallas', async () => {
  mundo.red = false;
  await abrir();
  assert.deepEqual(mundo.pedidos, []);
  mundo.red = true;
  mundo.permiso = false;
  await abrir();
  assert.deepEqual(mundo.pedidos, []);
  mundo.permiso = true;
  await abrir();
  assert.deepEqual(mundo.pedidos, ['comunidad/manifest.json']);
  assert.deepEqual([mundo.fallas, visibles()], [[], []]);
});

await prueba('una descarga cortada o un paquete dañado no dejan nada a medias, y la siguiente vez se retoma', async () => {
  publicar(1, estadoCon(CINCO));
  mundo.audios = (r) => !r.includes('1000004');
  await abrir();
  assert.deepEqual(visibles(), []);
  assert.equal(servicio.nuevasPorAvisar(), 0);
  mundo.audios = null;
  const bueno = mundo.bucket.get('comunidad/v1/frases.json');
  for (const malo of [bueno.slice(0, -40), bueno.replace('Se usa', 'Se usaba')]) {
    mundo.bucket.set('comunidad/v1/frases.json', malo);
    await abrir();
    assert.deepEqual(visibles(), []);
    assert.match(mundo.fallas[0], /dañado/);
  }
  mundo.bucket.set('comunidad/v1/frases.json', bueno);
  await abrir();
  assert.equal(visibles().length, 5);
  assert.equal(servicio.nuevasPorAvisar(), 5);
  servicio.avisoVisto();
});

await prueba('dentro de las 6 horas no vuelve a preguntar', async () => {
  mundo.pedidos.length = 0;
  await servicio.revisarComunidad();
  assert.deepEqual(mundo.pedidos, []);
});

await prueba('la rutina suma 2 de la comunidad a las del catálogo, y en el día no salen más de 2 distintas', async () => {
  const primera = await rutina();
  const suyas = comunidad(primera);
  assert.equal(suyas.length, 2);
  assert.equal(primera.length - suyas.length, 10);
  assert.deepEqual([...suyas].sort(), [1000004, 1000005], 'primero las más nuevas');
  assert.deepEqual(comunidad(await rutina()).sort(), [...suyas].sort(), 'las que no contestó son las mismas');
  for (const id of suyas) estudiar(id, Date.now());
  assert.equal(await repo.comunidadContestadaHoy(1), 2);
  assert.deepEqual(await repo.tomarNuevasComunidad(1, FILTRO), []);
  const manana = await repo.tomarNuevasComunidad(1, FILTRO, Date.now() + 86_400_000);
  assert.deepEqual(manana.map((c) => c.entry.id), [1000003, 1000002]);
  db.exec("DELETE FROM ajuste WHERE clave = 'comunidadHoy';");
});

await prueba('la sección va de la más nueva a la más vieja, con su crédito; el buscador la encuentra y los juegos no', async () => {
  const lista = await getPackEntries('comunidad', FILTRO);
  assert.deepEqual(lista.map((e) => e.id), [1000005, 1000004, 1000003, 1000002, 1000001]);
  assert.equal(lista[0].credito, '@persona_5');
  assert.equal((await searchEntries('community phrase', FILTRO, 30)).length, 5);
  assert.deepEqual(comunidad(await getRandomEntries(FILTRO, 5000)), []);
  assert.deepEqual({ ...(await repo.contarComunidad(1, FILTRO)) }, { total: 5, vistas: 2, dominadas: 0 });
});

const correccion = { 18: { note: 'Explicación corregida.' } };
const nota18 = () => una('SELECT note FROM entrada WHERE id = 18;').note;
const original18 = entries.find((e) => e.id === 18).note;

await prueba('paquete nuevo: una retirada desaparece entera, su avance se queda, y se corrige una del catálogo', async () => {
  const avance = todas('SELECT * FROM tarjeta ORDER BY entry_id;');
  const audio5 = CINCO[4].audio_en;
  assert.ok(mundo.disco.has(audio5));
  publicar(2, estadoCon([...CINCO.slice(0, 3), { ...CINCO[3], usuario: null }, frase(6)], correccion));
  await abrir();
  assert.deepEqual(visibles(), [1000001, 1000002, 1000003, 1000004, 1000006]);
  assert.equal(servicio.nuevasPorAvisar(), 1);
  assert.deepEqual(todas('SELECT * FROM tarjeta ORDER BY entry_id;'), avance);
  assert.deepEqual(una('SELECT phrase, spanish, note, credito, audio_en, audio_es, imagen FROM entrada WHERE id = 1000005;'), { phrase: '', spanish: '', note: null, credito: null, audio_en: '', audio_es: null, imagen: null });
  assert.equal(await getEntry(1000005), null);
  assert.ok(!mundo.disco.has(audio5));
  assert.equal((await getEntry(1000004)).credito, null);
  assert.equal(nota18(), 'Explicación corregida.');
});

await prueba('resembrar el catálogo no borra ni la comunidad, ni el avance, ni las correcciones', async () => {
  const antes = [visibles(), todas('SELECT * FROM tarjeta ORDER BY entry_id;')];
  assert.equal((await seedCatalog()).skipped, true, 'con la comunidad adentro el conteo del catálogo sigue cuadrando');
  db.exec("UPDATE app_meta SET valor = 'otra' WHERE clave = 'catalog_version';");
  assert.equal((await seedCatalog()).skipped, false);
  assert.deepEqual([visibles(), todas('SELECT * FROM tarjeta ORDER BY entry_id;')], antes);
  assert.equal(nota18(), 'Explicación corregida.');
});

await prueba('quitar una corrección devuelve el texto del APK en el siguiente arranque; un audio pendiente no detiene el paquete', async () => {
  const nueva = frase(7);
  publicar(3, estadoCon([...CINCO.slice(0, 4), nueva]), [nueva.audio_en, nueva.audio_en.replace('.mp3', '_lento.mp3'), nueva.audio_es]);
  mundo.audios = (r) => !r.includes('1000007');
  await abrir();
  mundo.audios = null;
  assert.ok(visibles().includes(1000007));
  await seedCatalog();
  assert.equal(nota18(), original18);
});

// ── el script ─────────────────────────────────────────────────────────────
const catalogo = new Map(entries.map((e) => [claveDe(e.phrase), e.id]));
const buena = { ingles: 'I am all in, buddy', traduccion: 'Le entro con todo, amigo', explicacion: 'Se dice al aceptar un plan.', usuario: '@ana.mx', nivel: '2', fecha: '28/12/2026', revisada: 'Sí' };

await prueba('la lista: lee el CSV de Excel (punto y coma, comillas, acentos) y rechaza cada cosa con su porqué', () => {
  const csv = 'Inglés;Traducción;Explicación;Usuario;Nivel;Fecha;Revisada\r\nI am all in, buddy;"Le entro; con ""todo""";Úsala así;@ana.mx;2;28/12/2026;Sí\r\n';
  const [fila] = leerCsv(textoDe(Buffer.from(csv, 'latin1')));
  assert.deepEqual([fila.ingles, fila.traduccion, fila.explicacion], ['I am all in, buddy', 'Le entro; con "todo"', 'Úsala así']);
  const porque = (mas) => revisarLista([{ ...buena, ...mas }], ESTADO_VACIO, catalogo).rechazadas[0]?.porque.join(' ') ?? '';
  assert.equal(porque({}), '');
  assert.match(porque({ ingles: 'This is bullshit' }), /grosería/);
  assert.match(porque({ traduccion: 'No seas pendejo' }), /grosería/);
  assert.match(porque({ ingles: `${entries.find((e) => e.id === 18).phrase}!!` }), /ya está en Wero \(frase \d+\)/);
  assert.match(porque({ usuario: 'Ana López' }), /@usuario/);
  assert.match(porque({ explicacion: 'Escríbeme a ana@correo.com' }), /enlace, correo/);
  assert.match(porque({ revisada: '' }), /revisada/);
  assert.match(porque({ fecha: '31/02/2026' }), /fecha/);
  assert.match(porque({ nivel: '4' }), /nivel/);
  assert.match(revisarLista([buena, buena], ESTADO_VACIO, catalogo).rechazadas[0].porque.join(' '), /repetida/);
  for (const u of ['@ana', '@a.b_c-9']) assert.ok(usuarioValido(u));
  for (const u of ['ana', '@', '@ana lópez', '@ana.']) assert.ok(!usuarioValido(u));
});

await prueba('un número nunca se reutiliza ni cambia, y una retirada no vuelve a entrar', () => {
  const r1 = revisarLista([buena], ESTADO_VACIO, catalogo);
  assert.equal(r1.aceptadas[0].id, 1_000_000);
  assert.equal(revisarLista([buena], r1.estado, catalogo).aceptadas[0].id, 1_000_000);
  const publicado = { ...r1.estado, frases: r1.aceptadas.map(conAudio) };
  const corregido = corregir(publicado, 1_000_000, 'ingles', 'I am in, buddy');
  assert.notEqual(corregido.frases[0].audio_en, publicado.frases[0].audio_en, 'texto nuevo, archivo nuevo');
  assert.equal(corregido.frases[0].audio_es, publicado.frases[0].audio_es);
  assert.equal(revisarLista([buena], corregido, catalogo).yaPublicadas, 1, 'corregida, en la lista sigue siendo la misma');
  assert.equal(quitarCredito(corregido, 1_000_000).frases[0].usuario, null);
  const sin = quitar(corregido, 1_000_000);
  assert.ok(!JSON.stringify(sin).includes('buddy') && !JSON.stringify(sin).includes('@ana'), 'de una retirada no queda ni el texto ni el usuario');
  assert.match(revisarLista([buena], sin, catalogo).rechazadas[0].porque.join(' '), /se retiró/);
  assert.equal(revisarLista([{ ...buena, ingles: 'Another one here' }], sin, catalogo).aceptadas[0].id, 1_000_001);
  assert.throws(() => corregir(ESTADO_VACIO, 18, 'traduccion', 'pinche camino'), /grosería/);
});

await prueba('el comando completo: arma el paquete que la app acepta, el manifest se sube al final y lo retirado se lista para borrar', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wero-comunidad-'));
  const correr = (...args) => spawnSync(process.execPath, ['--no-warnings', path.join(ROOT, 'scripts/comunidad.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, COMUNIDAD_DIR: dir, COMUNIDAD_SIN_POLLY: '1' } });
  const csv = (filas) => fs.writeFileSync(path.join(dir, 'frases.csv'), ['ingles,traduccion,explicacion,usuario,nivel,fecha,revisada', ...filas].join('\n'));
  try {
    csv(['Let us bounce right now,Vámonos ya,Para irse de un lugar.,@ana,1,2026-12-28,si', 'Total bullshit,Mentira,Nada.,@beto,1,2026-12-28,si']);
    const sinAudio = correr('publicar');
    assert.equal(sinAudio.status, 1);
    assert.match(sinAudio.stdout, /Nuevas: 1[\s\S]*Rechazadas: 1/);
    assert.ok(!fs.existsSync(path.join(dir, 'salida/comunidad')), 'sin audio no arma nada');
    for (const f of JSON.parse(fs.readFileSync(path.join(dir, 'audios.json'), 'utf8'))) {
      for (const r of [f.archivo, f.archivo.replace('.mp3', '_lento.mp3')]) {
        fs.mkdirSync(path.dirname(path.join(dir, 'audio', r)), { recursive: true });
        fs.writeFileSync(path.join(dir, 'audio', r), 'mp3');
      }
    }
    fs.mkdirSync(path.join(dir, 'imagenes'), { recursive: true });
    const uno = correr('publicar');
    assert.equal(uno.status, 0, uno.stderr);
    const orden = ['copy "', 'check "', 'copyto "'].map((x) => uno.stdout.indexOf(`rclone ${x}`));
    assert.ok(orden[0] > 0 && orden[0] < orden[1] && orden[1] < orden[2], 'el manifest al final');
    assert.match(uno.stdout.slice(orden[0], orden[1]), /--exclude "comunidad\/manifest\.json"/);
    for (const r of ['comunidad/manifest.json', 'comunidad/v1/frases.json']) mundo.bucket.set(r, fs.readFileSync(path.join(dir, 'salida', r), 'utf8'));
    db.exec("DELETE FROM app_meta WHERE clave = 'comunidad_paquete';");
    await abrir();
    assert.deepEqual([mundo.fallas, visibles()], [[], [1000000]]);
    assert.match(correr('publicar').stdout, /Nada cambió/);
    assert.equal(correr('quitar', '1000000').status, 0);
    const dos = correr('publicar');
    assert.equal(dos.status, 0, dos.stderr);
    assert.match(fs.readFileSync(path.join(dir, 'por-borrar.txt'), 'utf8'), /^aud\/v\d+\/com\/1000000_v\d+_en\.mp3$/m);
    assert.match(fs.readFileSync(path.join(dir, 'por-borrar.txt'), 'utf8'), /comunidad\/v1\/frases\.json/);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'salida/comunidad/v2/frases.json'), 'utf8')).frases, []);
    assert.ok(!fs.existsSync(path.join(dir, 'salida/comunidad/v1/frases.json')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

await prueba('el botón para pedir que se quite lleva el número de la frase, y sin correo no se dibuja', () => {
  assert.match(decodeURIComponent(enlaceQuitar('a@b.c', 1000003, 'Hi & bye')), /^mailto:a@b\.c\?subject=.*1000003.*Hi & bye/s);
  assert.match(leer('src/features/detalle/screens/DetailScreen.tsx'), /CORREO_COMUNIDAD && esComunidad\(entry\.id\)/);
  assert.ok(CORREO_COMUNIDAD === null || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(CORREO_COMUNIDAD));
  assert.match(leer('.gitignore'), /^\/comunidad\/$/m);
});

console.log(`\ncheck:comunidad: ${total} pruebas ok`);
