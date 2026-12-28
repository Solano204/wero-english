/**
 * Las opciones no cambian de lugar y los diálogos no rebotan: npm run check:orden-opciones
 *
 * Monta Cázala y `Hoja` reales, compilados como el release (React Compiler encendido).
 *  - las seis opciones de Cázala se ordenan una vez por ronda: ni el audio, ni un toque, ni revisar las mueven;
 *  - ningún componente ni hook de la app usa el azar al dibujarse: ahí el compilador puede no guardar el resultado;
 *  - una hoja o un diálogo llega a su lugar sin pasarse;
 *  - al revisar, la tarjeta de audio de Cázala mide lo mismo: nada sube;
 *  - el borde punteado cabe completo dentro de su contenedor, también si este tiene su propio borde.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, leer, requerir } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}
const datos = (nombre) => JSON.parse(leer(`assets/data/${nombre}.json`));

await prueba('Cázala: las opciones se quedan en su lugar durante toda la ronda', async () => {
  const contracciones = datos('contracciones');
  const contenido = { contracciones, cazalaEntradas: datos('cazala_entradas') };
  const visto = {};
  let salio = false;
  const guarda = (nombre) => (p) => { visto[nombre] = p; return null; };
  const mundo = crearMundo({
    'react-native': {
      View: 'View', ScrollView: ({ children }) => children, StyleSheet: { create: (x) => x }, useWindowDimensions: () => ({ width: 360, height: 800 }),
      AccessibilityInfo: { announceForAccessibility() {} }, AppState: { addEventListener: () => ({ remove() {} }) },
    },
    '@react-navigation/native': { useNavigation: () => ({ goBack() { salio = true; } }) },
    'src/theme/index.ts': cualquiera(),
    'src/data/contenido.ts': { loadContent: () => contenido },
    'src/data/repos/juegos.ts': { applyGameGrade: async () => {} },
    'src/estado/useAuthStore.ts': { useAuthStore: (f) => f({ user: null }) },
    'src/estado/useSettingsStore.ts': { useSettingsStore: (f) => f({ autoAudio: true }) },
    'src/shared/hooks/useCortarAudioAlSalir.ts': { useCortarAudioAlSalir() {} },
    'src/services/audio.ts': { stop() {}, playRoundResult: async () => {}, playRoundResultBilingue: async () => {} },
    'src/services/audio/index.ts': { stop() {}, playRoundResult: async () => {}, playRoundResultBilingue: async () => {} },
    'src/services/haptics.ts': { selection() {}, success() {}, failure() {} },
    'src/services/fallas.ts': { sinEsperar() {} },
    // El audio sonando: cada dibujado trae una voz y un análisis nuevos.
    'src/features/juegos/cazala/hooks/useVozCaza.ts': { useVozCaza: () => ({ voz: {}, vozLenta: {}, analisis: { palabras: [], envolvente: [] }, analisisLento: null, posRevision: {} }) },
    'src/shared/ui/index.ts': { Screen: ({ children, footer }) => [children, footer], Header: () => null, EmptyState: () => null },
    'src/features/juegos/cazala/components/BloqueEscucha.tsx': { BloqueEscucha: () => null },
    'src/features/juegos/cazala/components/PieCaza.tsx': { PieCaza: guarda('pie') },
    'src/features/juegos/cazala/components/ResultadoCaza.tsx': { ResultadoCaza: guarda('resultado') },
    'src/features/juegos/cazala/components/RenglonCaza.tsx': { RenglonCaza: (p) => mundo.jsx('Renglon', p) },
  });
  const { CazalaScreen } = mundo.cargar('src/features/juegos/cazala/screens/CazalaScreen.tsx');
  const renglones = () => mundo.aplanar(mundo.montar(mundo.jsx(CazalaScreen, {}))).filter((n) => n.type === 'Renglon').map((n) => n.props);
  const orden = () => renglones().map((r) => r.id);

  const rondas = contracciones.cazala;
  let barajadas = 0;
  for (const [i, ronda] of rondas.entries()) {
    const inicial = orden();
    assert.deepEqual([...inicial].sort(), [...ronda.opciones].sort(), `ronda ${i + 1}: no son sus opciones`);
    if (inicial.join() !== ronda.opciones.join()) barajadas++;
    const igual = (cuando) => assert.deepEqual(orden(), inicial, `ronda ${i + 1}: las opciones cambian de lugar ${cuando}`);
    for (let k = 0; k < 5; k++) igual('mientras suena el audio');
    for (const lugar of [0, 3, 0, 0, 5]) {
      renglones()[lugar].onPress(inicial[lugar]);
      igual('después de un toque');
    }
    visto.pie.onRevisar();
    igual('al revisar');
    assert.equal(visto.pie.revisada, true, 'no se revisó: no probó nada');
    visto.resultado.alAlto(200);
    igual('con el resultado abierto');
    visto.pie.onSiguiente();
    // «Siguiente» se bloquea un momento contra el doble toque; sin esperarlo no avanzaría.
    await new Promise((r) => setTimeout(r, i < 3 ? 420 : 0));
    if (i === 3) break;
  }
  assert.equal(salio, false);
  assert.ok(rondas.length > 4);
  assert.ok(barajadas > 0, 'las opciones ya no se barajan');
});

/** Todas las funciones de src/ con nombre, y las que acaban usando Math.random. */
function analizarAzar(archivos) {
  const babel = requerir('@babel/core');
  const t = babel.types;
  const nombreDe = (r) => r.node.id?.name ?? (r.parentPath.isVariableDeclarator() ? r.parent.id.name : null);
  const rutas = new Set(archivos.map(([a]) => a));
  /** De qué archivo es la función que se llama: el mismo, o el del import. Dos con el mismo nombre no se confunden. */
  const claveDe = (archivo, ruta) => {
    const nombre = ruta.node.name;
    const de = ruta.scope.getBinding(nombre)?.path;
    if (!de?.isImportSpecifier()) return `${archivo}#${nombre}`;
    const desde = de.parent.source.value;
    const base = desde.startsWith('@/') ? desde.slice(2) : path.posix.join(path.posix.dirname(archivo), desde);
    return `${[`${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((c) => rutas.has(c)) ?? desde}#${de.node.imported.name}`;
  };
  const llamadas = new Map();
  const enDibujado = [];
  for (const [archivo, codigo] of archivos) {
    const ast = babel.parseSync(codigo, { filename: archivo, babelrc: false, configFile: false, parserOpts: { plugins: ['typescript', 'jsx'] } });
    babel.traverse(ast, {
      'Identifier|MemberExpression'(ruta) {
        const { node } = ruta;
        const azar = t.isMemberExpression(node) && t.matchesPattern(node, 'Math.random');
        if (!azar && !(ruta.isIdentifier() && ruta.key === 'callee')) return;
        const usa = azar ? 'Math.random' : claveDe(archivo, ruta);
        let dibujando = true;
        for (let f = ruta.getFunctionParent(); f; f = f.getFunctionParent()) {
          const nombre = nombreDe(f);
          const clave = `${archivo}#${nombre}`;
          if (nombre) llamadas.set(clave, (llamadas.get(clave) ?? new Set()).add(usa));
          if (nombre && /^(use)?[A-Z]/.test(nombre) && dibujando) enDibujado.push({ archivo, nombre, usa, linea: node.loc.start.line });
          // Una función pasada a `map`, `filter` o `useMemo` corre al dibujar; a otro hook, o guardada para luego, no.
          const quien = f.key === 'callee' ? 'yo' : f.listKey === 'arguments' ? (f.parent.callee.name ?? f.parent.callee.property?.name ?? '') : null;
          if (quien === null || (/^use[A-Z]/.test(quien) && quien !== 'useMemo')) dibujando = false;
        }
      },
    });
  }
  const alAzar = new Set(['Math.random']);
  for (let antes = 0; antes !== alAzar.size; ) {
    antes = alAzar.size;
    for (const [clave, usa] of llamadas) if (!/#(use)?[A-Z]/.test(clave) && [...usa].some((u) => alAzar.has(u))) alAzar.add(clave);
  }
  return { alAzar, fallas: enDibujado.filter((d) => alAzar.has(d.usa)) };
}

await prueba('ningún componente ni hook usa el azar al dibujarse', () => {
  // Que el detector detecte: directo, por otra función, dentro de `map` y de `useMemo`; y que no acuse de más.
  const muestra = `const mezcla = (x) => x.sort(() => Math.random()); const doble = (x) => mezcla(x);
    function useA(x) { return doble(x); } function B() { return [1].map(() => Math.random()); } function useC(x) { return useMemo(() => mezcla(x), [x]); }
    function useBien(x) { const [o] = useState(() => mezcla(x)); useEffect(() => { doble(x); }, []); const tocar = () => mezcla(x); return [o, tocar]; }`;
  assert.deepEqual(analizarAzar([['muestra.tsx', muestra]]).fallas.map((f) => f.nombre).sort(), ['B', 'useA', 'useC']);

  const archivos = fs.readdirSync(path.join(ROOT, 'src'), { recursive: true })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => [f.split(path.sep).join('/'), fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')]);
  const { alAzar, fallas } = analizarAzar(archivos);
  for (const n of ['domain/arreglos.ts#shuffle', 'domain/exercise.ts#buildCard', 'domain/frases.ts#elegirFrase', 'features/juegos/dulces/logic/partida.ts#opcionesPara']) assert.ok(alAzar.has(n), `no reconoce ${n}`);
  assert.deepEqual(fallas.map((f) => `src/${f.archivo}:${f.linea} ${f.nombre} usa ${f.usa.split('#').pop()}`), [], 'guarda el resultado con useState(() => …)');
});

await prueba('una hoja o un diálogo entra suave y rápido, sin pasarse de su lugar', () => {
  const movimientos = [];
  const cubica = (x) => x ** 3;
  const Easing = { cubic: cubica, ease: cubica, linear: (x) => x, out: (f) => (x) => 1 - f(1 - x), in: (f) => f, inOut: (f) => f };
  const animacion = new Proxy({ default: { View: 'View' }, __esModule: true, Easing,
    useSharedValue: (v) => ({ get: () => v, set: (a) => movimientos.push({ desde: v, a }) }),
    useAnimatedStyle: () => ({}), withDelay: (_, a) => a,
    withTiming: (hasta, config) => ({ hasta, ...config }), withSpring: (hasta, config) => ({ hasta, resorte: config }),
  }, { get: (o, k) => (k in o ? o[k] : cualquiera()) });
  const mundo = crearMundo({
    'react-native-reanimated': animacion,
    'react-native-gesture-handler': cualquiera(),
    'react-native': { View: 'View', Text: 'Text', StyleSheet: { create: (x) => x, absoluteFill: {} }, useWindowDimensions: () => ({ width: 360, height: 800 }), AccessibilityInfo: { announceForAccessibility() {} } },
    ...Object.fromEntries(['Icon', 'AudioButton', 'fx/FraseKaraoke'].map((n) => [`src/shared/ui/${n}.tsx`, { [n.split('/').pop()]: () => null }])),
    'src/features/juegos/cazala/components/FraseMorph.tsx': { FraseMorph: () => null },
    'expo-linear-gradient': { LinearGradient: 'LinearGradient' },
    'src/theme/index.ts': new Proxy({}, { get: (_, k) => mundo.cargar('src/theme/motion.ts')[k] ?? cualquiera() }),
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => false },
  });
  const { Hoja } = mundo.cargar('src/shared/ui/Hoja.tsx');
  const { ResultadoCaza } = mundo.cargar('src/features/juegos/cazala/components/ResultadoCaza.tsx');
  const hoja = (posicion) => mundo.jsx(Hoja, { visible: true, posicion, velo: 'bloquea', filo: ['a', 'b'], children: null }, posicion);
  const resultado = mundo.jsx(ResultadoCaza, { aciertos: 2, palabras: [], destacadas: new Set(), morphs: [], alAlto() {} });
  for (const [posicion, elemento] of [['centro', hoja('centro')], ['abajo', hoja('abajo')], ['resultado de Cázala', resultado]]) {
    movimientos.length = 0;
    mundo.montar(elemento);
    const sube = movimientos.find((m) => m.desde === 800);
    assert.equal(sube?.a.hasta, 0, 'la hoja no sube a su lugar');
    assert.equal(sube.a.resorte, undefined, `${posicion}: entra con resorte`);
    assert.ok(sube.a.duration >= 150 && sube.a.duration <= 350, `${posicion}: tarda ${sube.a.duration} ms`);
    const avance = Array.from({ length: 101 }, (_, i) => sube.a.easing(i / 100));
    assert.ok(avance.every((v, i) => v <= 1 && (i === 0 || v >= avance[i - 1])), `${posicion}: se pasa de su lugar o regresa`);
    assert.ok(avance[50] > 0.6, `${posicion}: no frena al llegar`);
  }
});

/** Los componentes de Cázala y de Niveles, con su tema real y el dibujo de Skia a la vista. */
const mundoDibujo = () => {
  const mundo = crearMundo({
    'react-native': { View: 'View', Text: 'Text', StyleSheet: { create: (x) => x, absoluteFill: { position: 'absolute' }, hairlineWidth: 1 } },
    'react-native-reanimated': new Proxy({ default: { View: 'View', Text: 'Text' }, __esModule: true, useSharedValue: (v) => ({ get: () => v, set() {} }), useAnimatedStyle: (f) => f(), withTiming: (v) => v }, { get: (o, k) => (k in o ? o[k] : cualquiera()) }),
    '@shopify/react-native-skia': { Canvas: 'Canvas', RoundedRect: 'RoundedRect', DashPathEffect: () => null },
    'src/shared/ui/fx/useSenalActiva.ts': { useSenalActiva: () => false },
    'src/theme/index.ts': new Proxy({}, { get: (_, k) => mundo.cargar('src/theme/tokens.ts')[k] ?? cualquiera() }),
    'src/shared/ui/index.ts': { Button: 'Button', Card: ({ children }) => mundo.jsx('Card', { children }) },
    'src/shared/ui/fx/FxSeguro.tsx': { FxSeguro: ({ children }) => children },
    'src/shared/ui/Presionable.tsx': { Presionable: ({ children }) => children },
    ...Object.fromEntries(['EstrellasCelda', 'AnilloActual', 'DesbloqueoCelda'].map((n) => [`src/features/juegos/niveles/components/${n}.tsx`, { [n]: () => null }])),
    ...Object.fromEntries(['Icon', 'AudioButton', 'fx/OndaVoz'].map((n) => [`src/shared/ui/${n}.tsx`, { [n.split('/').pop()]: () => null }])),
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => false },
    'src/shared/hooks/useHaySonido.ts': { useHaySonido: () => true },
    'src/services/audio.ts': { play() {} },
    'src/services/audio/index.ts': { play() {} },
  });
  return mundo;
};
const plano = (estilo) => Object.assign({}, ...[estilo].flat(Infinity).filter(Boolean));

