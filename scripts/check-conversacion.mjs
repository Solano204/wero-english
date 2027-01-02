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
import { crearMundo, cualquiera } from './lib/montar.mjs';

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

await prueba('config: gemini-live-1, los tres planes (199, 349 y 499 pesos), 5 min de prueba una sola vez, tope de las pruebas gratis 50 USD', () => {
  assert.equal(VOZ.modelo, 'gemini-live-1');
  assert.deepEqual(VOZ.planes.map((p) => [p.nombre, p.precioMxn, p.minutosMes]), [['Básico', 199, 120], ['Plus', 349, 210], ['Pro', 499, 300]]);
  assert.equal('precioMensualMxn' in VOZ, false, 'quedó el precio viejo de un solo plan');
  assert.equal(VOZ.minutosIncluidosMes, 120);
  assert.equal(VOZ.minutosPrueba, 5);
  assert.equal(VOZ.topePruebasUsd, 50);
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
  assert.equal(conv.textoPlan(saldo('prueba', 300), VOZ), 'Prueba gratis, una sola vez: 5 min de plática libre y 5 de palabra');
});

await prueba('el cierre: prueba gastada ofrece planes desde $199 y 120 minutos; suscriptor dice cuándo vuelven', () => {
  const prueba = conv.textoCierre('sin_minutos', saldo('prueba', 0), VOZ, DIC);
  assert.deepEqual(prueba.oferta, { precio: 'Planes desde $199', minutos: '120 minutos al mes' });
  assert.equal(prueba.linea, 'Sin minutos');
  const sus = conv.textoCierre('sin_minutos', saldo('suscrito', 0, min.proximoReinicio(DIC, VOZ)), VOZ, DIC);
  assert.match(sus.cuerpo, /vuelven el 1 de enero/);
  const tope = conv.textoCierre('tope_global', saldo('prueba', 100), VOZ, DIC);
  assert.match(tope.cuerpo, /no se gastaron/);
  assert.doesNotMatch(tope.linea, /minutos/i, 'le quedan minutos: la línea no puede decir que no');
  assert.deepEqual([sus.oferta, tope.oferta], [null, null], 'solo se ofrecen planes a quien gastó su prueba');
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
  assert.doesNotMatch(p.replace(/BOTON_HABLAR = \d+/, ''), /\b(99|120|20|199|349|499|210|300)\b/, 'un número de negocio quedó escrito en la pantalla');
  const h = leer('src/features/conversacion/hooks/useConversacionVoz.ts');
  assert.match(h, /descontarMinutos\(/, 'lo hablado se descuenta de minutos_voz');
  assert.match(h, /VOZ\.descuentoCadaSegundos/);
});

const fuentes = (dir) => fs.readdirSync(path.join(ROOT, dir), { recursive: true }).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join(dir, f).split(path.sep).join('/'));
await prueba('los precios viven en un solo lugar: fuera de config/voz.ts ningún archivo de src los tiene escritos', () => {
  const conPrecio = fuentes('src').filter((f) => f !== 'src/config/voz.ts' && /\$(199|349|499)\b|\b(199|349|499) pesos/.test(leer(f)));
  assert.deepEqual(conPrecio, []);
  for (const f of ['src/features/planes/screens/PlanesScreen.tsx', 'src/features/conversacion/components/CierreVoz.tsx']) assert.doesNotMatch(leer(f), /\b(99|199|349|499|120|210|300)\b/, f);
});

