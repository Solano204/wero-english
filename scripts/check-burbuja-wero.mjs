/**
 * La burbuja de Wero solo trae lo que dijo Wero: npm run check:burbuja-wero
 *
 *  - las palabras equivocadas de la persona no aparecen ahí, ni tachadas, aunque Wero diga la forma correcta;
 *  - en la burbuja de la persona siguen marcadas, con su nota.
 */
import assert from 'node:assert/strict';
import { importarTs } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';

const { itemsDeVoz } = await importarTs('src/domain/historialVoz.ts');
const { tramosDeRespuesta } = await importarTs('src/domain/transcripcionVoz.ts');
const err = (dijo, correcto) => ({ clase: 'error', dijo, correcto, porque: 'Así se dice.' });
const MIA = 'I have a lot of accounts like como like 50. Este el clothes.';
const DE_WERO = 'That sounds like a clever strategy! Now that you do this, are you happy?';
const ERRORES = [err('como', 'like'), err('Este el', 'This')];
let total = 0;
const prueba = (nombre, fn) => { fn(); total++; console.log(`  ok  ${nombre}`); };

const mundo = crearMundo({
  'src/theme/index.ts': new Proxy({}, { get: () => cualquiera() }),
  'react-native': { View: 'View', Text: 'Text', StyleSheet: { create: (x) => x }, FlatList: (p) => mundo.jsx('Lista', { children: p.data.map((item, index) => ({ ...p.renderItem({ item, index }), key: String(index) })) }) },
  'src/shared/ui/index.ts': { Icon: () => null },
});
const { LoDicho } = mundo.cargar('src/features/conversacion/components/Dicho.tsx');
const items = itemsDeVoz([], { inicio: 1, lineas: [
  { id: 1, quien: 'tu', texto: MIA, cerrada: true, turno: 1, errores: ERRORES },
  { id: 2, quien: 'wero', texto: DE_WERO, cerrada: true },
] });
const pintar = (quien) => [mundo.montar(mundo.jsx(LoDicho, { items: items.filter((i) => i.linea?.quien === quien) }))].flat();
const texto = (quien) => pintar(quien).map((n) => mundo.textoDe(n)).join('').replace(/\s+/g, ' ');

prueba('la burbuja de Wero dice exactamente lo que dijo, sin las palabras de la persona ni nada tachado', () => {
  assert.equal(items.filter((i) => i.linea?.quien === 'wero').length, 1);
  assert.ok(texto('wero').includes(DE_WERO), texto('wero'));
  for (const { dijo } of ERRORES) assert.ok(!texto('wero').includes(dijo), `Wero no dijo «${dijo}»`);
  assert.ok(!JSON.stringify(pintar('wero')).includes('line-through'));
});

prueba('los tramos de su respuesta, juntos, son su respuesta y nada más', () => {
  const tramos = tramosDeRespuesta(DE_WERO, ERRORES);
  assert.equal(tramos.map((t) => t.texto).join(''), DE_WERO);
  assert.ok(tramos.every((t) => Object.keys(t).every((k) => k === 'texto' || k === 'clase')), JSON.stringify(tramos));
});

prueba('la burbuja de la persona conserva sus palabras y sus notas', () => {
  assert.ok(texto('tu').includes(MIA) && texto('tu').includes('Se dice: like') && texto('tu').includes('Se dice: This'), texto('tu'));
});

console.log(`check-burbuja-wero: ${total} pruebas en verde`);
