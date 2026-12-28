/**
 * Mounts real components of src/ in Node, compiled exactly as the release bundle (babel.config.js, React Compiler on),
 * on a tiny React: enough to draw a tree, keep state between renders and press what is pressable. For checks that
 * must prove behaviour ("tapping this plays that and does not choose the option") instead of reading the source.
 *
 * `stubs` replaces modules: a package name ('react-native') or a repo path ('src/services/audio.ts'). Whatever is
 * not stubbed is loaded for real from src/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, requerir } from './importarTs.mjs';

const babel = requerir('@babel/core');
const CALLER = { name: 'metro', platform: 'android', bundler: 'metro', supportsReactCompiler: true, isDev: false, isServer: false, supportsStaticESM: false };
const FRAGMENTO = Symbol('fragmento');
const CENTINELA = Symbol.for('react.memo_cache_sentinel');

/** A value that survives any style arithmetic or spread: tokens are irrelevant to behaviour. */
export const cualquiera = () =>
  new Proxy(() => {}, {
    get: (_, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'then' ? undefined : cualquiera()),
    apply: () => cualquiera(),
    ownKeys: () => [],
    getOwnPropertyDescriptor: () => undefined,
  });

/** Each file is compiled once per process: a check mounts the same screen in dozens of worlds. */
const compilados = new Map();
function compilar(archivo) {
  if (!compilados.has(archivo)) {
    const { code } = babel.transformSync(fs.readFileSync(archivo, 'utf8'), { filename: archivo, cwd: ROOT, root: ROOT, envName: 'production', caller: CALLER });
    compilados.set(archivo, code);
  }
  return compilados.get(archivo);
}

