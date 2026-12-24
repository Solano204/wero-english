/**
 * check:phrasal-usos — what the phrasal verb page shows beyond the card, over the 207 real forms.
 *
 * Each form carries 6 examples of use (3 kinds x present/past), 6 tenses, 3 common mistakes and a "confused with"
 * line. Dumped at once it is unreadable, so the page shows one kind at a time and the tenses folded. By behaviour of
 * the pure helpers in src/domain/phrasal.ts (the ones the page draws from), not by reading the component.
 *
 *   npm run check:phrasal-usos
 */
import assert from 'node:assert/strict';
import { importarTs, leer } from './lib/importarTs.mjs';

const { TIPOS_FORMA, TIEMPOS_A_LA_VISTA, etiquetaTipoForma, tiempoDeForma, tiemposVisibles } = await importarTs('src/domain/phrasal.ts');
const { verbos } = JSON.parse(leer('assets/data/phrasal_verbs.json'));

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

prueba('las tres pestañas cubren exactamente las formas que traen los datos, cada una con nombre propio', () => {
  for (const v of verbos) assert.deepEqual([...TIPOS_FORMA].sort(), Object.keys(v.formas).sort(), `forma ${v.id}`);
  const nombres = TIPOS_FORMA.map(etiquetaTipoForma);
  assert.equal(new Set(nombres).size, 3);
  for (const n of nombres) assert.ok(n && n.trim() === n);
});

prueba('una pestaña nunca enseña más de dos ejemplos, y sus dos rótulos se distinguen', () => {
  for (const v of verbos) for (const t of TIPOS_FORMA) assert.equal(v.formas[t].length, 2, `forma ${v.id} ${t}`);
  assert.notEqual(tiempoDeForma(0), tiempoDeForma(1));
});

prueba('plegada, la lista de tiempos enseña a lo más los de la vista; desplegada, todos y sin repetir', () => {
  assert.ok(TIEMPOS_A_LA_VISTA >= 1 && TIEMPOS_A_LA_VISTA <= 2, 'con más de dos a la vista vuelve la lista interminable');
  for (const v of verbos) {
    const plegada = tiemposVisibles(v.tiempos, false);
    const todos = tiemposVisibles(v.tiempos, true);
    assert.equal(plegada.length, Math.min(TIEMPOS_A_LA_VISTA, v.tiempos.length), `forma ${v.id}`);
    assert.equal(todos.length, v.tiempos.length, `forma ${v.id}: al desplegar se pierde un tiempo`);
    assert.equal(new Set(todos).size, todos.length);
    for (const t of v.tiempos) assert.ok(todos.includes(t), `forma ${v.id}: falta ${t.nombre}`);
    assert.deepEqual(todos.slice(0, plegada.length), plegada, 'al desplegar, los que ya se veían no cambian de lugar');
  }
});

prueba('lo poco común nunca va a la vista si hay algo común que enseñar, y no cambia el orden de lo demás', () => {
  let conPocoComun = 0;
  for (const v of verbos) {
    const comunes = v.tiempos.filter((t) => !t.poco_comun);
    if (comunes.length < v.tiempos.length) conPocoComun++;
    const plegada = tiemposVisibles(v.tiempos, false);
    if (comunes.length >= plegada.length) assert.ok(plegada.every((t) => !t.poco_comun), `forma ${v.id}: enseña primero lo poco común`);
    assert.deepEqual(tiemposVisibles(v.tiempos, true).filter((t) => !t.poco_comun), comunes);
  }
  assert.ok(conPocoComun > 0, 'los datos ya no traen ningún tiempo poco común: esta prueba dejó de probar algo');
  const todosRaros = [{ poco_comun: true, n: 1 }, { poco_comun: true, n: 2 }, { poco_comun: true, n: 3 }];
  assert.equal(tiemposVisibles(todosRaros, false).length, TIEMPOS_A_LA_VISTA, 'si todo es poco común, igual se enseña algo');
  assert.deepEqual(tiemposVisibles([], false), []);
});

prueba('cada ejemplo trae lo que su renglón dibuja: frase, traducción y audio en inglés', () => {
  for (const v of verbos) {
    for (const e of [...TIPOS_FORMA.flatMap((t) => v.formas[t]), ...v.tiempos]) {
      assert.ok(e.en && e.es && e.audio, `forma ${v.id}`);
    }
    for (const e of v.errores) assert.ok(e.mal && e.bien && e.porque && e.mal !== e.bien, `forma ${v.id}`);
  }
});

console.log(`\ncheck:phrasal-usos ${total} pruebas ok`);
