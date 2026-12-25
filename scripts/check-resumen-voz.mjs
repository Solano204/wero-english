/**
 * El resumen de una conversación con Wero (src/domain/resumenVoz.ts): solo cuenta lo que de verdad se dijo y se revisó.
 * También lo demás de Hablar que se calcula: palabras entendidas, lo que quedó a medias y buscar clips.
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

// «Repite en voz alta»: solo se marca la palabra que el teléfono no entendió.
const { palabrasOidas } = await importarTs('src/domain/hablar.ts');
const mal = (oido, frase) => palabrasOidas(oido, frase).filter((p) => !p.bien).map((p) => p.palabra);
assert.deepEqual(mal("that's about eat", "That's about it"), ['it']);
assert.deepEqual(mal("That's about it", "That’s about it!"), [], 'la puntuación y el tipo de apóstrofo no cuentan');
assert.deepEqual(mal('about it', "That's about it"), ["That's"]);
assert.deepEqual(mal('the the dog', 'the big dog'), ['big']);
assert.equal(mal('very good', 'very very good').length, 1, 'una palabra oída una vez no vale por dos');
assert.deepEqual(mal('', 'Wait — what?'), ['Wait', 'what?'], 'un guion suelto no se dice');

// «Sigue donde te quedaste»: el último a medias; ni los terminados ni los que esconde Modo limpio.
const { clipsAMedias, aventuraEnCurso } = await importarTs('src/domain/seguir.ts');
const avance = new Map([['a', { linea: 2, visto: false, vistoEn: 10 }], ['b', { linea: 9, visto: true, vistoEn: 99 }], ['c', { linea: 4, visto: false, vistoEn: 50 }], ['d', { linea: 1, visto: false, vistoEn: 70 }]]);
assert.deepEqual(clipsAMedias(avance, new Set(['a', 'b', 'c'])).map((c) => c.id), ['c', 'a']);
assert.equal(aventuraEnCurso([{ escenarioId: 'x', estado: 'terminado', actualizadoEn: 9 }, { escenarioId: 'y', estado: 'en_curso', actualizadoEn: 3 }, { escenarioId: 'z', estado: 'en_curso', actualizadoEn: 5 }]).escenarioId, 'z');
assert.equal(aventuraEnCurso([]), null);

const { buscarClips, segundoDeLinea } = await importarTs('src/domain/clips.ts');
const clip = (id, titulo, en, es) => ({ id, titulo, pelicula: '', lineas: [{ t: 0, en, es }] });
const lista = [clip('1', 'The dance', 'Will you go with me?', '¿Vas conmigo al baile?'), clip('2', 'Other', 'Nope', 'Nel, mamá')];
assert.deepEqual(buscarClips(lista, 'BAILE').map((c) => c.id), ['1']);
assert.deepEqual(buscarClips(lista, 'mama').map((c) => c.id), ['2'], 'se busca sin acentos');
assert.equal(buscarClips(lista, '  ').length, 2);

// Seguir un clip: el reproductor arranca en la línea guardada; «Volver a la escena» sigue yendo al inicio.
const conLineas = { video: 'v', inicio: 100, fin: 130, lineas: [{ t: 100.4 }, { t: 110.7 }, { t: 120 }] };
assert.equal(segundoDeLinea(conLineas, 2), 110, 'YouTube solo acepta segundos enteros');
assert.equal(segundoDeLinea({ ...conLineas, inicio: 101 }, 1), 101, 'nunca antes de la escena');
for (const sinLinea of [undefined, 0, 9]) assert.equal(segundoDeLinea(conLineas, sinLinea), 100);
const { paginaYoutube } = await importarTs('src/features/clips/logic/paginaYoutube.ts');
const pagina = paginaYoutube(conLineas, 110);
assert.match(pagina, /"inicio":100,"fin":130,"desde":110/);
assert.match(pagina, /start: clip\.desde/);
assert.match(pagina, /seekTo\(clip\.inicio, true\)/);
assert.match(paginaYoutube(conLineas), /"desde":100/);

console.log('check:resumen-voz ok · conteo, frases corregidas, duración y semana, palabras oídas, lo pendiente y buscar clips');
