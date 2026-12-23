/**
 * Un solo camino para bajar medios: el de services/media.ts, contra MEDIOS_URL_BASE.
 *
 *   npm run check:descargas
 *
 *  - packs.json no trae URLs y nada en src/ ni en los datos menciona media.wero.app, que no existe;
 *  - descargas.ts no pide nada a la red por su cuenta;
 *  - downloadPack (el real) baja por media.descargar todos los medios del pack, avisa si uno falla y no lo da por bajado.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, importarTs, leer } from './lib/importarTs.mjs';

const g = (globalThis.__desc = { pedidas: [], falla: null, marcados: [] });
const { downloadPack, packsEnTelefono } = await importarTs('src/services/descargas.ts', {
  'expo-file-system': 'export class File {} export class Directory {}',
  'src/data/contenido.ts': 'export const loadContent = () => ({ packs: { version: 3 } });',
  'src/data/repos/packs.ts':
    'export const marcarDescargado = async (...a) => { globalThis.__desc.marcados.push(a); }; export const marcarNoDescargado = async () => {}; export const estaDescargado = async () => false;',
  'src/data/repos/frases.ts':
    "export const getPackEntries = async (id) => [1, 2].map((n) => ({ audio_en: `aud/${n}_en.mp3`, audio_es: `aud/${n}_es.mp3`, imagen: n === 1 ? 'img/1.webp' : null })); export const getMediosPorPack = async () => new Map([['a', ['apk', 'uno']], ['b', ['apk', 'dos']], ['c', ['apk']]]);",
  'src/data/repos/medios.ts': 'export const rutasDescargadas = async () => globalThis.__desc.enDisco;',
  'src/services/media.ts': `const g = globalThis.__desc;
    export const descargar = async (r) => { g.pedidas.push(r); return r !== g.falla; };
    export const isBundled = (r) => r === 'apk';
    export const fileFor = () => ({ exists: true, size: 10 });
    export const invalidate = () => {}; export const MEDIA_DIR = {};`,
});

let total = 0;
async function prueba(nombre, fn) {
  Object.assign(g, { pedidas: [], falla: null, marcados: [] });
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

function archivos(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) archivos(p, out);
    else if (/\.(tsx?|json)$/.test(e.name)) out.push(p);
  }
  return out;
}

await prueba('ni URLs en packs.json ni el dominio que no existe', () => {
  for (const p of JSON.parse(leer('assets/data/packs.json')).packs) assert.ok(!('url' in p), `${p.id} trae url`);
  for (const f of [...archivos(path.join(ROOT, 'src')), ...archivos(path.join(ROOT, 'assets/data'))]) {
    assert.ok(!fs.readFileSync(f, 'utf8').includes('media.wero.app'), path.relative(ROOT, f));
  }
});

await prueba('descargas.ts no toca la red: solo media.descargar', () => {
  assert.doesNotMatch(leer('src/services/descargas.ts'), /\bfetch\(|downloadFileAsync|https?:\/\//);
});

await prueba('baja inglés, lento, español e imagen de cada frase, y marca el pack', async () => {
  const pasos = [];
  const r = await downloadPack(1, 'p', (x) => pasos.push(x.done), () => true);
  assert.deepEqual(r, { kind: 'done', bytes: 70 });
  assert.deepEqual(g.pedidas, ['aud/1_en.mp3', 'aud/1_en_lento.mp3', 'aud/1_es.mp3', 'img/1.webp', 'aud/2_en.mp3', 'aud/2_en_lento.mp3', 'aud/2_es.mp3']);
  assert.deepEqual(pasos, [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(g.marcados, [[1, 'p', 70, 3]]);
});

await prueba('si un archivo falla o se cancela: error, y el pack no queda como bajado', async () => {
  g.falla = 'aud/1_es.mp3';
  assert.equal((await downloadPack(1, 'p', () => {}, () => true)).kind, 'error');
  assert.equal(g.pedidas.length, 3);
  g.falla = null;
  assert.equal((await downloadPack(1, 'p', () => {}, () => false)).message, 'Descarga cancelada.');
  assert.deepEqual(g.marcados, []);
});

await prueba('un pack está en el teléfono solo con TODOS sus archivos, y deja de estarlo si se borran', async () => {
  g.enDisco = ['uno'];
  assert.deepEqual([...(await packsEnTelefono())], ['a', 'c']);
  g.enDisco = [];
  assert.deepEqual([...(await packsEnTelefono())], ['c']);
});

console.log(`\ncheck:descargas ${total} pruebas ok`);
