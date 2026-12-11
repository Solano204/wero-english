/**
 * Prueba los temas v3 de Gramática y la calificación de sus ejercicios:
 *
 *   node scripts/check-gramatica-v3.mjs
 *
 *  - un tema es v3 si trae `formas`; los v2 no traen ningún campo v3;
 *  - cada ejercicio trae tantos huecos como respuestas separadas por « / »;
 *  - la calificación ignora mayúsculas y espacios de más, y califica cada hueco aparte;
 *  - la pantalla deja «Mis notas» al final y pinta las negritas con el helper compartido;
 *  - gramática no lleva audio y cada bloque va ordenado por nivel.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(import.meta.dirname, '..');
const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const cargar = async (rel) => {
  const js = ts.transpileModule(leer(rel), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
};

const g = await cargar('src/domain/gramatica.ts');
const datos = JSON.parse(leer('assets/data/gramatica.json'));
const v3 = datos.temas.filter(g.esTemaV3);
const v2 = datos.temas.filter((t) => !g.esTemaV3(t));
const CAMPOS_V3 = ['usos', 'formas', 'cortas', 'formacion', 'errores', 'al_hablar', 'se_confunde', 'ejercicios'];

let total = 0;
const prueba = (nombre, fn) => {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
};

prueba('el archivo es versión 3 con bloques y temas', () => {
  assert.equal(datos.version, 3);
  assert.ok(datos.bloques && Array.isArray(datos.temas));
  assert.equal(new Set(datos.temas.map((t) => t.id)).size, datos.temas.length);
});

prueba('cada tema está en un bloque que existe', () => {
  for (const t of datos.temas) assert.ok(datos.bloques[t.bloque], `${t.id} en bloque ${t.bloque}`);
});

prueba('hay temas v3 y los v2 no traen campos v3', () => {
  assert.ok(v3.length > 0);
  for (const t of v2) for (const c of CAMPOS_V3) assert.equal(t[c], undefined, `${t.id}.${c}`);
});

prueba('cada ejercicio trae tantos huecos como respuestas', () => {
  for (const t of v3) {
    for (const e of t.ejercicios ?? []) {
      const { huecos } = g.partirHueco(e.hueco);
      assert.equal(huecos, g.respuestasEsperadas(e.respuesta).length, `${t.id}: ${e.hueco}`);
    }
  }
});

prueba('las respuestas de los datos se califican bien a sí mismas', () => {
  for (const t of v3) {
    for (const e of t.ejercicios ?? []) {
      assert.ok(g.calificarEjercicio(e.respuesta, g.respuestasEsperadas(e.respuesta)).every(Boolean), e.respuesta);
    }
  }
});

prueba('ignora mayúsculas, espacios de más y el apóstrofo curvo', () => {
  assert.deepEqual(g.calificarEjercicio("don't", ['  DON’T ']), [true]);
  assert.deepEqual(g.calificarEjercicio('used to', ['used    to']), [true]);
  assert.deepEqual(g.calificarEjercicio('used', ['use']), [false]);
});

prueba('« / » son huecos distintos y cada uno se califica aparte', () => {
  assert.deepEqual(g.calificarEjercicio('used / to / working', ['Used', 'to', 'work']), [true, true, false]);
  assert.deepEqual(g.calificarEjercicio('do / live', ['', 'live']), [false, true]);
});

prueba('una cuenta de huecos distinta nunca se marca bien a medias', () => {
  assert.deepEqual(g.calificarEjercicio('do / live', ['do']), [false]);
});

prueba('conDatos', () => {
  assert.equal(g.conDatos([]), false);
  assert.equal(g.conDatos(undefined), false);
  assert.equal(g.conDatos([1]), true);
});

prueba('gramática es solo de lectura: ningún dato trae audio', () => {
  assert.ok(!/"audio/.test(leer('assets/data/gramatica.json')));
  const pantalla = leer('src/features/gramatica/screens/GramaticaTemaScreen.tsx');
  const hook = leer('src/features/gramatica/hooks/useTemaGramatica.ts');
  for (const src of [pantalla, hook]) assert.ok(!/AudioButton|services\/audio|EjemploFrase|ErrorQueSeCorrige/.test(src));
});

prueba('dentro de cada bloque los temas van de nivel 1 a 5', () => {
  for (const b of Object.keys(datos.bloques)) {
    const niveles = datos.temas.filter((t) => t.bloque === b).map((t) => t.nivel);
    assert.deepEqual(niveles, [...niveles].sort((x, y) => x - y), b);
  }
});

prueba('la pantalla deja «Mis notas» al final y usa el helper de negritas', () => {
  const src = leer('src/features/gramatica/screens/GramaticaTemaScreen.tsx');
  const orden = ['"Qué es"', 'ListaUsos', 'ListaFormas', 'RespuestasCortas', 'ListaFormacion', '"Así se dice"', 'ListaErrores', 'ListaAlHablar', 'ListaSeConfunde', '"Ojo"', 'ListaEjercicios', '"Mis notas"'];
  const desde = src.indexOf('const cuerpo');
  const pos = orden.map((s) => src.indexOf(s, desde));
  pos.forEach((p, i) => assert.ok(p > 0, `falta ${orden[i]}`));
  for (let i = 1; i < pos.length; i++) assert.ok(pos[i] > pos[i - 1], `${orden[i]} va después de ${orden[i - 1]}`);
  assert.ok(src.includes('TextoNegrita'));
  assert.ok(!/function Negrita/.test(src));
});

console.log(`check:gramatica-v3 ${total} pruebas ok (${v3.length} temas v3, ${v2.length} v2)`);
