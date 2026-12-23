/**
 * El audio de los escenarios de Aventura y los lentos del catálogo:
 *
 *   npm run check:escenarios-audio
 *
 *  - la app (data/escenarios.ts → conRutasDeAudio) y polly.mjs (filasAudioEscenario) dan la MISMA ruta `aud/esc/...`
 *    para cada una de las referencias de los 15 JSON, sin repetir, y esRutaDeMedio() las acepta todas;
 *  - lo que se dice sale de `texto_audio` (o `respuesta_texto_audio`) cuando existe y de `texto` cuando no; `texto`,
 *    lo que se ve, no se toca;
 *  - cada personaje tiene voz de Polly, nunca la de Wero (Matthew), y en un escenario dos personajes no comparten voz;
 *  - rutaLenta() es la regla de los lentos y polly.mjs la importa, igual que las rutas de escenarios.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, importarTs, leer } from './lib/importarTs.mjs';
import { vozPolly } from './lib/vocesEscenario.mjs';

const { esRutaDeMedio, rutaEscenario, rutaLenta, rutaRemota, MEDIOS_VERSION } = await importarTs('src/config/medios.ts');
const { conRutasDeAudio, filasAudioEscenario } = await importarTs('src/data/escenariosRutas.ts');

const DIR = path.join(ROOT, 'assets', 'data', 'escenarios');
const escenarios = fs.readdirSync(DIR).filter((n) => n.endsWith('.json')).sort()
  .map((n) => JSON.parse(fs.readFileSync(path.join(DIR, n), 'utf8')));

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

function audiosDeLaApp(esc) {
  const out = [];
  for (const a of esc.actos) for (const n of a.nodos) {
    out.push(n.audio);
    for (const o of n.opciones) out.push(o.respuesta_audio);
  }
  for (const f of esc.finales) out.push(f.audio);
  return out;
}

await prueba('app y polly.mjs dan la misma ruta para cada audio, sin repetir, y esRutaDeMedio las acepta', () => {
  assert.equal(escenarios.length, 15);
  const app = escenarios.flatMap((e) => audiosDeLaApp(conRutasDeAudio(e)));
  const polly = escenarios.flatMap((e) => filasAudioEscenario(e).map((f) => f.archivo));
  const crudas = escenarios.flatMap(audiosDeLaApp);
  assert.equal(app.length, 2445);
  assert.deepEqual(polly, app);
  assert.equal(new Set(app).size, app.length, 'dos referencias apuntan al mismo archivo');
  for (const [i, r] of app.entries()) {
    assert.equal(r, `aud/esc/${crudas[i]}`);
    assert.ok(esRutaDeMedio(r), `esRutaDeMedio rechaza ${r}`);
  }
});

await prueba('lo que se dice usa texto_audio cuando existe; lo que se ve no cambia', () => {
  const esc = structuredClone(escenarios[0]);
  const nodo = esc.actos[0].nodos[0];
  const op = nodo.opciones[0];
  const fin = esc.finales[0];
  const [antesNodo, antesOp, antesFin] = [nodo.texto, op.respuesta_texto, fin.texto];
  const sinAnotar = filasAudioEscenario(esc);
  assert.equal(sinAnotar[0].texto, antesNodo);
  assert.equal(sinAnotar[1].texto, antesOp);
  nodo.texto_audio = 'dicho nodo';
  op.respuesta_texto_audio = 'dicho opcion';
  fin.texto_audio = 'dicho final';
  const filas = filasAudioEscenario(esc);
  assert.equal(filas[0].texto, 'dicho nodo');
  assert.equal(filas[1].texto, 'dicho opcion');
  assert.equal(filas.find((f) => f.archivo === rutaEscenario(fin.audio)).texto, 'dicho final');
  const app = conRutasDeAudio(esc);
  assert.equal(app.actos[0].nodos[0].texto, antesNodo);
  assert.equal(app.actos[0].nodos[0].opciones[0].respuesta_texto, antesOp);
  assert.equal(app.finales[0].texto, antesFin);
  assert.equal(esc.actos[0].nodos[0].audio, escenarios[0].actos[0].nodos[0].audio, 'conRutasDeAudio mutó el JSON');
});

await prueba('cada personaje tiene voz de Polly, ninguno la de Wero, y no se repiten dentro de un escenario', () => {
  for (const esc of escenarios) {
    const voces = new Set(filasAudioEscenario(esc).map((f) => f.voz));
    const polly = [...voces].map((v) => vozPolly(v).VoiceId);
    assert.ok(!polly.includes('Matthew'), `${esc.id} usa la voz de Wero`);
    assert.equal(new Set(polly).size, polly.length, `${esc.id}: dos personajes con la misma voz`);
  }
});

await prueba('rutaLenta y rutaEscenario: la regla fija', () => {
  assert.equal(rutaLenta('aud/12_en.mp3'), 'aud/12_en_lento.mp3');
  assert.equal(rutaEscenario('esc01_a1n1.mp3'), 'aud/esc/esc01_a1n1.mp3');
  assert.ok(MEDIOS_VERSION.aud, 'el audio de los escenarios tiene que vivir en una carpeta versionada');
  assert.equal(rutaRemota(rutaEscenario('esc01_a1n1.mp3')), `aud/${MEDIOS_VERSION.aud}/esc/esc01_a1n1.mp3`);
});

await prueba('la app y polly.mjs usan esas funciones, no copias', () => {
  assert.match(leer('src/data/escenarios.ts'), /const conRutas = conRutasDeAudio\(esc\);\s+cache\.set\(id, conRutas\);/);
  const polly = leer('scripts/polly.mjs');
  assert.match(polly, /importarTs\("src\/config\/medios\.ts"\)/);
  assert.match(polly, /importarTs\("src\/data\/escenariosRutas\.ts"\)/);
  assert.match(polly, /archivo: rutaLenta\(f\.archivo\)[^\n]*derivado_de: f\.archivo/);
  assert.match(polly, /for \(const f of filasAudioEscenario\(esc\)\)/);
  assert.match(polly, /\.\.\.lentosDelCatalogo\(manifiesto\), \.\.\.\(await filasEscenarios\(\)\)/);
});

console.log(`\ncheck:escenarios-audio ${total} pruebas ok`);
