/**
 * check:medio-vivo — a media file that arrives late must light up what was drawn without it.
 *
 * Since phase 2 most audio and images come from R2 on demand, so a component is usually drawn BEFORE its file is on
 * the phone. Three things kept it dark for the whole session (23 dic): the React Compiler caching `hayArchivo(path)`
 * by `path`, components asking without subscribing, and a failed download remembered as "does not exist" forever.
 *
 * By behaviour, not by reading the code:
 *  A. `useHayMedio`, compiled with the real babel config (React Compiler on), run twice on a tiny hook runtime.
 *  B. The real `services/media.ts` and `services/cuenta/consentimiento.ts` with a fake disk, network and clock.
 *  C. One structural rule: outside src/services nobody asks for availability during render except through the store.
 *
 *   npm run check:medio-vivo
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, cacheDe, importarTs, requerir } from './lib/importarTs.mjs';

const babel = requerir('@babel/core');
const parser = requerir('@babel/parser');
const traverse = requerir('@babel/traverse').default;

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

/* ── A. The hook, as the release bundle runs it ── */

const CALLER = { name: 'metro', platform: 'android', bundler: 'metro', supportsReactCompiler: true, isDev: false, isServer: false, supportsStaticESM: false };
const HOOK = path.join(ROOT, 'src/shared/hooks/useHayMedio.ts');
const { code: hookCompilado } = babel.transformSync(fs.readFileSync(HOOK, 'utf8'), {
  filename: HOOK, cwd: ROOT, root: ROOT, envName: 'production', caller: CALLER,
});

/** A store shaped like services/media: what is on the phone, who listens, and a version that moves on every arrival. */
function tiendaFalsa() {
  const t = { locales: new Set(), oyentes: new Set(), version: 0 };
  t.modulo = {
    hayArchivo: (p) => p !== null && t.locales.has(p),
    estaLocal: (p) => p !== null && t.locales.has(p),
    suscribir: (o) => (t.oyentes.add(o), () => t.oyentes.delete(o)),
    versionMedios: () => t.version,
  };
  t.llega = (ruta) => {
    t.locales.add(ruta);
    t.version += 1;
    [...t.oyentes].forEach((o) => o());
  };
  return t;
}

/** One mounted hook: state, memo caches and effects survive between renders, as in React. */
function montar(tienda) {
  const inst = { slots: [], caches: [], i: 0, c: 0, sucia: false, efectos: [] };
  const slot = (crear) => (inst.i in inst.slots ? inst.slots[inst.i++] : (inst.slots[inst.i] = crear(), inst.slots[inst.i++]));
  const cambia = (a, b) => !a || !b || a.length !== b.length || a.some((x, k) => !Object.is(x, b[k]));
  const memo = (fn, deps) => {
    const s = slot(() => ({ deps: undefined, v: undefined }));
    if (cambia(s.deps, deps)) Object.assign(s, { deps, v: fn() });
    return s.v;
  };
  const efecto = (fn, deps) => {
    const s = slot(() => ({ deps: undefined, limpiar: undefined }));
    if (cambia(s.deps, deps)) inst.efectos.push(() => (s.limpiar?.(), (s.limpiar = fn()), (s.deps = deps)));
  };
  const estado = (inicial) => {
    const s = slot(() => ({ v: typeof inicial === 'function' ? inicial() : inicial }));
    s.set ??= (n) => {
      const v = typeof n === 'function' ? n(s.v) : n;
      if (!Object.is(v, s.v)) Object.assign(s, { v }), (inst.sucia = true);
    };
    return [s.v, s.set];
  };
  const react = {
    useSyncExternalStore: (suscribir, foto) => {
      const s = slot(() => ({ baja: null }));
      s.baja?.();
      s.baja = suscribir(() => (inst.sucia = true));
      return foto();
    },
    useState: estado,
    useReducer: (r, ini) => { const [v, set] = estado(ini); return [v, (a) => set((x) => r(x, a))]; },
    useEffect: efecto, useLayoutEffect: efecto, useInsertionEffect: efecto,
    useMemo: memo, useCallback: (fn, deps) => memo(() => fn, deps), useRef: (v) => slot(() => ({ current: v })),
  };
  react.default = react;
  const centinela = Symbol.for('react.memo_cache_sentinel');
  const runtime = { c: (n) => (inst.caches[inst.c++] ??= new Array(n).fill(centinela)) };
  const req = (id) => {
    if (id === 'react') return react;
    if (id === 'react/compiler-runtime') return runtime;
    if (/services\/media$/.test(id)) return tienda.modulo;
    if (id.startsWith('@babel/runtime/')) return requerir(id);
    throw new Error(`useHayMedio importa ${id}: el check no lo conoce`);
  };
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', hookCompilado)(req, mod, mod.exports);
  const dibujar = (ruta) => {
    let out;
    for (let vuelta = 0; vuelta < 20; vuelta++) {
      Object.assign(inst, { i: 0, c: 0, sucia: false });
      out = mod.exports.useHayMedio(ruta);
      inst.efectos.splice(0).forEach((e) => e());
      if (!inst.sucia) break;
    }
    return out;
  };
  return { dibujar, pideDibujar: () => inst.sucia };
}

