/**
 * Una palabra que el micrófono no captó dice solo «No se entendió»: npm run check:no-se-entendio
 *
 *  - sin «También puedes decir» ni «Se dice», y sin contar como error;
 *  - las demás sugerencias y correcciones se ven como siempre.
 */
import assert from 'node:assert/strict';
import { importarTs } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';

const { leerMensaje } = await importarTs('src/domain/vozEnVivo.ts');
const { resumenDe } = await importarTs('src/domain/resumenVoz.ts');
const FRASE = 'I have the best spoons and I goes there.';
const NOTA = { clase: 'sugerencia', dijo: 'spoons', correcto: 'no se entendió', porque: 'El micrófono no captó bien esta palabra: dila otra vez.' };
const mundo = crearMundo({
  'src/theme/index.ts': new Proxy({}, { get: () => cualquiera() }),
  'react-native': { View: 'View', Text: 'Text', StyleSheet: { create: (x) => x }, FlatList: (p) => mundo.jsx('Lista', { children: p.data.map((item, index) => ({ ...p.renderItem({ item, index }), key: String(index) })) }) },
  'src/shared/ui/index.ts': { Icon: () => null },
});
const { LoDicho } = mundo.cargar('src/features/conversacion/components/Dicho.tsx');
/** The line as it gets to the screen: from the Worker's own message. */
const lineaCon = (...errores) => {
  const [evento] = leerMensaje(JSON.stringify({ wero: 'correccion', turno: 1, dijo: FRASE, errores }));
  return { id: 1, quien: 'tu', texto: FRASE, cerrada: true, turno: 1, errores: evento.errores };
};
const pintar = (linea) => [mundo.montar(mundo.jsx(LoDicho, { items: [{ clave: 'a', tipo: 'linea', linea }] }))].flat();
const texto = (nodos) => nodos.map((n) => mundo.textoDe(n)).join('');

const sola = pintar(lineaCon(NOTA));
assert.equal(texto(sola), `Tú${FRASE}No se entendió`);
assert.ok(mundo.aplanar(sola).some((n) => n.props?.accessibilityLabel === 'No se entendió: spoons'), 'quien no ve la pantalla oye qué palabra fue');
console.log('  ok  dice solo «No se entendió», sin proponer nada');

assert.deepEqual([resumenDe([lineaCon(NOTA)]).bien, resumenDe([lineaCon(NOTA)]).errores], [1, []]);
console.log('  ok  no cuenta como error en el resumen');

const varias = texto(pintar(lineaCon(NOTA, { clase: 'error', dijo: 'goes', correcto: 'go', porque: 'Con "I" va "go".' }, { clase: 'sugerencia', dijo: 'have', correcto: 'own', porque: 'Suena mejor.' })));
assert.ok(varias.includes('No se entendió') && varias.includes('Se dice: go') && varias.includes('También puedes decir: own') && varias.includes('Suena mejor.'), varias);
console.log('  ok  junto a otras notas, cada una dice lo suyo');
console.log('check-no-se-entendio: 3 pruebas en verde');
