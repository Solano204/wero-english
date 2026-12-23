/**
 * Marca cualquier pantalla que cargue datos y no use el sistema de esqueletos.
 *
 * Una pantalla "carga datos" si:
 *   1. usa useCarga(), o
 *   2. lee de la base por su cuenta: importa de '@/data/...' una función de
 *      lectura (get*, leer*, cargar*, buscar*, listar*, obtener*, contar*) y
 *      la llama dentro de un efecto o con await/then.
 *
 * Y "usa esqueleto" si referencia <Carga, ProveedorEsqueleto, SkeletonLista,
 * un esqueleto a la medida (Esqueleto*) o mira `.demora` para pintar el suyo.
 * Las que caen en (2) sin esqueleto se quedan en blanco mientras leen.
 *
 * Una pantalla que lee de la base sin que se vea mientras tanto (Boot corre
 * bajo el splash) se declara en SIN_PANTALLA_DE_CARGA con la razón, en vez de
 * que el script mienta.
 *
 * Cada pantalla se lee junto con lo que es suyo (sus hooks y su logic, ver lib/pantallas.mjs): la carga
 * puede vivir en el hook de la feature.
 *
 * Análisis estático de texto, igual que check-imports.mjs: no ejecuta nada.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fuenteDePantalla, pantallas } from './lib/pantallas.mjs';

const ROOT = process.cwd();

const MARCAS_ESQUELETO = [
  '<Carga', // el componente base ya trae esqueleto y fundido cruzado
  'ProveedorEsqueleto',
  'SkeletonLista',
  '<Esqueleto', // esqueletos a la medida (EsqueletoNiveles…)
  '.demora',
];

/** Leen de la base sin que nadie las vea esperar. Cada una con su razón. */
const SIN_PANTALLA_DE_CARGA = new Map([
  ['src/app/arranque/BootScreen.tsx', 'corre bajo el splash: src/app/App.tsx no lo esconde hasta que el arranque termina'],
]);

const LECTURA = /^(get|leer|cargar|buscar|listar|obtener|contar)[A-Z]/;

