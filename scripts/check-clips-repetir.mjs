/**
 * check:clips-repetir — «Repetir esta línea» plays the clip also before the first play (v25 review, 1 ene 2027).
 *
 * Android's WebView ignores playback that does not start from a touch inside the page (mediaPlaybackRequiresUserAction
 * is true by default), so the app's button left the poster on screen. The WebView now allows it, and the page still
 * only plays because the person asked: never when it opens.
 *
 *   npm run check:clips-repetir
 */
import assert from 'node:assert/strict';
import { importarTs, leer } from './lib/importarTs.mjs';

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

prueba('el reproductor deja que la app le dé play', () => {
  const rep = leer('src/features/clips/components/ReproductorYoutube.tsx');
  assert.match(rep, /mediaPlaybackRequiresUserAction=\{false\}/, 'el WebView sigue ignorando el play que manda la app');
});

const { paginaYoutube } = await importarTs('src/features/clips/logic/paginaYoutube.ts');

prueba('la página no arranca sola: solo da play cuando la persona lo pide', () => {
  const html = paginaYoutube({ video: 'abc', inicio: 10, fin: 20 });
  assert.equal(/autoplay\s*:\s*1/.test(html), false, 'el video arranca solo al abrir');
  const listo = html.slice(html.indexOf('onReady'), html.indexOf('onError'));
  assert.equal(listo.includes('playVideo'), false, 'al estar listo, el video arranca solo');
  const conPlay = [...html.matchAll(/function (\w+)\([^)]*\) \{[^\n]*playVideo\(\)/g)].map((m) => m[1]).sort();
  assert.deepEqual(conPlay, ['irASegundo', 'volverAlClip'], 'algo más que Repetir o Volver al clip da play');
});

console.log(`\ncheck:clips-repetir ${total} pruebas ok`);
