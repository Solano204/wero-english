/**
 * El resumen de una conversación con Wero (src/domain/resumenVoz.ts): solo cuenta lo que de verdad se dijo y se revisó.
 *
 *   npm run check:resumen-voz
 */
import assert from 'node:assert/strict';
import { importarTs } from './lib/importarTs.mjs';

const R = await importarTs('src/domain/resumenVoz.ts');
const H = await importarTs('src/domain/historialVoz.ts');
const err = (dijo, correcto, clase = 'error') => ({ clase, dijo, correcto, porque: 'Porque sí.' });
const l = (id, quien, texto, errores) => ({ id, quien, texto, cerrada: true, ...(errores ? { errores } : {}) });

const lineas = [
  l(1, 'wero', 'Hi!'),
  l(2, 'tu', 'Yesterday I go to the bar with mine brother.', [err('go', 'went'), err('mine', 'my')]),
  l(3, 'tu', 'We drank soda.', []),
  l(4, 'tu', 'I told my pop.', [err('my pop', 'my dad', 'sugerencia')]),
  l(5, 'tu', 'Not reviewed yet'),
  l(6, 'tu', '   '),
];
const r = R.resumenDe(lineas);
assert.equal(r.frases, 4, 'cuentan las frases de la persona, no las de Wero ni las vacías');
assert.equal(r.bien, 2, 'bien dichas: las revisadas sin error; la que nadie revisó no cuenta y una sugerencia no es un error');
assert.deepEqual(r.errores.map((e) => [e.dijo, e.correcto]), [['go', 'went'], ['mine', 'my']]);
assert.equal(r.errores[0].frase, 'Yesterday I went to the bar with my brother.', 'la frase para practicar lleva todo corregido');
assert.equal(R.fraseCorregida('Going is what I go for', [err('go', 'went')]), 'Going is what I went for', '«go» no está dentro de «Going»');
assert.deepEqual(R.resumenDe([]), { frases: 0, bien: 0, errores: [] });

// La duración viaja con la conversación, y las guardadas antes de tenerla no truenan.
const h = H.conConversacion(H.conConversacion([], { inicio: 100, lineas, segundos: 90 }), { inicio: 200, lineas: [l(1, 'tu', 'Hi')] });
const leido = H.historialValido(JSON.parse(JSON.stringify(h)));
assert.deepEqual(leido.map((c) => c.segundos), [90, undefined]);
assert.equal(H.historialValido([{ inicio: 1, lineas, segundos: 'x' }])[0].segundos, undefined, 'lo guardado no se da por bueno');
assert.deepEqual(R.habladoDesde(leido, 100), { segundos: 90, frases: 5 });
assert.deepEqual(R.habladoDesde(leido, 150), { segundos: 0, frases: 1 }, 'la semana solo suma desde su fecha');
assert.deepEqual([252, 60, 5.9, -3].map(R.textoReloj), ['4:12', '1:00', '0:05', '0:00']);

console.log('check:resumen-voz ok · conteo, frases corregidas, duración y semana');