console.log('A. el hook compilado con el React Compiler');

await prueba('lo que no estaba al primer dibujado se enciende al llegar, sin cambiar de ruta', () => {
  const t = tiendaFalsa();
  const h = montar(t);
  assert.equal(h.dibujar('aud/1.mp3'), false);
  assert.equal(h.dibujar('aud/1.mp3'), false, 'mientras no llega sigue apagado');
  t.llega('aud/1.mp3');
  assert.equal(h.pideDibujar(), true, 'nadie le avisó al componente que llegó un medio');
  assert.equal(h.dibujar('aud/1.mp3'), true, 'el componente se redibujó y sigue con el «no hay» del primer dibujado');
});

await prueba('la llegada de otro archivo no lo enciende', () => {
  const t = tiendaFalsa();
  const h = montar(t);
  assert.equal(h.dibujar('aud/1.mp3'), false);
  t.llega('aud/2.mp3');
  assert.equal(h.dibujar('aud/1.mp3'), false);
});

await prueba('al cambiar de frase responde por la nueva; sin ruta, no hay', () => {
  const t = tiendaFalsa();
  t.llega('aud/2.mp3');
  const h = montar(t);
  assert.equal(h.dibujar('aud/1.mp3'), false);
  assert.equal(h.dibujar('aud/2.mp3'), true);
  assert.equal(h.dibujar('aud/1.mp3'), false);
  assert.equal(h.dibujar(null), false);
});

/* ── B. The real media service ── */

const MIN = 60_000;
async function mundo({ consentimiento = true, red = 'WIFI' } = {}) {
  const g = (globalThis.__medio = {
    disco: new Set(), pedidas: [], fin: () => 'ok', red, oyenteRed: null, guardado: new Map(), ahora: 1_000_000, relojes: [],
  });
  globalThis.__DEV__ = false;
  const [media, permisos] = await cargarServicios();
  if (consentimiento) await permisos.guardar('descargas', true);
  const avisos = { n: 0 };
  media.suscribir(() => (avisos.n += 1));
  /** Lets every pending promise settle (the fake clock never moves by itself). */
  const asentar = async () => { for (let k = 0; k < 25; k++) await new Promise((r) => setImmediate(r)); };
  const pasar = async (ms) => {
    g.ahora += ms;
    for (const r of g.relojes.splice(0)) (r.cuando <= g.ahora ? r.fn() : g.relojes.push(r));
    await asentar();
  };
  return { g, media, permisos, avisos, asentar, pasar };
}

const relojReal = { setTimeout: globalThis.setTimeout, now: Date.now };
globalThis.setTimeout = (fn, ms = 0) => {
  const g = globalThis.__medio;
  const r = { fn, cuando: g.ahora + ms };
  g.relojes.push(r);
  return r;
};
Date.now = () => globalThis.__medio?.ahora ?? relojReal.now();

