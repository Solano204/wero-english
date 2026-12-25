/**
 * Conversación de voz con Wero (src/features/conversacion):
 *
 *   npm run check:conversacion
 *
 *  - los números salen de src/config/voz.ts con los valores acordados y la pantalla no tiene ninguno escrito a mano;
 *  - sin minutos se cierra (aunque el servicio no esté); sin Worker la pantalla dice que no está disponible y no
 *    abre nada; con minutos y Worker queda lista;
 *  - mientras se habla, al acabarse los minutos se cierra; los textos del cierre dicen precio, minutos y reinicio;
 *  - hay Worker configurado (por https) y, en un teléfono sin el módulo de audio, abrirConversacion no abre nada.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const cache = new Map();
function resolver(spec, desde) {
  const base = spec.startsWith('@/') ? path.join(ROOT, 'src', spec.slice(2)) : path.resolve(path.dirname(desde), spec);
  for (const c of [`${base}.ts`, path.join(base, 'index.ts')]) if (fs.existsSync(c)) return c;
  throw new Error(`no se pudo resolver ${spec} desde ${path.relative(ROOT, desde)}`);
}
function cargar(archivo) {
  if (cache.has(archivo)) return cache.get(archivo);
  let js = ts.transpileModule(fs.readFileSync(archivo, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  js = js.replace(/(from\s+|import\()\s*(["'])([^"']+)\2/g, (_, pre, q, spec) => {
    if (!spec.startsWith('.') && !spec.startsWith('@/')) {
      throw new Error(`${path.relative(ROOT, archivo)} importa el paquete ${spec}: no es un módulo puro`);
    }
    return `${pre}"${cargar(resolver(spec, archivo))}"`;
  });
  const url = `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`;
  cache.set(archivo, url);
  return url;
}
const importar = (rel) => import(cargar(path.join(ROOT, rel)));

process.env.TZ = 'America/Mexico_City';
const { VOZ } = await importar('src/config/voz.ts');
const conv = await importar('src/domain/conversacionVoz.ts');
const min = await importar('src/domain/minutosVoz.ts');
// The service now talks to native modules: they are swapped for inert ones (its behaviour is check:voz-en-vivo's job).
const { importarTs } = await import('./lib/importarTs.mjs');
const servicio = await importarTs('src/services/conversacionVoz.ts', {
  '@modules/wero-google-auth': 'export const iniciarSesionAutomatica = async () => null;',
  '@modules/wero-voz-audio': 'export const disponible = false;',
  'src/services/audio/nativo.ts': 'export const permisoMicrofono = async () => false;',
  'src/services/sesionVoz.ts': 'export const leerSesionVoz = async () => null; export const guardarSesionVoz = async () => {}; export const olvidarSesionVoz = async () => {};',
});

const DIC = Date.UTC(2026, 11, 15, 18);
const saldo = (plan, disponiblesSeg, reinicioEn = null) => ({ plan, usadosSeg: 0, disponiblesSeg, reinicioEn });

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

await prueba('config: gemini-live-1, 99 pesos, 120 min al mes, 5 min de prueba una sola vez, tope de las pruebas gratis 20 USD', () => {
  assert.equal(VOZ.modelo, 'gemini-live-1');
  assert.equal(VOZ.precioMensualMxn, 99);
  assert.equal(VOZ.minutosIncluidosMes, 120);
  assert.equal(VOZ.minutosPrueba, 5);
  assert.equal(VOZ.topePruebasUsd, 20);
  assert.equal('topeGastoUsd' in VOZ, false, 'el tope es solo de las pruebas gratis: no se llama tope de gasto');
  assert.match(leer('src/config/voz.ts'), /UNA SOLA VEZ/);
});

await prueba('al abrir: sin minutos se cierra; sin Worker no está disponible; con los dos queda lista', () => {
  assert.deepEqual(conv.estadoInicial(saldo('prueba', 0), true), { tipo: 'cerrada', motivo: 'sin_minutos' });
  assert.deepEqual(conv.estadoInicial(saldo('prueba', 0), false), { tipo: 'cerrada', motivo: 'sin_minutos' });
  assert.deepEqual(conv.estadoInicial(saldo('prueba', 300), false), { tipo: 'no_disponible' });
  assert.deepEqual(conv.estadoInicial(saldo('prueba', 300), true), { tipo: 'lista' });
});

await prueba('hablando, al acabarse los minutos se cierra; con minutos sigue', () => {
  assert.deepEqual(conv.trasDescontar({ tipo: 'hablando' }, saldo('prueba', 0)), { tipo: 'cerrada', motivo: 'sin_minutos' });
  assert.deepEqual(conv.trasDescontar({ tipo: 'hablando' }, saldo('prueba', 10)), { tipo: 'hablando' });
  assert.deepEqual(conv.trasDescontar({ tipo: 'lista' }, saldo('prueba', 0)), { tipo: 'lista' });
});

await prueba('minutos que quedan: minutos, segundos al final y «Sin minutos»', () => {
  assert.equal(conv.textoMinutos(saldo('prueba', 300)), 'Te quedan 5 minutos');
  assert.equal(conv.textoMinutos(saldo('prueba', 61)), 'Te quedan 1 minuto');
  assert.equal(conv.textoMinutos(saldo('prueba', 45)), 'Te quedan 45 s');
  assert.equal(conv.textoMinutos(saldo('prueba', 0)), 'Sin minutos');
  assert.equal(conv.textoMinutos(saldo('prueba', 17.03)), 'Te quedan 18 s', 'los segundos se enseñan enteros');
  assert.equal(conv.textoPlan(saldo('prueba', 300), VOZ), 'Prueba gratis de 5 minutos, una sola vez');
});

await prueba('el cierre: prueba gastada ofrece 99 pesos y 120 minutos; suscriptor dice cuándo vuelven', () => {
  const prueba = conv.textoCierre('sin_minutos', saldo('prueba', 0), VOZ, DIC);
  assert.match(prueba.cuerpo, /99 pesos al mes/);
  assert.match(prueba.cuerpo, /120 minutos/);
  const sus = conv.textoCierre('sin_minutos', saldo('suscrito', 0, min.proximoReinicio(DIC, VOZ)), VOZ, DIC);
  assert.match(sus.cuerpo, /vuelven el 1 de enero/);
  assert.match(conv.textoCierre('tope_global', saldo('prueba', 100), VOZ, DIC).cuerpo, /no se gastaron/);
});

await prueba('hay Worker de voz, por https; en un teléfono sin el módulo de audio no se abre sesión (no gasta minutos)', async () => {
  assert.match(VOZ.workerUrl, /^https:\/\/[a-z0-9.-]+\.workers\.dev$/);
  assert.equal(servicio.servicioConfigurado(), true);
  assert.deepEqual(await servicio.abrirConversacion(), { ok: false, error: 'no_disponible' });
});

await prueba('la pantalla: minutos, botón de hablar con área grande, cierre, y ningún número de negocio escrito a mano', () => {
  const p = leer('src/features/conversacion/screens/ConversacionVozScreen.tsx');
  assert.match(p, /textoMinutos\(saldo\)/);
  assert.match(p, /textoCierre\(/);
  assert.match(p, /accessibilityLabel=\{hablando \? 'Terminar la conversación' : 'Hablar con Wero'\}/);
  assert.ok(Number(p.match(/const BOTON_HABLAR = (\d+)/)?.[1]) >= 44, 'el botón de hablar es tocable');
  assert.doesNotMatch(p.replace(/BOTON_HABLAR = \d+/, ''), /\b(99|120|20)\b/, 'un número de negocio quedó escrito en la pantalla');
  const h = leer('src/features/conversacion/hooks/useConversacionVoz.ts');
  assert.match(h, /descontarMinutos\(/, 'lo hablado se descuenta de minutos_voz');
  assert.match(h, /VOZ\.descuentoCadaSegundos/);
});

console.log(`\ncheck:conversacion ${total} pruebas ok`);