await prueba('al revisar, la tarjeta de audio de Cázala no cambia de alto: la instrucción se apaga pero guarda su lugar', () => {
  const mundo = mundoDibujo();
  const { BloqueEscucha } = mundo.cargar('src/features/juegos/cazala/components/BloqueEscucha.tsx');
  const nodos = (conInstruccion) => mundo.aplanar(mundo.montar(mundo.jsx(BloqueEscucha, { audio: 'a', audioLento: 'b', voz: {}, vozLenta: {}, envolvente: [], envolventeLenta: [], conInstruccion, caceria: null })));
  const forma = (lista) => lista.map((n) => n.type ?? n.texto);
  const antes = nodos(true);
  const despues = nodos(false);
  assert.deepEqual(forma(despues), forma(antes), 'algo se quita de la tarjeta al revisar');
  const texto = (lista) => lista.find((n) => n.type === 'Text');
  const { opacity: visible, ...lugarAntes } = plano(texto(antes).props.style);
  const { opacity: apagada, ...lugarDespues } = plano(texto(despues).props.style);
  assert.deepEqual([visible, apagada], [1, 0]);
  assert.deepEqual(Object.keys(lugarDespues), Object.keys(lugarAntes));
  assert.equal(lugarDespues.position, undefined, 'fuera del flujo no guarda lugar');
  assert.equal(texto(antes).props.importantForAccessibility, 'auto');
  assert.equal(texto(despues).props.importantForAccessibility, 'no-hide-descendants', 'el lector la sigue leyendo');
  // Una animación de acomodo a medias dejó las opciones encima de la tarjeta de audio.
  for (const archivo of ['screens/CazalaScreen', 'components/BloqueEscucha', 'components/RenglonCaza']) {
    assert.doesNotMatch(leer(`src/features/juegos/cazala/${archivo}.tsx`), /\slayout=\{/, `${archivo}: el lugar de las piezas no se anima`);
  }
});

await prueba('el borde punteado cabe completo dentro de su contenedor', () => {
  const casos = [
    ['«Esta sí iba»', 'src/features/juegos/cazala/components/RenglonCaza.tsx', 'RenglonCaza', { label: 'gonna', estado: 'perdida', bajada: false, compacta: false, id: 1, onPress() {}, caceria: null }],
    ['nivel que se abre con anuncio', 'src/features/juegos/niveles/components/CeldaNivel.tsx', 'CeldaNivel', { n: 4, estado: 'anuncio', estrellas: 0, lado: 60, onPress() {} }],
  ];
  for (const [nombre, archivo, componente, props] of casos) {
    const mundo = mundoDibujo();
    const Componente = mundo.cargar(archivo)[componente];
    const pintar = () => mundo.montar(mundo.jsx(Componente, props));
    let recto = null;
    // Lo que mide el teléfono: lo que llena a su contenedor mide lo que deja el borde de este.
    const medir = (nodo, tam) => {
      const estilo = plano(nodo.props?.style);
      const borde = estilo.borderWidth ?? 0;
      nodo.props?.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, ...tam } } });
      if (nodo.type === 'RoundedRect') recto = { ...nodo.props, espacio: tam };
      for (const hijo of nodo.hijos ?? []) medir(hijo, { width: tam.width - 2 * borde, height: tam.height - 2 * borde });
    };
    for (let k = 0; k < 3; k++) [pintar()].flat().forEach((n) => medir(n, { width: 60, height: 60 }));
    assert.ok(recto, `${nombre}: no dibuja el punteado`);
    const mitad = recto.strokeWidth / 2;
    assert.ok(recto.x >= mitad && recto.y >= mitad, `${nombre}: se corta arriba o a la izquierda`);
    assert.equal(recto.x + recto.width + mitad, recto.espacio.width, `${nombre}: se corta a la derecha`);
    assert.equal(recto.y + recto.height + mitad, recto.espacio.height, `${nombre}: se corta abajo`);
    assert.ok(recto.espacio.width < 60, `${nombre}: el contenedor ya no tiene borde, no prueba nada`);
  }
});

console.log(`\ncheck:orden-opciones: ${total} pruebas ok`);
