/**
 * A counter written in a data file says what the file really holds. The app shows `total_fonemas` as the size of
 * the sounds section, so a counter left behind after adding or removing a card is a wrong number on screen.
 * Nothing here knows how many there are: it counts the cards and compares.
 */
import assert from 'node:assert/strict';
import { jsonDeDatos, prueba, cuantas } from './lib/hogarMedios.mjs';

const datos = new Map(jsonDeDatos());
const fonemas = datos.get('fonemas.json');

/** [file, counter, declared, real] for every `total_<list>` that sits next to a list called `<list>`. */
function contadores() {
  return [...datos].flatMap(([nombre, json]) =>
    Object.entries(json ?? {})
      .filter(([k]) => k.startsWith('total_') && Array.isArray(json[k.slice('total_'.length)]))
      .map(([k, declarado]) => [nombre, k, declarado, json[k.slice('total_'.length)].length]),
  );
}

prueba('fonemas.json trae sus fichas y sus dos contadores', () => {
  assert.ok(fonemas, 'no existe assets/data/fonemas.json');
  assert.ok(Array.isArray(fonemas.fonemas) && fonemas.fonemas.length > 0, 'fonemas.json no trae fichas');
  assert.ok(Number.isInteger(fonemas.total_fonemas), 'fonemas.json no trae total_fonemas');
  assert.ok(Number.isInteger(fonemas.total_reglas), 'fonemas.json no trae total_reglas');
});

prueba('total_fonemas es el número de fichas que hay', () => {
  assert.equal(fonemas.total_fonemas, fonemas.fonemas.length, `total_fonemas dice ${fonemas.total_fonemas} y hay ${fonemas.fonemas.length} fichas`);
});

prueba('ninguna ficha de fonema se repite', () => {
  const ids = fonemas.fonemas.map((f) => f.id);
  const repetidos = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(repetidos, [], `fichas con el mismo id: ${repetidos.join(', ')}`);
});

prueba('todo contador total_<lista> de assets/data coincide con su lista', () => {
  const vistos = contadores();
  assert.ok(vistos.some(([nombre, k]) => nombre === 'fonemas.json' && k === 'total_fonemas'), 'la revisión no vio total_fonemas');
  const mal = vistos.filter(([, , declarado, real]) => declarado !== real).map(([nombre, k, declarado, real]) => `${nombre}: ${k} dice ${declarado} y hay ${real}`);
  assert.deepEqual(mal, [], `contadores desalineados:\n    ${mal.join('\n    ')}`);
});

console.log(`\ncheck:contador-fonemas ${cuantas()} pruebas ok (${fonemas.fonemas.length} fichas, ${contadores().length} contadores revisados)`);
