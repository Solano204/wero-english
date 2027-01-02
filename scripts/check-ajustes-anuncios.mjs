/**
 * check:ajustes-anuncios — Settings offers «Quitar anuncios» and the US privacy wording (plan AdMob, 1 ene 2027).
 *
 * Without the banner and the native card, «Quitar anuncios» had no place left: it now lives in Settings, only while
 * ads are shown, and takes to Planes. The ads privacy row also says what US state laws ask for: «No vender ni
 * compartir mis datos».
 *
 *   npm run check:ajustes-anuncios
 */
import assert from 'node:assert/strict';
import { leer } from './lib/importarTs.mjs';

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const fila = leer('src/features/ajustes/components/FilaPrivacidadAnuncios.tsx');

prueba('la fila de privacidad de los anuncios dice «No vender ni compartir mis datos»', () => {
  assert.match(fila, /titulo="Privacidad de los anuncios"/);
  assert.match(fila, /detalle="Cambia lo que contestaste · No vender ni compartir mis datos"/);
});

prueba('«Quitar anuncios» está en Ajustes, solo mientras hay anuncios, y lleva a Planes', () => {
  assert.match(fila, /titulo="Quitar anuncios"/, 'no hay fila para quitar los anuncios');
  assert.match(fila, /navigate\('Planes'\)/, 'la fila no lleva a Planes');
  assert.match(fila, /hayAnuncios\(\)/, 'la fila sale aunque no haya anuncios (quien paga la vería)');
  assert.match(fila, /suscribirse\(/, 'al comprar un plan la fila no se va en ese momento');
  assert.match(leer('src/features/ajustes/screens/SettingsScreen.tsx'), /<FilaPrivacidadAnuncios \/>/);
});

console.log(`\ncheck:ajustes-anuncios ${total} pruebas ok`);
