/**
 * «Descargar todo» por paquetes: npm run check:paquetes
 *
 *  - los zips que arma el script se abren en la app y cada archivo sale idéntico, en pocas peticiones;
 *  - un corte sigue donde iba, sin volver a bajar lo que ya tenía; cerrar la app al sacarlos tampoco pierde nada;
 *  - un zip dañado nunca suelta archivos; sin paquetes publicados, o si falta poco, baja suelto como antes.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, cacheDe, importarTs } from './lib/importarTs.mjs';
import { armarZip, pesoEnZip } from './lib/zip.mjs';

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'wero-paquetes-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
const g = (globalThis.__pq = { raiz: TMP, red: true, enTelefono: new Set(), sueltos: [], pedidos: [], bucket: new Map(), rutas: [], fallas: [], guardado: new Map(), alPedir: () => {} });

const FS_FALSO = `import fs from 'node:fs'; import path from 'node:path';
  const unir = (p) => path.join(...p.map((x) => x.uri ?? x));
  export const Paths = { document: globalThis.__pq.raiz, dirname: path.dirname };
  export const FileMode = { ReadOnly: 'r', Append: 'a' };
  export class Directory { constructor(...p) { this.uri = unir(p); } get exists() { return fs.existsSync(this.uri); } create() { fs.mkdirSync(this.uri, { recursive: true }); } delete() { fs.rmSync(this.uri, { recursive: true }); } }
  export class File {
    constructor(...p) { this.uri = unir(p); }
    get exists() { return fs.existsSync(this.uri); } get size() { return this.exists ? fs.statSync(this.uri).size : 0; }
    get md5() { return globalThis.__pq.md5(fs.readFileSync(this.uri)); } get parentDirectory() { return new Directory(path.dirname(this.uri)); }
    create() { fs.writeFileSync(this.uri, '', { flag: 'wx' }); } delete() { fs.unlinkSync(this.uri); } write(b) { fs.writeFileSync(this.uri, b); }
    moveSync(d) { fs.renameSync(this.uri, d.uri); this.uri = d.uri; } async move(d) { this.moveSync(d); }
    open(modo) { const fd = fs.openSync(this.uri, modo); return { offset: 0, close: () => fs.closeSync(fd), writeBytes: (b) => fs.writeSync(fd, b),
      readBytes(n) { const b = new Uint8Array(n); const leidos = fs.readSync(fd, b, 0, n, this.offset); this.offset += leidos; return b.subarray(0, leidos); } }; }
  }`;
const md5 = (g.md5 = (b) => crypto.createHash('md5').update(b).digest('hex'));

const cache = cacheDe({
  'expo-file-system': FS_FALSO,
  '@react-native-async-storage/async-storage': `const g = globalThis.__pq; export default { getItem: async (k) => g.guardado.get(k) ?? null, setItem: async (k, v) => { g.guardado.set(k, v); } };`,
  'src/domain/reintentos.ts': 'export const crearFreno = () => ({ anotar429() {}, concurrencia: () => 3 }); export const esperaTras429 = () => 0; export const esperaTrasErrorDeRed = () => 0;',
  'src/data/contenido.ts': 'export const loadContent = () => ({});',
  'src/data/escenarios.ts': 'export const getEscenarios = () => [];',
  'src/data/repos/frases.ts': "export const getMediosPorPack = async () => new Map([['a', globalThis.__pq.rutas]]);",
  'src/data/repos/medios.ts': 'export const rutasDescargadas = async () => [...globalThis.__pq.enTelefono];',
  'src/services/fallas.ts': 'export const registrarFalla = async (e) => { globalThis.__pq.fallas.push(e.message); };',
  'src/services/cuenta/consentimiento.ts': 'export const vigente = async () => true;',
  'src/services/media.ts': `import fs from 'node:fs'; import path from 'node:path'; const g = globalThis.__pq;
    const archivo = (uri) => ({ uri, get exists() { return fs.existsSync(uri); }, get parentDirectory() { const d = path.dirname(uri); return { get exists() { return fs.existsSync(d); }, create: () => fs.mkdirSync(d, { recursive: true }) }; } });
    export const MEDIA_DIR = path.join(g.raiz, 'media'); export const fileFor = (r) => archivo(path.join(MEDIA_DIR, g.remota(r)));
    export const suscribir = (o) => { g.avisar = o; }; export const isBundled = () => false; export const redPermite = () => g.red; export const invalidate = () => {};
    export const anotarDescargados = async (rs) => { g.alSacar?.(); for (const r of rs) g.enTelefono.add(r); };
    export const descargar = async (r) => { g.sueltos.push(r); g.enTelefono.add(r); return true; };`,
});
const { rutaRemota, PAQUETE_PEDAZO, PAQUETE_MB, RUTA_PAQUETES } = await importarTs('src/config/medios.ts', cache);
g.remota = rutaRemota;
globalThis.fetch = async (url, { headers = {} } = {}) => {
  const ruta = new URL(url).pathname.slice(1);
  g.pedidos.push({ ruta, rango: headers.Range });
  const falla = g.alPedir(ruta, headers.Range);
  if (falla === 'red') throw new Error('sin red');
  const datos = g.bucket.get(ruta);
  if (!datos) return new Response(null, { status: 404 });
  const m = /^bytes=(\d+)-(\d+)$/.exec(headers.Range ?? '');
  return m && falla !== 'entero' ? new Response(datos.subarray(+m[1], +m[2] + 1), { status: 206 }) : new Response(datos);
};
const domain = await importarTs('src/domain/paquetes.ts', cache);

/* ── dos zips: uno de más de dos pedazos y uno chico ── */
const contenido = new Map();
for (let i = 0; i < 150; i++) contenido.set(`aud/${1000 + i}_en.mp3`, crypto.randomBytes(i < 90 ? 110_000 : 900));
g.rutas = [...contenido.keys()];
const paquetes = [g.rutas.slice(0, 90), g.rutas.slice(90)].map((rutas, i) => {
  const zip = armarZip(rutas.map((r) => ({ nombre: rutaRemota(r), datos: contenido.get(r) })));
  assert.equal(zip.length, 22 + rutas.reduce((s, r) => s + pesoEnZip(rutaRemota(r), contenido.get(r).length), 0));
  const ruta = `paquetes/frases-${i + 1}.zip`;
  g.bucket.set(ruta, zip);
  return { ruta, bytes: zip.length, md5: md5(zip), carpetas: { 'aud/v2/frases': rutas.map((r) => r.slice(4)) } };
});
const MANIFEST = Buffer.from(JSON.stringify({ paquetes }));
g.bucket.set(RUTA_PAQUETES, MANIFEST);
const GRANDE = g.bucket.get(paquetes[0].ruta);

