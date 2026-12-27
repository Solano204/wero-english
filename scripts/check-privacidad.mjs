/**
 * Lo que promete el aviso de privacidad contra lo que hace el código:
 *
 *   npm run check:privacidad
 *
 *  - las grabaciones, las descargas y las cookies del WebView no entran al respaldo de Android, y el avance sí;
 *  - si ya existe android/, trae esas mismas reglas;
 *  - la hoja del micrófono sale antes de escuchar en todas las pantallas que lo usan;
 *  - ningún texto dice que Wero no graba.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, leer, requerir } from './lib/importarTs.mjs';

const { ARCHIVOS, ATRIBUTOS } = requerir('./plugins/withRespaldo.js');

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const excluidos = (xml) => [...xml.matchAll(/<exclude domain="(\w+)" path="([^"]+)"\/>/g)].map((m) => `${m[1]}:${m[2]}`);
// `file:voz` added on purpose (24 dec 2026): the voice session and the text of what was said stay out of the backup.
const FUERA = ['file:grabaciones', 'file:media', 'file:voz', 'root:app_webview'];

prueba('el respaldo deja fuera grabaciones, descargas y cookies, en la nube y entre teléfonos', () => {
  assert.deepEqual(excluidos(ARCHIVOS['wero_respaldo.xml']), FUERA);
  for (const seccion of ['cloud-backup', 'device-transfer']) {
    const xml = ARCHIVOS['wero_extraccion.xml'].match(new RegExp(`<${seccion}>([\\s\\S]*?)</${seccion}>`))?.[1] ?? '';
    assert.deepEqual(excluidos(xml), FUERA, seccion);
  }
  // Las carpetas del código son las que se excluyen.
  assert.match(leer('src/services/audio/grabaciones.ts'), /new Directory\(Paths\.document, 'grabaciones'/);
  assert.match(leer('src/services/media.ts'), /new Directory\(Paths\.document, 'media'\)/);
  assert.match(leer('src/services/guardadoVoz.ts'), /new Directory\(Paths\.document, 'voz'\)/);
  // Nothing of the voice is written to AsyncStorage, which is backed up.
  for (const f of ['src/services/sesionVoz.ts', 'src/services/historialVoz.ts']) assert.doesNotMatch(leer(f), /AsyncStorage/, f);
  assert.doesNotMatch(leer('src/services/guardadoVoz.ts'), /AsyncStorage\.(setItem|multiSet|mergeItem)/);
});

prueba('el avance sí se respalda: respaldo prendido y sin <include>, que dejaría fuera lo demás', () => {
  assert.equal(ATRIBUTOS['android:allowBackup'], 'true');
  for (const xml of Object.values(ARCHIVOS)) assert.doesNotMatch(xml, /<include|SQLite|database/);
  assert.match(leer('app.json'), /"\.\/plugins\/withRespaldo\.js"/);
});

prueba('el android/ generado (si existe) trae las mismas reglas', () => {
  const main = path.join(ROOT, 'android/app/src/main');
  if (!fs.existsSync(main)) return;
  const manifiesto = fs.readFileSync(path.join(main, 'AndroidManifest.xml'), 'utf8');
  for (const [k, v] of Object.entries(ATRIBUTOS)) assert.ok(manifiesto.includes(`${k}="${v}"`), `falta ${k}: corre expo prebuild`);
  for (const [n, xml] of Object.entries(ARCHIVOS)) assert.equal(fs.readFileSync(path.join(main, 'res/xml', n), 'utf8'), xml, n);
});

prueba('la hoja del micrófono sale antes de escuchar en Di la palabra, Hablar, Shadowing y el diagnóstico', () => {
  const casos = [
    ['src/features/sonidos/hooks/useParesMinimos.ts', "pedirConsentimiento('microfono')", 'escucharVoz(['],
    ['src/features/hablar/screens/HablarScreen.tsx', "pedir('microfono')", 'voz.listenOnce('],
    ['src/features/shadowing/hooks/useShadowing.ts', "pedir('microfono')", 'audio.empezarGrabacion('],
    ['src/features/ajustes/screens/DiagnosticoAudioScreen.tsx', "pedir('microfono')", 'speech.listenOnce('],
  ];
  for (const [archivo, hoja, escucha] of casos) {
    const s = leer(archivo);
    assert.ok(s.includes(hoja) && s.indexOf(hoja) < s.indexOf(escucha), archivo);
  }
});

prueba('ningún texto dice que Wero no graba', () => {
  for (const f of ['app.json', 'docs/PRIVACIDAD.md', 'src/config/consentimientos.ts', 'src/features/sonidos/screens/MinimalPairsScreen.tsx', 'src/features/cuenta/legal/textos.ts']) {
    assert.doesNotMatch(leer(f), /Wero no (graba|guarda el audio)/, f);
  }
});

prueba('hablar con Wero tiene su propia hoja, y ningún texto niega el servidor de voz', () => {
  const p = leer('src/features/conversacion/screens/ConversacionVozScreen.tsx');
  assert.match(p, /if \(await pedir\('voz'\)\) await hablar\(\);/);
  const { voz } = Object.fromEntries([...leer('src/config/consentimientos.ts').matchAll(/^ {2}(\w+): \{\s+titulo: [^\n]+\s+texto: '([^']+)'/gm)].map((m) => [m[1], m[2]]));
  assert.match(voz, /internet.*Google/);
  for (const f of ['docs/PRIVACIDAD.md', 'docs/TERMINOS.md', 'docs/ELIMINAR_CUENTA.md', 'src/features/cuenta/legal/textos.ts', 'docs/web/index.html', 'docs/web/privacidad.html', 'docs/web/eliminar-cuenta.html']) {
    assert.doesNotMatch(leer(f), /no tenemos servidor|ningún servidor nuestro|vive solo en tu teléfono|no transfiere tus datos a nadie/i, f);
  }
  for (const dicho of [/Google Gemini/, /Cloudflare/, /traducirlo al español/, /tiempo que hablaste/, /Mis difíciles/, /AdMob/, /Google Play/]) assert.match(leer('docs/PRIVACIDAD.md'), dicho);
});

console.log(`\ncheck:privacidad ${total} pruebas ok`);
