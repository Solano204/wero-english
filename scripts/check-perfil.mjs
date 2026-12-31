/**
 * Prueba la lógica pura de las preguntas del perfil (src/domain/perfilInicial.ts): avanzar, regresar, saltar desde
 * la barra de avance, volver al resumen tras «Cambiar», el borrador que se guarda y lo que se aplica al terminar.
 *
 *   npm run check:perfil
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

const fuente = fs.readFileSync(path.join(ROOT, 'src/domain/perfilInicial.ts'), 'utf8');
const { outputText } = ts.transpileModule(fuente, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
const modulo = { exports: {} };
new Function('module', 'exports', outputText)(modulo, modulo.exports);
const P = modulo.exports;

const vacias = { porDia: 4, desde: '09:00', hasta: '21:00' };

// Avanzar y regresar.
assert.equal(P.destinoSiguiente('avisos', false), 'meta');
assert.equal(P.destinoSiguiente('meta', false), 'resumen');
assert.equal(P.destinoSiguiente('avisos', true), 'resumen'); // venía de «Cambiar»: regresa al resumen
assert.equal(P.pasoAnterior('resumen'), 'meta');
assert.equal(P.pasoAnterior('meta'), 'avisos');
assert.equal(P.pasoAnterior('avisos'), 'avisos');

const contestadas = { porDia: 6, desde: '15:00', hasta: '21:00' };

// La barra de avance: solo se salta a lo ya alcanzado.
assert.equal(P.puedeSaltarA(1, 'avisos'), true);
assert.equal(P.puedeSaltarA(1, 'meta'), true);
assert.equal(P.puedeSaltarA(1, 'resumen'), false);
assert.equal(P.puedeSaltarA(2, 'resumen'), true);

assert.equal(P.textoProgreso('meta'), 'Pregunta 2 de 2');
assert.equal(P.textoProgreso('resumen'), 'Revisa tus respuestas');

// El borrador sobrevive a guardarse como JSON y un borrador dañado se descarta.
const borrador = { paso: 'meta', alcanzado: 1, respuestas: contestadas };
assert.deepEqual(P.leerBorrador(JSON.parse(JSON.stringify(borrador))), borrador);
assert.equal(P.leerBorrador(null), null);
assert.equal(P.leerBorrador({ paso: 'xx', alcanzado: 1, respuestas: contestadas }), null);
// El de una versión anterior, que se quedó en la pregunta de la jerga: se empieza de cero.
assert.equal(P.leerBorrador({ paso: 'p1', alcanzado: 0, respuestas: { limpio: null, ...contestadas } }), null);
assert.equal(P.leerBorrador({ paso: 'avisos', alcanzado: 0, respuestas: { porDia: 'seis' } }), null);
assert.equal(P.leerBorrador({ paso: 'avisos', alcanzado: 99, respuestas: contestadas }).alcanzado, 2);

// Lo que se aplica: los avisos y nada más. El Modo limpio es de Ajustes: ninguna pregunta lo cambia.
assert.deepEqual(P.valoresFinales(contestadas), { notifPorDia: 6, notifDesde: '15:00', notifHasta: '21:00' });

// El resumen.
const filas = P.resumenRespuestas({ ...vacias, porDia: 0 });
assert.deepEqual(filas, [{ paso: 'avisos', pregunta: 'Frases todo el día', respuesta: 'Ninguna' }]);
assert.equal(P.textoAvisos(4, '08:00', '13:00'), '4 al día · Solo en la mañana');

// La pregunta de la jerga no vuelve a la entrada ni a Mi perfil (31 dic 2026).
for (const rel of ['src/domain/perfilInicial.ts', 'src/features/cuenta/screens/OnboardingScreen.tsx', 'src/features/ajustes/screens/PerfilScreen.tsx']) {
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, rel), 'utf8'), /jerga|atrevid|picante|groser/i, `${rel} vuelve a preguntar por la jerga`);
}

console.log('check:perfil · ok');