/** Como cerrar la app y abrirla: el código empieza de cero y el teléfono se queda como estaba. */
let vez = 0;
async function abrir() {
  Object.assign(g, { pedidos: [], sueltos: [], fallas: [], alPedir: () => {}, alSacar: undefined, red: true });
  vez++;
  // Node guarda cada módulo por su texto: con un `fallas` distinto, paqueteCompleto.ts vuelve a empezar.
  const nueva = new Map([...cache].filter(([k]) => !k.endsWith('paqueteCompleto.ts')));
  nueva.set(path.join(ROOT, 'src/services/fallas.ts'), `data:text/javascript,/*${vez}*/export const registrarFalla = async (e) => { globalThis.__pq.fallas.push(e.message); };`);
  return importarTs('src/services/paqueteCompleto.ts', nueva);
}
function telefonoNuevo() {
  g.enTelefono.clear();
  g.guardado.clear();
  fs.rmSync(path.join(TMP, 'media'), { recursive: true, force: true });
}
const enDisco = (r) => fs.readFileSync(path.join(TMP, 'media', rutaRemota(r)));
const todoIgual = () => {
  for (const [r, datos] of contenido) assert.ok(enDisco(r).equals(datos), `${r} no salió igual`);
};
const zips = () => fs.readdirSync(path.join(TMP, 'media/paquetes'));
const partes = () => fs.readdirSync(path.join(TMP, 'media'), { recursive: true }).filter((n) => String(n).endsWith('.parte'));
const bytesPedidos = () => g.pedidos.filter((p) => p.rango).reduce((s, p) => (([a, b]) => s + b - a + 1)(p.rango.slice(6).split('-').map(Number)), 0);
const TODO = paquetes[0].bytes + paquetes[1].bytes;

await prueba('todo baja en pocas peticiones, cada archivo sale idéntico y los zips se borran', async () => {
  const p = await abrir();
  await p.descargarTodo();
  assert.deepEqual([p.estadoPaquete().fase, p.estadoPaquete().hechos, p.estadoPaquete().bytesFaltan, g.fallas], ['completo', 150, 0, []]);
  todoIgual();
  assert.equal(g.pedidos.length, 1 + Math.ceil(paquetes[0].bytes / PAQUETE_PEDAZO) + 1);
  assert.deepEqual([zips(), partes(), g.sueltos], [[], [], []]);
  // 10 de margen por los finales de cada zip y el manifest.
  assert.ok((PAQUETE_MB * 1_048_576) / PAQUETE_PEDAZO + 10 < 120, 'todo Wero no cabe en el límite de un minuto');
});

