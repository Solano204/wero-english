/**
 * Prueba cómo se arma la rutina diaria (src/domain/rutina.ts):
 *
 *   node scripts/check-rutina.mjs
 *
 *  - siempre TOTAL_RUTINA frases sin repetir cuando el catálogo alcanza;
 *  - 7 no dominadas + 3 de repaso, y el relleno cuando a un grupo le faltan;
 *  - catálogo con menos de 10 frases: todas, sin repetir y sin inventar.
 *
 * rutina.ts no importa nada: se transpila en memoria con typescript, sin jest.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(import.meta.dirname, '..');
const cargar = async (rel) => {
  const js = ts.transpileModule(fs.readFileSync(path.join(ROOT, rel), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
};

const { armarRutina, TOTAL_RUTINA, RUTINA_NO_DOMINADAS, RUTINA_REPASO } = await cargar('src/domain/rutina.ts');

let total = 0;
const prueba = (nombre, fn) => {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
};

const frases = (desde, n) => Array.from({ length: n }, (_, i) => ({ entry: { id: desde + i } }));
const ids = (xs) => xs.map((x) => x.entry.id);
const sinRepetir = (xs) => assert.equal(new Set(ids(xs)).size, xs.length, `repetidas: ${ids(xs)}`);
const deGrupo = (xs, g) => {
  const en = new Set(ids(g));
  return xs.filter((x) => en.has(x.entry.id)).length;
};

/** Generador chico y fijo (mulberry32): las pruebas al azar salen igual cada vez. */
function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

prueba('constantes: 10 = 7 no dominadas + 3 de repaso', () => {
  assert.equal(TOTAL_RUTINA, 10);
  assert.equal(RUTINA_NO_DOMINADAS, 7);
  assert.equal(RUTINA_REPASO, 3);
});

prueba('con de sobra: 7 no dominadas + 3 de repaso, en ese orden', () => {
  const r = armarRutina(frases(1, 20), frases(100, 20), frases(500, 20));
  assert.equal(r.length, TOTAL_RUTINA);
  sinRepetir(r);
  assert.deepEqual(ids(r), [1, 2, 3, 4, 5, 6, 7, 100, 101, 102]);
});

prueba('faltan no dominadas: el repaso cubre el hueco', () => {
  const r = armarRutina(frases(1, 4), frases(100, 20));
  assert.equal(r.length, TOTAL_RUTINA);
  sinRepetir(r);
  assert.equal(deGrupo(r, frases(1, 4)), 4);
  assert.equal(deGrupo(r, frases(100, 20)), 6);
});

prueba('falta repaso: las no dominadas cubren el hueco', () => {
  const r = armarRutina(frases(1, 20), frases(100, 1));
  assert.equal(r.length, TOTAL_RUTINA);
  sinRepetir(r);
  assert.equal(deGrupo(r, frases(100, 1)), 1);
  assert.equal(deGrupo(r, frases(1, 20)), 9);
});

prueba('faltan los dos: rellena con `relleno`, sin repetir', () => {
  const r = armarRutina(frases(1, 2), frases(100, 2), frases(500, 20));
  assert.equal(r.length, TOTAL_RUTINA);
  sinRepetir(r);
  assert.deepEqual(ids(r).slice(0, 4), [1, 2, 100, 101]);
  assert.equal(deGrupo(r, frases(500, 20)), 6);
});

prueba('la misma frase en dos grupos (o repetida en uno) cuenta una vez', () => {
  const comun = frases(1, 10);
  const r = armarRutina(comun, comun, comun);
  assert.equal(r.length, TOTAL_RUTINA);
  sinRepetir(r);
  const conDuplicados = [...frases(1, 5), ...frases(1, 5)];
  const r2 = armarRutina(conDuplicados, frases(3, 10), frases(1, 30));
  assert.equal(r2.length, TOTAL_RUTINA);
  sinRepetir(r2);
});

prueba('catálogo con menos de 10 frases: devuelve todas, sin repetir ni inventar', () => {
  const nd = frases(1, 3);
  const vi = frases(100, 2);
  const r = armarRutina(nd, vi, [...nd, ...vi, ...frases(200, 1)]);
  assert.equal(r.length, 6);
  sinRepetir(r);
  assert.deepEqual(ids(r).sort((a, b) => a - b), [1, 2, 3, 100, 101, 200]);
  assert.deepEqual(armarRutina([], [], []), []);
  assert.deepEqual(ids(armarRutina(frases(1, 1), [])), [1]);
});

prueba('al azar (2000 casos): nunca más de 10, nunca repite, siempre las que puede', () => {
  const r = azar(42);
  const n = (max) => Math.floor(r() * (max + 1));
  for (let k = 0; k < 2000; k++) {
    const universo = frases(1, n(25));
    const tomar = () => universo.filter(() => r() < 0.5);
    const nd = tomar();
    const vi = tomar();
    const re = tomar();
    const out = armarRutina(nd, vi, re);
    sinRepetir(out);
    const posibles = new Set(ids([...nd, ...vi, ...re])).size;
    assert.equal(out.length, Math.min(TOTAL_RUTINA, posibles), `caso ${k}`);
    // Cada grupo toma su cuota (7 y 3) antes de que nadie rellene: primero las no dominadas, luego el repaso
    // con lo que no salió ya (aunque también esté entre las no dominadas que no cupieron).
    const cuotaNd = Math.min(RUTINA_NO_DOMINADAS, new Set(ids(nd)).size);
    assert.equal(deGrupo(out.slice(0, cuotaNd), nd), cuotaNd, `caso ${k}: no dominadas`);
    const yaSalieron = new Set(ids(out.slice(0, cuotaNd)));
    const repasoPosible = new Set(ids(vi).filter((id) => !yaSalieron.has(id))).size;
    const cuotaRepaso = Math.min(RUTINA_REPASO, repasoPosible, TOTAL_RUTINA - cuotaNd);
    assert.equal(deGrupo(out.slice(cuotaNd, cuotaNd + cuotaRepaso), vi), cuotaRepaso, `caso ${k}: repaso`);
  }
});

console.log(`\ncheck:rutina ${total} pruebas ok\n`);