export function crearMundo(stubs = {}) {
  const modulos = new Map();
  const instancias = new Map();
  let actual = null;
  let sucio = false;

  const slot = (crear) => (actual.i in actual.slots ? actual.slots[actual.i++] : ((actual.slots[actual.i] = crear()), actual.slots[actual.i++]));
  const cambia = (a, b) => !a || !b || a.length !== b.length || a.some((x, k) => !Object.is(x, b[k]));
  const memo = (fn, deps) => {
    const s = slot(() => ({}));
    if (cambia(s.deps, deps)) Object.assign(s, { deps, v: fn() });
    return s.v;
  };
  const efecto = (fn, deps) => {
    const s = slot(() => ({}));
    const yo = actual;
    if (cambia(s.deps, deps)) yo.efectos.push(() => (s.limpiar?.(), (s.limpiar = fn()), (s.deps = deps)));
  };
  const estado = (inicial) => {
    const s = slot(() => ({ v: typeof inicial === 'function' ? inicial() : inicial }));
    s.set ??= (n) => {
      const v = typeof n === 'function' ? n(s.v) : n;
      if (!Object.is(v, s.v)) (s.v = v), (sucio = true);
    };
    return [s.v, s.set];
  };
  const React = {
    Fragment: FRAGMENTO,
    useState: estado,
    useReducer: (r, ini) => { const [v, set] = estado(ini); return [v, (a) => set((x) => r(x, a))]; },
    useEffect: efecto, useLayoutEffect: efecto, useInsertionEffect: efecto,
    useMemo: memo, useCallback: (fn, deps) => memo(() => fn, deps),
    useRef: (v) => slot(() => ({ current: v })),
    useEffectEvent: (fn) => fn,
    useContext: (c) => c.valor,
    useSyncExternalStore: (suscribir, foto) => { const s = slot(() => ({})); s.baja?.(); s.baja = suscribir(() => (sucio = true)); return foto(); },
    createContext: (valor) => { const c = { valor, contexto: true }; c.Provider = c; return c; },
    forwardRef: (fn) => (props) => fn(props, null),
    memo: (c) => c,
    createElement: (type, props, ...hijos) => ({ type, props: { ...props, ...(hijos.length ? { children: hijos.length === 1 ? hijos[0] : hijos } : {}) } }),
  };
  React.default = React;
  const jsx = (type, props, key) => ({ type, props: props ?? {}, key });
  const base = {
    react: React,
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: FRAGMENTO },
    'react/compiler-runtime': { c: (n) => (actual.caches[actual.c++] ??= new Array(n).fill(CENTINELA)) },
    'react-native': { View: 'View', Text: 'Text', Pressable: 'Pressable', ScrollView: 'ScrollView', FlatList: ({ data, renderItem, keyExtractor }) => (data ?? []).map((item, index) => ({ ...renderItem({ item, index }), key: keyExtractor ? keyExtractor(item, index) : index })), StyleSheet: { create: (x) => x, absoluteFill: {}, hairlineWidth: 1, flatten: (x) => x }, Platform: { OS: 'android', select: (o) => o.android ?? o.default }, AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) }, useWindowDimensions: () => ({ width: 360, height: 800 }) },
    // Un teléfono sin texto a voz: quien prueba la voz del teléfono pone la suya.
    'expo-speech': { getAvailableVoicesAsync: async () => [], speak() {}, stop: async () => {} },
    // Con conexión: quien prueba sin internet pone la suya.
    'expo-network': { getNetworkStateAsync: async () => ({ isConnected: true, isInternetReachable: true }), addNetworkStateListener: () => ({ remove() {} }), NetworkStateType: { WIFI: 'WIFI', CELLULAR: 'CELLULAR' } },
    'react-native-reanimated': (() => {
      const A = { View: 'View', Text: 'Text', ScrollView: 'ScrollView', createAnimatedComponent: (c) => c };
      const paso = (v) => v;
      return { default: A, __esModule: true, useSharedValue: (v) => ({ get: () => v, set() {}, value: v }), useAnimatedScrollHandler: () => () => {}, useFrameCallback: () => ({ setActive() {} }), useAnimatedProps: () => ({}), withRepeat: (v) => v, withSequence: (...v) => v.at(-1), cancelAnimation() {}, interpolate: (v) => v, interpolateColor: (v) => v, Extrapolation: { CLAMP: 'clamp' }, Easing: new Proxy({}, { get: () => () => (x) => x }), runOnJS: (f) => f, useAnimatedStyle: () => ({}), withTiming: paso, withSpring: paso, withDelay: (_, v) => v, withSequence: paso, cancelAnimation() {}, runOnJS: (f) => f, runOnUI: () => () => {}, useDerivedValue: () => ({ get: () => 0, value: 0 }) };
    })(),
  };

  function resolver(id, desde) {
    if (id in stubs) return { stub: stubs[id] };
    if (id in base) return { stub: base[id] };
    if (id.startsWith('@babel/runtime/')) return { stub: requerir(id) };
    if (!id.startsWith('.')) throw new Error(`${path.relative(ROOT, desde)} importa ${id}: dale un stub al montarlo`);
    const abs = path.resolve(path.dirname(desde), id);
    const archivo = [abs, `${abs}.tsx`, `${abs}.ts`, path.join(abs, 'index.ts')].find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
    if (archivo && /\.(png|webp|jpg)$/.test(archivo)) return { stub: 1 };
    if (!archivo) throw new Error(`no se pudo resolver ${id} desde ${path.relative(ROOT, desde)}`);
    const rel = path.relative(ROOT, archivo).split(path.sep).join('/');
    return rel in stubs ? { stub: stubs[rel] } : { archivo };
  }

  function cargar(archivo) {
    if (modulos.has(archivo)) return modulos.get(archivo).exports;
    const code = compilar(archivo);
    const mod = { exports: {} };
    modulos.set(archivo, mod);
    const req = (id) => { const r = resolver(id, archivo); return r.stub ?? cargar(r.archivo); };
    new Function('require', 'module', 'exports', code)(req, mod, mod.exports);
    return mod.exports;
  }

  function dibujar(el, ruta) {
    if (el === null || el === undefined || typeof el === 'boolean') return [];
    if (typeof el === 'string' || typeof el === 'number') return [{ texto: String(el) }];
    if (Array.isArray(el)) return el.flatMap((h, i) => dibujar(h, `${ruta}/${h?.key ?? i}`));
    const { type, props } = el;
    if (type === FRAGMENTO) return dibujar(props.children, `${ruta}/f`);
    // The tree is drawn depth first: the value holds while its children are drawn, then the outer one comes back.
    if (type?.contexto) {
      const previo = type.valor;
      type.valor = props.value;
      try { return dibujar(props.children, `${ruta}/c`); } finally { type.valor = previo; }
    }
    if (typeof type === 'string') return [{ type, props, hijos: dibujar(props.children, `${ruta}/${type}`) }];
    if (typeof type !== 'function') throw new Error(`tipo que el montador no conoce en ${ruta}`);
    const clave = `${ruta}/${type.name || 'anon'}`;
    const inst = instancias.get(clave) ?? { slots: [], caches: [], efectos: [] };
    instancias.set(clave, inst);
    const previa = actual;
    Object.assign(inst, { i: 0, c: 0 });
    actual = inst;
    let salida;
    try { salida = type(props); } finally { actual = previa; }
    const arbol = dibujar(salida, clave);
    inst.efectos.splice(0).forEach((e) => e());
    return arbol;
  }

  /** Draws until it settles (a state change during effects draws again). Returns the host tree. */
  function montar(elemento) {
    let arbol;
    for (let vuelta = 0; vuelta < 25; vuelta++) {
      sucio = false;
      arbol = dibujar(elemento, 'raiz');
      if (!sucio) return arbol;
    }
    throw new Error('el árbol no se asienta: un estado cambia en cada dibujado');
  }

  const aplanar = (nodos) => nodos.flatMap((n) => (n.hijos ? [n, ...aplanar(n.hijos)] : [n]));
  const textoDe = (n) => (n.texto ?? aplanar(n.hijos ?? []).map((h) => h.texto ?? '').join(''));
  return { cargar: (rel) => cargar(path.join(ROOT, rel)), jsx, montar, aplanar, textoDe, sucio: () => sucio };
}
