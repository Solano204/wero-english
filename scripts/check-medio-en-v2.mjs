/**
 * Every media file the content asks for exists where the app will look for it: inside the APK, or in the bucket at
 * the versioned path the app requests (aud/v2/…). A file that leaves the APK without being uploaded there is a
 * silent audio for the user; this is what stops it.
 *
 *   node scripts/check-medio-en-v2.mjs           against the bucket snapshot (scripts/r2-inventario.txt)
 *   node scripts/check-medio-en-v2.mjs --vivo    also compares the snapshot with the real bucket (needs rclone in WSL)
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  rutasQuePideLaApp, mapaEmpaquetado, fotoDelBucket, hogarDe, enDisco, rutaRemota, prueba, cuantas, lista,
} from './lib/hogarMedios.mjs';

const rutas = rutasQuePideLaApp();
const mapa = mapaEmpaquetado();
const foto = fotoDelBucket();
const hogares = new Map([...rutas.keys()].map((r) => [r, hogarDe(r, mapa, foto)]));

prueba('hay qué revisar: el contenido pide medios, el APK trae algunos y el bucket otros', () => {
  const lados = [...hogares.values()];
  assert.ok(rutas.size > 0, 'el contenido no pide ningún medio');
  assert.ok(mapa.size > 0, 'el mapa empaquetado está vacío');
  assert.ok(foto.size > 0, 'la foto del bucket está vacía');
  assert.ok(lados.includes('apk') && lados.includes('r2'), 'todo cae de un solo lado: la revisión no está viendo los dos');
});

prueba('cada medio que pide el contenido está en el APK o en el bucket, en la ruta que la app pide', () => {
  const sinHogar = [...hogares].filter(([, h]) => h === null).map(([r]) => `${r}  (${rutas.get(r)}; la app lo pediría en ${rutaRemota(r)})`);
  assert.equal(sinHogar.length, 0, lista('medios que el usuario no podría abrir', sinHogar));
});

prueba('lo que el mapa dice que va en el APK está en disco', () => {
  const fantasmas = [...mapa].filter((r) => !enDisco(r));
  assert.equal(fantasmas.length, 0, lista('en el mapa empaquetado pero sin archivo (corre npm run build:assets)', fantasmas));
});

prueba('la ruta del bucket lleva la versión de su carpeta', () => {
  const fueraDeVersion = [...hogares].filter(([r, h]) => h === 'r2' && r.startsWith('aud/') && !rutaRemota(r).startsWith('aud/v'));
  assert.equal(fueraDeVersion.length, 0, lista('audios servidos desde una carpeta sin versión', fueraDeVersion.map(([r]) => r)));
});

if (process.argv.includes('--vivo')) {
  prueba('la foto del bucket es fiel al bucket de verdad', () => {
    const salida = execFileSync(
      'wsl', ['-u', 'root', '--', 'rclone', 'lsf', '-R', '--files-only', 'r2:wero-medios', '--s3-no-check-bucket'],
      { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] },
    );
    const real = new Set(salida.split(/\r?\n/).filter(Boolean));
    const soloFoto = [...foto].filter((r) => !real.has(r));
    const soloReal = [...real].filter((r) => !foto.has(r));
    assert.equal(soloFoto.length, 0, lista('en la foto pero ya no en el bucket', soloFoto));
    assert.equal(soloReal.length, 0, lista('en el bucket pero no en la foto (vuelve a sacarla)', soloReal));
  });
}

console.log(`\ncheck:medio-en-v2 ${cuantas()} pruebas ok (${rutas.size} medios: ${[...hogares.values()].filter((h) => h === 'apk').length} en el APK, ${[...hogares.values()].filter((h) => h === 'r2').length} en el bucket)`);
