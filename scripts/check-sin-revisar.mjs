/**
 * Una frase que el Worker no pudo revisar lo dice en su burbuja: npm run check:sin-revisar
 *
 *  - el aviso `{wero:'sin_revisar', turno, dijo}` llega a la pantalla y queda guardado, solo en ese turno;
 *  - la burbuja dice «No se pudo revisar esta frase», nunca «Bien dicho», y no cuenta como frase bien dicha.
 */
import assert from 'node:assert/strict';
import { importarTs } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';
import fs from 'node:fs';

const voz = await importarTs('src/domain/vozEnVivo.ts');
const lineasVoz = await importarTs('src/domain/transcripcionVoz.ts');
const { resumenDe } = await importarTs('src/domain/resumenVoz.ts');
const { historialValido } = await importarTs('src/domain/historialVoz.ts');
const AVISO = 'No se pudo revisar esta frase';
const FRASE = 'A sweater and a pants.';
const linea = (extra) => ({ id: 1, quien: 'tu', texto: FRASE, cerrada: true, turno: 1, ...extra });
let total = 0;
const prueba = (nombre, fn) => { fn(); total++; console.log(`  ok  ${nombre}`); };

prueba('el mensaje se entiende, y uno mal hecho no es nada', () => {
  const leer = (m) => voz.leerMensaje(JSON.stringify({ wero: 'sin_revisar', ...m }));
  assert.deepEqual(leer({ turno: 1, dijo: FRASE }), [{ tipo: 'sin_revisar', turno: 1, dijo: FRASE }]);
  for (const malo of [{}, { turno: 0, dijo: FRASE }, { turno: 1.5, dijo: FRASE }, { turno: 1 }]) assert.deepEqual(leer(malo), []);
});

prueba('se anota solo en ese turno y si todavía dice lo mismo; se guarda y no cuenta como bien dicha', () => {
  const lineas = [linea(), linea({ id: 2, turno: 2 })];
  const con = lineasVoz.anotarSinRevisar(lineas, 2, FRASE);
  assert.deepEqual(con.map((l) => l.sinRevisar), [undefined, true]);
  assert.deepEqual(lineasVoz.anotarSinRevisar(lineas, 2, 'otra cosa'), lineas);
  assert.equal(historialValido(JSON.parse(JSON.stringify([{ inicio: 1, lineas: con }])))[0].lineas[1].sinRevisar, true);
  assert.equal(resumenDe(con).bien, 0);
});

prueba('el servicio y la pantalla lo pasan hasta la burbuja', () => {
  assert.match(fs.readFileSync('src/services/conversacionVoz.ts', 'utf8'), /e\.tipo === 'sin_revisar'[^\n]*alSuceso\(e\)/);
  assert.match(fs.readFileSync('src/features/conversacion/hooks/useConversacionVoz.ts', 'utf8'), /'sin_revisar' \? anotarSinRevisar\(l, s\.turno, s\.dijo\)/);
});

prueba('la burbuja lo dice, y nunca junto con una corrección o «Bien dicho»', () => {
  const mundo = crearMundo({
    'src/theme/index.ts': new Proxy({}, { get: () => cualquiera() }),
    'react-native': { View: 'View', Text: 'Text', StyleSheet: { create: (x) => x }, FlatList: (p) => mundo.jsx('Lista', { children: p.data.map((item, index) => ({ ...p.renderItem({ item, index }), key: String(index) })) }) },
    'src/shared/ui/index.ts': { Icon: () => null },
  });
  const { LoDicho } = mundo.cargar('src/features/conversacion/components/Dicho.tsx');
  const texto = (l) => [mundo.montar(mundo.jsx(LoDicho, { items: [{ clave: 'a', tipo: 'linea', linea: l }] }))].flat().map((n) => mundo.textoDe(n)).join(' ');
  assert.ok(texto(linea({ sinRevisar: true })).includes(AVISO));
  assert.ok(!texto(linea({ sinRevisar: true })).includes('Bien dicho'));
  assert.ok(!texto(linea()).includes(AVISO));
  const bien = texto(linea({ sinRevisar: true, errores: [] }));
  assert.ok(bien.includes('Bien dicho') && !bien.includes(AVISO));
});

console.log(`check-sin-revisar: ${total} pruebas en verde`);