/** Mounts one real component; what is pressed is what a person would press. */
function monta(archivo, nombre, props) {
  const idas = [];
  const mundo = crearMundo({
    'src/theme/index.ts': new Proxy({}, { get: () => cualquiera() }),
    '@react-navigation/native': { useNavigation: () => ({ goBack: () => idas.push('atras'), navigate: (a) => idas.push(a) }) },
    // What it does with payments on is check:cobros' job; here it is as it ships, with nothing to buy.
    'src/features/planes/hooks/useCobros.ts': { useCobros: () => ({ precios: {}, miPlan: null, ocupado: false, aviso: null }) },
    'src/shared/ui/index.ts': {
      Button: ({ label, onPress, disabled }) => mundo.jsx('Pressable', { accessibilityLabel: label, disabled: disabled === true, onPress, children: mundo.jsx('Text', { children: label }) }),
      Presionable: ({ children, ...p }) => mundo.jsx('Pressable', { ...p, children }),
      Icon: (p) => mundo.jsx('Icon', p),
      Header: ({ title }) => mundo.jsx('Text', { children: title }),
      Screen: ({ children, footer }) => mundo.jsx('Screen', { children: [children, footer] }),
    },
  });
  const Pieza = mundo.cargar(archivo)[nombre];
  const arbol = () => mundo.aplanar(mundo.montar(mundo.jsx(Pieza, props)));
  const boton = (etiqueta) => arbol().find((n) => n.type === 'Pressable' && n.props.accessibilityLabel.startsWith(etiqueta));
  return { idas, boton, textos: () => arbol().filter((n) => n.texto).map((n) => n.texto), radios: () => arbol().filter((n) => n.props?.accessibilityRole === 'radio') };
}
const CIERRE = 'src/features/conversacion/components/CierreVoz.tsx';

await prueba('el aviso sin minutos: precio, «Ver planes» y resumen; con la equis queda la línea «Sin minutos · Ver planes»', () => {
  const idas = [];
  const p = monta(CIERRE, 'CierreVoz', { texto: conv.textoCierre('sin_minutos', saldo('prueba', 0), VOZ, DIC), onPlanes: () => idas.push('planes'), onResumen: () => idas.push('resumen') });
  for (const t of ['Se acabó tu prueba gratis', 'Planes desde $199', '120 minutos al mes']) assert.ok(p.textos().includes(t), `falta «${t}»`);
  p.boton('Ver planes').props.onPress();
  p.boton('Ver mi resumen').props.onPress();
  p.boton('Cerrar el aviso').props.onPress();
  assert.equal(p.textos().join(''), 'Sin minutos · Ver planes');
  p.boton('Sin minutos. Ver planes').props.onPress();
  assert.deepEqual(idas, ['planes', 'resumen', 'planes']);
  // While the service rests there is nothing to sell, open or shrunk.
  const tope = monta(CIERRE, 'CierreVoz', { texto: conv.textoCierre('tope_global', saldo('prueba', 100), VOZ, DIC), onPlanes: () => {} });
  assert.equal(tope.boton('Ver planes'), undefined);
  tope.boton('Cerrar el aviso').props.onPress();
  assert.equal(tope.textos().join(''), 'Wero descansa por hoy');
});

await prueba('la pantalla: el aviso va abajo de la conversación y «Ver planes» abre Planes', () => {
  const p = leer('src/features/conversacion/screens/ConversacionVozScreen.tsx');
  assert.ok(p.indexOf('<CierreVoz') > p.indexOf('<LoDicho'), 'el aviso tapa o empuja la conversación desde arriba');
  assert.match(p, /onPlanes=\{\(\) => nav\.navigate\('Planes'\)\}/);
  assert.match(leer('src/app/navegacion/RootNavigator.tsx'), /name="Planes"/);
});

await prueba('Planes: los tres con su precio, Plus elegido y recomendado, se puede elegir otro, y comprar está apagado', () => {
  const p = monta('src/features/planes/screens/PlanesScreen.tsx', 'PlanesScreen', {});
  const t = p.textos();
  for (const x of ['Básico', '$199', '120 minutos al mes · unos 4 al día', 'Plus', '$349', '210 minutos al mes · unos 7 al día', 'Pro', '$499', '300 minutos al mes · unos 10 al día']) assert.ok(t.includes(x), `falta «${x}»`);
  assert.equal(t.filter((x) => x === 'Recomendado').length, 1);
  const elegidos = () => p.radios().map((r) => r.props.accessibilityState.checked);
  assert.deepEqual(elegidos(), [false, true, false]);
  p.radios()[2].props.onPress();
  assert.deepEqual(elegidos(), [false, false, true]);
  assert.equal(p.boton('Muy pronto').props.disabled, true, 'el botón de comprar quedó prendido');
  assert.ok(t.join(' ').includes('con anuncios'), 'con anuncios encendidos, Planes debe decirlo');
});

console.log(`\ncheck:conversacion ${total} pruebas ok`);