function leeDeLaBase(src) {
  const nombres = [];
  const re = /import\s*\{([^}]*)\}\s*from\s*['"]@\/(?:db|data)\/[^'"]+['"]/g;
  let m;
  while ((m = re.exec(src))) {
    for (const parte of m[1].split(',')) {
      const nombre = parte.trim().replace(/^type\s+/, '').split(/\s+as\s+/).pop();
      if (nombre && LECTURA.test(nombre) && !parte.trim().startsWith('type ')) nombres.push(nombre);
    }
  }
  if (nombres.length === 0) return [];
  const asincrono = /\buse(Effect|FocusEffect|LayoutEffect)\s*\(|\bawait\b|\.then\(/.test(src);
  if (!asincrono) return [];
  return nombres.filter((n) => new RegExp(`\\b${n}\\s*\\(`).test(src));
}

const archivos = pantallas(ROOT);
const faltantes = [];
let conCarga = 0;
let porSuCuenta = 0;

for (const f of archivos) {
  const rel = path.relative(ROOT, f).split(path.sep).join('/');
  const src = fuenteDePantalla(f, ROOT);
  const usaCarga = /\buseCarga\s*\(/.test(src);
  const lecturas = leeDeLaBase(src);
  if (!usaCarga && lecturas.length === 0) continue; // no carga datos: no aplica
  if (usaCarga) conCarga++;
  else porSuCuenta++;
  if (SIN_PANTALLA_DE_CARGA.has(rel)) continue;
  const tieneEsqueleto = MARCAS_ESQUELETO.some((m) => src.includes(m));
  if (!tieneEsqueleto) {
    faltantes.push(usaCarga ? rel : `${rel} (lee ${lecturas.join(', ')} sin useCarga)`);
  }
}

console.log(`pantallas con useCarga: ${conCarga}`);
console.log(`pantallas que leen de la base por su cuenta: ${porSuCuenta}`);
console.log(`declaradas sin pantalla de carga: ${SIN_PANTALLA_DE_CARGA.size}`);
console.log(`sin esqueleto: ${faltantes.length}`);
for (const f of faltantes) console.log(`  ${f}`);

/* ---------- el esqueleto se va cuando llegan los datos ---------- */

const quedan = [...(await esqueletoSeVaConCarga()), ...esqueletoSeVaConDemora(), ...esqueletosPropiosCondicionados()];
console.log(`\nel esqueleto se va al llegar los datos: ${quedan.length === 0 ? 'sí' : 'NO'}`);
for (const q of quedan) console.log(`  ${q}`);

process.exit(faltantes.length === 0 && quedan.length === 0 ? 0 : 1);

/**
 * Runs the real Carga.tsx (with the real Skeleton.tsx and Hueso.tsx) against minimal fakes of React, react-native,
 * reanimated and expo-linear-gradient, expands the whole tree and lists every component that rendered.
 */
async function esqueletoSeVaConCarga() {
  const ts = createRequire(path.join(ROOT, 'package.json'))('typescript');
  const dataUrl = (js) => `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`;
  globalThis.__arbol = { contexto: new Map() };

  const FAKES = {
    react: `
      const g = globalThis.__arbol;
      export const Fragment = 'Fragment';
      export function createElement(type, props, ...children) {
        return { type, props: { ...(props ?? {}), children: children.length <= 1 ? children[0] : children } };
      }
      export function createContext(valor) {
        const ctx = { valor };
        ctx.Provider = Object.assign((p) => p.children, { __contexto: ctx });
        return ctx;
      }
      export const useContext = (ctx) => (g.contexto.has(ctx) ? g.contexto.get(ctx) : ctx.valor);
      export const useEffect = () => {};
      export const useLayoutEffect = () => {};
      export const useState = (v) => [typeof v === 'function' ? v() : v, () => {}];
      export const useRef = (v) => ({ current: v });
      export const useCallback = (f) => f;
      export const useMemo = (f) => f();
      export default { createElement, createContext, Fragment };`,
    'react-native': `
      export const View = 'View', Text = 'Text';
      export const StyleSheet = { create: (s) => s, absoluteFill: {} };`,
    'react-native-reanimated': `
      export default { View: 'Animated.View', createAnimatedComponent: (c) => c };
      export const useSharedValue = (v) => ({ get: () => v, set: () => {} });
      export const useAnimatedStyle = () => ({});
      export const withRepeat = () => 0, withTiming = () => 0, cancelAnimation = () => {};`,
    'expo-linear-gradient': `export const LinearGradient = 'LinearGradient';`,
  };
  // Modules that only feed values or leaf UI into the skeleton path: stubbed, not run.
  const STUBS = {
    'src/theme/index.ts': `
      const valor = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 1 : valor), apply: () => ({ animacion: true }) });
      export const aparecer = () => ({ animacion: 'entrar' }), desaparecer = () => ({ animacion: 'salir' });
      export const brilloEsqueleto = [], color = valor, font = valor, layout = valor, motionCiclo = valor, motionEasing = valor, radius = valor, space = valor;`,
    'src/shared/ui/EmptyState.tsx': `export function EmptyState() { return null; }`,
    'src/shared/ui/fx/useSenalActiva.ts': `export const useSenalActiva = () => ({ activo: true, reducido: false });`,
  };

  const cache = new Map();
  const resolver = (spec, desde) => {
    const base = spec.startsWith('@/') ? path.join(ROOT, 'src', spec.slice(2)) : path.resolve(path.dirname(desde), spec);
    for (const c of ['.ts', '.tsx', '/index.ts', '/index.tsx'].map((e) => base + e)) if (existsSync(c)) return c;
    throw new Error(`no se pudo resolver ${spec} desde ${path.relative(ROOT, desde)}`);
  };
  const cargar = (archivo) => {
    const relativo = path.relative(ROOT, archivo).split(path.sep).join('/');
    if (STUBS[relativo]) return dataUrl(STUBS[relativo]);
    if (cache.has(archivo)) return cache.get(archivo);
    const js = ts
      .transpileModule(readFileSync(archivo, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
        fileName: archivo,
      })
      .outputText.replace(/(from\s+|import\()\s*(["'])([^"']+)\2/g, (_, pre, q, spec) => {
        if (FAKES[spec]) return `${pre}"${dataUrl(FAKES[spec])}"`;
        if (!spec.startsWith('.') && !spec.startsWith('@/')) throw new Error(`${relativo} importa ${spec}: sin fake`);
        return `${pre}"${cargar(resolver(spec, archivo))}"`;
      });
    cache.set(archivo, dataUrl(js));
    return cache.get(archivo);
  };

  const React = await import(dataUrl(FAKES.react));
  const { Carga } = await import(cargar(path.join(ROOT, 'src/shared/ui/Carga.tsx')));
  const { HuesoTarjeta } = await import(cargar(path.join(ROOT, 'src/shared/ui/esqueleto/Hueso.tsx')));

  const montados = (nodo, out = []) => {
    if (Array.isArray(nodo)) nodo.forEach((n) => montados(n, out));
    else if (nodo && typeof nodo === 'object' && 'type' in nodo) {
      const { type, props } = nodo;
      if (typeof type === 'function') {
        out.push(type.name || 'anónimo');
        const ctx = type.__contexto;
        const antes = ctx && globalThis.__arbol.contexto.get(ctx);
        if (ctx) globalThis.__arbol.contexto.set(ctx, props.value);
        montados(type(props), out);
        if (ctx) globalThis.__arbol.contexto.set(ctx, antes);
      } else montados(props.children, out);
    }
    return out;
  };
  const HUESOS = /^(Hueso\w*|ProveedorEsqueleto|SkeletonLista|Bloque)$/;
  const carga = (estado, demora) => ({ estado, demora, datos: { ok: 1 }, error: null, huboEsqueleto: demora, reintentar() {}, refrescar: async () => {} });
  const Contenido = () => null;
  const arbol = (estado, demora, esqueleto) =>
    montados(React.createElement(Carga, { carga: carga(estado, demora), esqueleto, vacio: React.createElement(Contenido) }, () => React.createElement(Contenido)));

  const fallas = [];
  for (const esqueleto of [undefined, React.createElement(HuesoTarjeta)]) {
    const cual = esqueleto ? 'esqueleto propio' : 'esqueleto por defecto';
    if (!arbol('cargando', true, esqueleto).includes('Hueso')) fallas.push(`Carga cargando con demora no pinta huesos (${cual}): el render de prueba ya no ve el esqueleto`);
    for (const estado of ['listo', 'vacio', 'error']) {
      const huesos = arbol(estado, true, esqueleto).filter((n) => HUESOS.test(n));
      if (huesos.length) fallas.push(`Carga en "${estado}" deja montado ${[...new Set(huesos)].join(', ')} (${cual})`);
    }
    if (arbol('cargando', false, esqueleto).some((n) => HUESOS.test(n))) fallas.push(`Carga pinta esqueleto antes de la demora (${cual})`);
  }
  return fallas;
}

/** useCarga: every call that leaves 'cargando' turns `demora` off right before it. */
function esqueletoSeVaConDemora() {
  const src = readFileSync(path.join(ROOT, 'src/shared/hooks/useCarga.ts'), 'utf8');
  const sale = [...src.matchAll(/setEstado\((esVacioRef[^;]*|'error')\);/g)];
  if (sale.length < 2) return ['useCarga: no se encontró dónde deja de estar cargando'];
  return sale
    .filter((m) => !/setDemora\(false\);\s*$/.test(src.slice(Math.max(0, m.index - 120), m.index)))
    .map((m) => `useCarga: ${m[0]} sin setDemora(false) justo antes: el esqueleto propio se quedaría`);
}

/** Screens that paint their own skeleton (not through Carga) must gate it on the loading state. */
function esqueletosPropiosCondicionados() {
  // The guard itself: the loading flag followed by `?` or `&&` (a mention elsewhere in the window does not count).
  const GUARDA = /(?:\b\w*[dD]emora\w*|!\w*[lL]isto\w*|estado\s*===\s*'cargando')\s*\)?\s*(?:\?|&&)\s*\(?\s*(?:<|$)/m;
  // ponytail: reads the 3 lines before the element; a condition farther up (or in a variable) is not seen.
  // Skeletons gated on something other than loading. `salida`: the code that guarantees it leaves; if that code goes
  // away the skeleton could stay forever, so its absence is a failure too.
  const REVISADOS = new Map([
    ['src/features/sonidos/screens/PronunciationScreen.tsx', { razon: 'EsqueletoFonema cubre la página mientras no se mide (paginado), no mientras carga datos' }],
    [
      'src/features/juegos/niveles/screens/NivelesScreen.tsx',
      {
        razon: 'el esqueleto encima tapa la lista ya cargada mientras se posiciona en el nivel actual',
        salida: ['src/features/juegos/niveles/hooks/useScrollNivel.ts', /setTimeout\(\(\) => setPosicionada\(true\), TOPE_POSICIONAR_MS\)/],
      },
    ],
  ]);
  const fallas = [];
  for (const [rel, { salida }] of REVISADOS) {
    if (salida && !salida[1].test(readFileSync(path.join(ROOT, salida[0]), 'utf8'))) {
      fallas.push(`${rel}: su esqueleto ya no tiene salida garantizada (${salida[0]} perdió ${salida[1].source})`);
    }
  }
  for (const f of archivos) {
    const rel = path.relative(ROOT, f).split(path.sep).join('/');
    if (REVISADOS.has(rel)) continue;
    const lineas = readFileSync(f, 'utf8').split('\n');
    lineas.forEach((l, i) => {
      if (!/<(ProveedorEsqueleto|Esqueleto\w+)\b/.test(l)) return;
      const antes = lineas.slice(Math.max(0, i - 3), i + 1).join('\n');
      if (/esqueleto=\{/.test(antes)) return; // through Carga: tested above
      if (!GUARDA.test(antes)) {
        fallas.push(`${rel}:${i + 1} pinta su esqueleto sin condicionarlo a la demora o a 'cargando'`);
      }
    });
  }
  return fallas;
}