let mundos = 0;
async function cargarServicios() {
  const stubs = {
    'expo-file-system': `const g = globalThis.__medio;
      const uri = (partes) => partes.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
      export class Directory { constructor(...p) { this.uri = uri(p); } }
      export class File {
        constructor(...p) { this.uri = uri(p); }
        get exists() { return g.disco.has(this.uri); }
        get size() { return 10; }
        async move(dest) { g.disco.delete(this.uri); g.disco.add(dest.uri); }
        delete() { g.disco.delete(this.uri); }
      }
      export const Paths = { document: 'doc' };`,
    'expo-asset': 'export const Asset = { fromModule: () => ({ uri: "apk" }) };',
    'expo-network': `const g = globalThis.__medio;
      export const NetworkStateType = { WIFI: 'WIFI', ETHERNET: 'ETHERNET', CELLULAR: 'CELLULAR' };
      export const addNetworkStateListener = (o) => { g.oyenteRed = o; };
      export const getNetworkStateAsync = async () => ({ type: g.red });`,
    '@react-native-async-storage/async-storage': `const g = globalThis.__medio;
      export default {
        getItem: async (k) => g.guardado.get(k) ?? null,
        setItem: async (k, v) => { g.guardado.set(k, v); },
        multiRemove: async (ks) => ks.forEach((k) => g.guardado.delete(k)),
      };`,
    'src/assets/bundled.ts': 'export const PACKS_INCLUIDOS = []; export const bundledModule = () => null; export const BUNDLED_COUNT = 0; export const isBundled = () => false;',
    'src/data/repos/medios.ts': 'export const registrarMedio = async () => {}; export const registrarMedios = async () => {}; export const olvidarMedios = async () => {}; export const rutasDescargadas = async () => [];',
    'src/services/bajarMedio.ts': `const g = globalThis.__medio;
      export const concurrenciaPermitida = () => 3;
      export const bajarConReintentos = async (url, parte) => {
        g.pedidas.push(url);
        const fin = g.fin(url);
        if (fin === 'ok') g.disco.add(parte.uri);
        return fin;
      };`,
  };
  // A fresh copy of every module per world (modules are cached by content, so each stub carries the world's number),
  // and one shared cache: the test saves consent through the very module instance media listens to.
  mundos += 1;
  const cache = cacheDe(Object.fromEntries(Object.entries(stubs).map(([k, js]) => [k, `${js}\n// mundo ${mundos}`])));
  return [await importarTs('src/services/media.ts', cache), await importarTs('src/services/cuenta/consentimiento.ts', cache)];
}

console.log('\nB. el servicio de medios, con red, disco y reloj simulados');

const R = 'aud/frases/7_en.mp3';

await prueba('una descarga que falla por red se reintenta sola al pasar la espera, y entonces sí enciende', async () => {
  const { g, media, avisos, asentar, pasar } = await mundo();
  g.fin = () => 'red';
  assert.equal(media.hayArchivo(R), false);
  await asentar();
  assert.equal(g.pedidas.length, 1);
  for (let k = 0; k < 50; k++) media.hayArchivo(R);
  await asentar();
  assert.equal(g.pedidas.length, 1, 'cada dibujado volvió a pedir el archivo a la red');
  g.fin = () => 'ok';
  const antes = avisos.n;
  await pasar(MIN + 1);
  assert.ok(avisos.n > antes, 'pasó la espera y nadie avisó: lo que está en pantalla nunca vuelve a preguntar');
  media.hayArchivo(R);
  await asentar();
  assert.equal(g.pedidas.length, 2, 'no se reintentó la descarga');
  assert.equal(media.hayArchivo(R), true, 'el archivo ya bajó y se sigue respondiendo «no hay»');
});

await prueba('un 429 agotado y un 404 tampoco quedan como «no existe» para toda la sesión', async () => {
  for (const fin of ['lento', 'no_existe']) {
    const { g, media, asentar, pasar } = await mundo();
    g.fin = () => fin;
    media.hayArchivo(R);
    await asentar();
    for (let k = 0; k < 20; k++) media.hayArchivo(R);
    await asentar();
    assert.equal(g.pedidas.length, 1, `tras un fallo «${fin}» cada dibujado volvió a pedir el archivo`);
    g.fin = () => 'ok';
    await pasar(MIN + 1);
    media.hayArchivo(R);
    await asentar();
    assert.equal(media.hayArchivo(R), true, `tras un fallo «${fin}» nunca se volvió a pedir`);
  }
});

await prueba('sin permiso no se pide nada a la red; al aceptar las descargas, lo que ya estaba dibujado se pide y enciende', async () => {
  const { g, media, permisos, avisos, asentar } = await mundo({ consentimiento: false });
  assert.equal(media.hayArchivo(R), false);
  await asentar();
  for (let k = 0; k < 20; k++) media.hayArchivo(R);
  await asentar();
  assert.equal(g.pedidas.length, 0, 'se pidió un medio a la red sin el permiso de descargas');
  const antes = avisos.n;
  await permisos.guardar('descargas', true);
  await asentar();
  assert.ok(avisos.n > antes, 'aceptar el permiso no avisó a lo que está en pantalla');
  media.hayArchivo(R);
  await asentar();
  assert.equal(g.pedidas.length, 1, 'tras aceptar, lo que se dibujó antes del sí no se volvió a pedir');
  assert.equal(media.hayArchivo(R), true);
});

