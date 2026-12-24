/**
 * No row of assets/medios.json points to a file that does not exist: each one is either inside the APK or in the
 * bucket at the path the app requests. A row left behind after deleting its file makes the manifest promise a
 * media file nobody can open, and makes the generators believe it is already done.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT } from './lib/importarTs.mjs';
import { leerJson, mapaEmpaquetado, fotoDelBucket, hogarDe, rutaRemota, prueba, cuantas, lista } from './lib/hogarMedios.mjs';

const filas = leerJson(path.join(ROOT, 'assets', 'medios.json'));
const mapa = mapaEmpaquetado();
const foto = fotoDelBucket();

prueba('medios.json es una lista de filas con su archivo', () => {
  assert.ok(Array.isArray(filas) && filas.length > 0, 'medios.json está vacío o no es una lista');
  const sinArchivo = filas.filter((f) => typeof f?.archivo !== 'string' || !/^(aud|img)\/.+\.\w+$/.test(f.archivo));
  assert.equal(sinArchivo.length, 0, lista('filas sin una ruta de medio en `archivo`', sinArchivo.map((f) => JSON.stringify(f).slice(0, 90))));
  assert.ok(foto.size > 0 && mapa.size > 0, 'no hay contra qué comparar: falta la foto del bucket o el mapa empaquetado');
});

prueba('ninguna fila apunta a un archivo que no existe, ni en el APK ni en el bucket', () => {
  const huerfanas = filas.filter((f) => hogarDe(f.archivo, mapa, foto) === null).map((f) => `${f.archivo}  (${f.grupo}; en el bucket sería ${rutaRemota(f.archivo)})`);
  assert.equal(huerfanas.length, 0, lista('filas huérfanas', huerfanas));
});

prueba('ningún archivo tiene dos filas', () => {
  const vistos = new Set();
  const repetidas = filas.map((f) => f.archivo).filter((a) => (vistos.has(a) ? true : (vistos.add(a), false)));
  assert.equal(repetidas.length, 0, lista('archivos con más de una fila', repetidas));
});

console.log(`\ncheck:medios-huerfanos ${cuantas()} pruebas ok (${filas.length} filas)`);
