/**
 * Falla si Inicio o la navegación de cinco pestañas dejan de cumplir lo que prometen:
 *  - la rutina de Inicio dice exactamente lo que trae la sesión que abre;
 *  - la barra tiene las cinco pestañas en su orden y abre en Inicio;
 *  - toda ruta de `RootStackParams` está registrada, y todo `navigate` va a una que existe;
 *  - nadie vuelve a las pestañas con `navigate('Main')` a secas, que apila otra copia.
 *
 *   npm run check:inicio
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importarTs } from './lib/importarTs.mjs';

const { armarSesion, composicionSesion } = await importarTs('src/domain/cola.ts');
const leer = (r) => fs.readFileSync(r, 'utf8');
const archivos = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? archivos(p) : /\.tsx?$/.test(e.name) ? [p] : [];
  });
const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

let pruebas = 0;
async function prueba(nombre, correr) {
  await correr();
  pruebas++;
  console.log(`ok  ${nombre}`);
}

const VALORES = [0, 1, 2, 3, 5, 12, 40];
const rutas = leer('src/types/rutas.ts');
const raiz = sinComentarios(leer('src/app/navegacion/RootNavigator.tsx'));
const pestanas = sinComentarios(leer('src/app/navegacion/TabNavigator.tsx'));
const codigo = archivos('src').map((r) => [r, sinComentarios(leer(r))]);

/** Los nombres de primer nivel de un tipo de rutas. */
const nombresDe = (tipo) => {
  const cuerpo = sinComentarios(rutas).match(new RegExp(`export type ${tipo} = \\{([\\s\\S]*?)\\n\\};`))[1];
  return [...cuerpo.matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]);
};
const TABS = ['Inicio', 'Speak', 'Explore', 'Practice', 'Notas'];

await prueba('la rutina de Inicio dice lo que trae la sesión', async () => {
  for (const vencidas of VALORES)
    for (const nuevas of VALORES)
      for (const yaHoy of VALORES)
        for (const size of [5, 15, 30])
          for (const nuevasPorDia of [0, 10, 20]) {
            const lista = (n) => async (limite) => Array.from({ length: Math.min(n, limite) }, (_, i) => i);
            const s = await armarSesion({ size, nuevasPorDia, yaHoy, traerNuevas: lista(nuevas), traerVencidas: lista(vencidas) });
            assert.deepEqual(
              composicionSesion({ size, nuevasPorDia, yaHoy, vencidas, nuevas }),
              { repasos: s.due.length, nuevas: s.fresh.length },
              JSON.stringify({ size, nuevasPorDia, yaHoy, vencidas, nuevas })
            );
          }
});

await prueba('cinco pestañas, en su orden, y abre en Inicio', () => {
  assert.deepEqual(nombresDe('MainTabParams'), TABS);
  assert.deepEqual([...pestanas.matchAll(/<Tab\.Screen\s+name="(\w+)"/g)].map((m) => m[1]), TABS);
  assert.match(pestanas, /initialRouteName="Inicio"/);
});

await prueba('toda ruta tiene pantalla', () => {
  const registradas = new Set([...raiz.matchAll(/<Stack\.Screen\s+name="(\w+)"/g)].map((m) => m[1]));
  // Dulces no se abre desde ningún lado: su ruta existe para la notificación P-27, que tampoco se manda.
  const faltan = nombresDe('RootStackParams').filter((r) => !registradas.has(r) && r !== 'Dulces');
  assert.deepEqual(faltan, [], `sin pantalla: ${faltan}`);
});

await prueba('todo navigate va a una ruta que existe', () => {
  const existe = new Set(nombresDe('RootStackParams'));
  for (const [r, t] of codigo) {
    for (const m of t.matchAll(/\b(?:nav|navigationRef)\??\.(?:navigate|replace|popTo)\(\s*'(\w+)'/g)) assert.ok(existe.has(m[1]), `${r}: ${m[1]}`);
    for (const m of t.matchAll(/'Main', \{ screen: '(\w+)'/g)) assert.ok(TABS.includes(m[1]), `${r}: pestaña ${m[1]}`);
    for (const m of t.matchAll(/volverAPestana\('(\w+)'\)/g)) assert.ok(TABS.includes(m[1]), `${r}: pestaña ${m[1]}`);
  }
});

await prueba("nadie apila otra copia de las pestañas con navigate('Main')", () => {
  for (const [r, t] of codigo) {
    // Desde una pestaña, `navigate('Main', { screen })` solo cambia de pestaña. Fuera de ellas se usa popTo.
    const cambios = [...t.matchAll(/navigate\(\s*'Main'(, \{ screen)?/g)];
    if (cambios.length === 0) continue;
    assert.ok(cambios.every((m) => m[1]) && /features[\\/]inicio[\\/]/.test(r), `${r}: usa popTo('Main') o volverAPestana`);
  }
});

console.log(`\ncheck:inicio ok · ${pruebas} pruebas`);