await prueba('decir «Ahora no» no pide nada ni reabre la espera', async () => {
  const { g, media, permisos, asentar } = await mundo({ consentimiento: false });
  media.hayArchivo(R);
  await asentar();
  await permisos.guardar('descargas', false);
  await asentar();
  media.hayArchivo(R);
  await asentar();
  assert.equal(g.pedidas.length, 0);
});

await prueba('con «Solo con wifi» y datos móviles espera; al llegar el wifi se pide y enciende', async () => {
  const { g, media, asentar } = await mundo({ red: 'CELLULAR' });
  media.hayArchivo(R);
  await asentar();
  for (let k = 0; k < 20; k++) media.hayArchivo(R);
  await asentar();
  assert.equal(g.pedidas.length, 0, 'bajó con datos móviles');
  g.oyenteRed({ type: 'WIFI' });
  media.hayArchivo(R);
  await asentar();
  assert.equal(media.hayArchivo(R), true, 'llegó el wifi y lo que esperaba no se volvió a pedir');
});

await prueba('lo que baja bien avisa y queda encendido sin más peticiones', async () => {
  const { g, media, avisos, asentar } = await mundo();
  media.hayArchivo(R);
  await asentar();
  assert.equal(avisos.n >= 1, true);
  for (let k = 0; k < 20; k++) assert.equal(media.hayArchivo(R), true);
  assert.equal(g.pedidas.length, 1);
});

/* ── C. Nobody asks during render behind the store's back ── */

console.log('\nC. fuera de src/services nadie pregunta por un medio a espaldas de la tienda');

const PREGUNTAS = new Set(['hayArchivo', 'estaLocal']);
function archivos(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) return archivos(p);
    return /\.tsx?$/.test(f.name) && !f.name.endsWith('.d.ts') ? [p] : [];
  });
}

/** Calls to hayArchivo/estaLocal of services/media that run while drawing and are not the store's snapshot. */
function preguntasSueltas(file) {
  const fuente = fs.readFileSync(file, 'utf8');
  if (!/services\/media/.test(fuente)) return [];
  const ast = parser.parse(fuente, { sourceType: 'module', plugins: ['typescript', 'jsx'] });
  const directos = new Set();
  const espacios = new Set();
  const out = [];
  traverse(ast, {
    ImportDeclaration({ node }) {
      if (!/services\/media$/.test(node.source.value)) return;
      for (const s of node.specifiers) {
        if (s.type === 'ImportSpecifier') {
          if (PREGUNTAS.has(s.imported.name ?? s.imported.value)) directos.add(s.local.name);
        } else espacios.add(s.local.name);
      }
    },
  });
  traverse(ast, {
    CallExpression(p) {
      const c = p.node.callee;
      const esPregunta =
        (c.type === 'Identifier' && directos.has(c.name) && p.scope.getBinding(c.name)?.kind === 'module') ||
        (c.type === 'MemberExpression' && c.object.type === 'Identifier' && espacios.has(c.object.name) && PREGUNTAS.has(c.property.name));
      if (!esPregunta) return;
      const fn = p.getFunctionParent();
      const esFotoDeTienda =
        fn?.parentPath.isCallExpression() &&
        fn.parentPath.node.callee.name === 'useSyncExternalStore' &&
        fn.parentPath.node.arguments.indexOf(fn.node) >= 1;
      // An async function never is a render: its answer is read when it is asked (a tap, an effect).
      if (esFotoDeTienda || fn?.node.async) return;
      out.push(`${path.relative(ROOT, file).replaceAll('\\', '/')}:${p.node.loc.start.line}`);
    },
  });
  return out;
}

await prueba('las pantallas y componentes preguntan con useHayMedio, nunca con hayArchivo/estaLocal sueltos', () => {
  const sueltas = archivos(path.join(ROOT, 'src'))
    // The hook itself is free to ask however it likes: part A runs it.
    .filter((f) => !f.includes(`${path.sep}src${path.sep}services${path.sep}`) && f !== HOOK)
    .flatMap(preguntasSueltas);
  assert.deepEqual(sueltas, [], 'preguntan por un medio sin suscribirse (el React Compiler congela la respuesta)');
});

Object.assign(globalThis, { setTimeout: relojReal.setTimeout });
Date.now = relojReal.now;
console.log(`\ncheck:medio-vivo ${total} pruebas ok`);