await prueba('se va la red a medias: espera, y al volver sigue donde iba sin repetir un byte', async () => {
  telefonoNuevo();
  const p = await abrir();
  g.alPedir = (ruta, rango) => (rango?.startsWith(`bytes=${PAQUETE_PEDAZO}-`) ? ((g.red = false), 'red') : undefined);
  await p.descargarTodo();
  assert.equal(p.estadoPaquete().fase, 'esperando');
  assert.equal(g.enTelefono.size, 0);
  assert.ok(p.estadoPaquete().hechos > 0, 'la barra no se movió');
  const otra = await abrir();
  await otra.reanudarPaquete();
  assert.equal(otra.estadoPaquete().fase, 'completo');
  assert.equal(bytesPedidos(), TODO - PAQUETE_PEDAZO);
  todoIgual();
});

await prueba('un zip dañado se baja otra vez; si sigue dañado se detiene y no suelta ni un archivo', async () => {
  telefonoNuevo();
  const malo = Buffer.from(GRANDE);
  malo[malo.length >> 1] ^= 1;
  g.bucket.set(paquetes[0].ruta, malo);
  let p = await abrir();
  await p.descargarTodo();
  assert.equal(p.estadoPaquete().fase, 'fallo');
  assert.equal(bytesPedidos(), 2 * GRANDE.length);
  assert.match(g.fallas[0], /dañado/);
  assert.deepEqual([g.enTelefono.size, zips(), g.sueltos.length], [0, [], 0]);
  p = await abrir();
  g.alPedir = () => {
    if (bytesPedidos() > GRANDE.length) g.bucket.set(paquetes[0].ruta, GRANDE);
  };
  await p.descargarTodo();
  assert.equal(p.estadoPaquete().fase, 'completo');
  todoIgual();
});

await prueba('una respuesta sin Range nunca se pega a la mitad', async () => {
  telefonoNuevo();
  const p = await abrir();
  g.alPedir = (_, rango) => (rango && !rango.startsWith('bytes=0-') ? 'entero' : undefined);
  await p.descargarTodo();
  assert.equal(p.estadoPaquete().fase, 'fallo');
  assert.equal(fs.statSync(path.join(TMP, 'media/paquetes/frases-1.zip')).size, PAQUETE_PEDAZO);
});

await prueba('pausar mientras se sacan los archivos: al seguir no vuelve a bajar el zip', async () => {
  telefonoNuevo();
  let p = await abrir();
  let pausa;
  g.alSacar = () => {
    if (g.enTelefono.size >= 40) pausa ??= p.pausarPaquete();
  };
  await p.descargarTodo();
  await pausa;
  assert.equal(p.estadoPaquete().fase, 'pausado');
  assert.ok(g.enTelefono.size >= 40 && g.enTelefono.size < 90);
  const puestos = g.enTelefono.size;
  p = await abrir();
  await p.descargarTodo();
  assert.equal(p.estadoPaquete().fase, 'completo');
  assert.equal(g.enTelefono.size, 150);
  // Quedaban menos de 60 del grande: esos bajan sueltos. Con más, saldrían del zip que ya tenía.
  assert.equal(g.sueltos.length, 90 - puestos < 60 ? 90 - puestos : 0);
  assert.deepEqual(partes(), []);
});

await prueba('sin paquetes publicados, o si falta poco, baja suelto como antes', async () => {
  telefonoNuevo();
  g.bucket.delete(RUTA_PAQUETES);
  let p = await abrir();
  await p.descargarTodo();
  assert.deepEqual([p.estadoPaquete().fase, g.sueltos.length], ['completo', 150]);
  g.bucket.set(RUTA_PAQUETES, MANIFEST);
  for (const r of g.rutas.slice(0, 20)) g.enTelefono.delete(r);
  p = await abrir();
  await p.descargarTodo();
  assert.deepEqual([p.estadoPaquete().fase, g.sueltos.length, g.pedidos.length], ['completo', 20, 0]);
});

await prueba('un manifest raro o un zip comprimido no pasan', () => {
  const [uno] = paquetes;
  assert.equal(domain.leerManifestPaquetes(JSON.parse(MANIFEST)).length, 2);
  for (const malo of [null, {}, { paquetes: [{ ...uno, ruta: '../x.zip' }] }, { paquetes: [{ ...uno, bytes: 0 }] }, { paquetes: [{ ...uno, md5: 'x' }] }, { paquetes: [{ ...uno, carpetas: { a: [1] } }] }]) {
    assert.equal(domain.leerManifestPaquetes(malo), null);
  }
  const { inicio, largo, archivos } = domain.leerFinal(GRANDE.subarray(-22));
  const dir = Buffer.from(GRANDE.subarray(inicio, inicio + largo));
  assert.equal(domain.leerDirectorio(dir, archivos).length, 90);
  dir.writeUInt16LE(8, 10);
  assert.throws(() => domain.leerDirectorio(dir, archivos), /no se entiende/);
  assert.throws(() => domain.leerFinal(GRANDE.subarray(0, 22)), /no se entiende/);
});

console.log(`\ncheck:paquetes: ${total} pruebas ok`);
