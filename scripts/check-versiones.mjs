/**
 * Versión de las carpetas de medios en el bucket (src/config/medios.ts):
 *
 *   npm run check:versiones
 *
 *  - el audio se pide a aud/v2/ (las frases sueltas a aud/v2/frases/), las imágenes siguen sin versión;
 *  - las rutas de la app y de medios.json no llevan versión: solo cambia la ruta del bucket;
 *  - fase2.mjs arma la misma ruta que la app para cada medio de medios.json;
 *  - en el teléfono lo bajado se guarda con la ruta del bucket: un archivo de la versión vieja no pasa por el nuevo.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const js = ts.transpileModule(leer('src/config/medios.ts'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const app = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

const fase2 = leer('scripts/fase2.mjs');
const regla = fase2.slice(fase2.indexOf('const MEDIOS_VERSION'), fase2.indexOf('/** Como build-asset-map'));
const rutaFase2 = new Function(`${regla}; return rutaRemota;`)();

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

prueba('el audio va a aud/v2/, las imágenes sin versión', () => {
  assert.deepEqual(app.MEDIOS_VERSION, { aud: 'v2', img: '' });
  assert.equal(app.rutaRemota('aud/12_en.mp3'), 'aud/v2/frases/12_en.mp3');
  assert.equal(app.rutaRemota('aud/phrasal/1_ejemplo_en_lento.mp3'), 'aud/v2/phrasal/1_ejemplo_en_lento.mp3');
  assert.equal(app.rutaRemota('img/12.webp'), 'img/12.webp');
  assert.equal(app.urlDeMedio('aud/fon/th.mp3'), `${app.MEDIOS_URL_BASE}/aud/v2/fon/th.mp3`);
});

prueba('medios.json no lleva versión en sus rutas', () => {
  const filas = JSON.parse(leer('assets/medios.json'));
  const conVersion = filas.filter((f) => /^(aud|img)\/v\d+\//.test(f.archivo));
  assert.deepEqual(conVersion.map((f) => f.archivo), []);
});

prueba('fase2.mjs arma la misma ruta del bucket que la app para cada medio', () => {
  const filas = JSON.parse(leer('assets/medios.json'));
  const distintas = filas.map((f) => f.archivo).filter((r) => rutaFase2(r) !== app.rutaRemota(r));
  assert.deepEqual(distintas.slice(0, 5), [], `${distintas.length} rutas distintas`);
  assert.ok(filas.length > 1000);
});

prueba('en el teléfono lo bajado se guarda con la ruta del bucket', () => {
  const m = leer('src/services/media.ts');
  assert.match(m, /return new File\(MEDIA_DIR, rutaRemota\(relPath\)\);/);
  assert.match(m, /fileFor\(ruta\), new File\(MEDIA_DIR, ruta\)/, 'borrar lo bajado se lleva también la copia sin versión');
});

console.log(`\ncheck:versiones ${total} pruebas ok`);
