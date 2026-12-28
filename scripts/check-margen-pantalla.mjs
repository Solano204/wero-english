/**
 * Ninguna pantalla abre corrida y las pastillas de Cázala se leen normal: npm run check:margen-pantalla
 *
 *  - `Screen` trae el margen de las barras del sistema desde su primer dibujado. El `SafeAreaView` de la librería nace
 *    en 0 y lo recibe después, por el hilo de JS: con ese hilo ocupado, la pantalla se veía bajo la barra de estado;
 *  - nada en src/ vuelve a usar ese `SafeAreaView`, y toda pantalla del navegador pone su margen;
 *  - las letras de una pastilla («chilling») van con su ancho natural, no en celdas iguales.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, leer } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}
const plano = (estilo) => Object.assign({}, ...[estilo].flat(Infinity).filter(Boolean));
const RN = { View: 'View', Text: 'Text', ScrollView: 'ScrollView', RefreshControl: 'RefreshControl', StyleSheet: { create: (x) => x, absoluteFill: {}, hairlineWidth: 1 } };

prueba('Screen trae el margen de las barras desde el primer dibujado', () => {
  const margen = { top: 40, bottom: 24, left: 0, right: 0 };
  const dibujar = (props) => {
    const mundo = crearMundo({
      'react-native': RN,
      // Como el de verdad en Android: al montarse no tiene margen, le llega después.
      'react-native-safe-area-context': { SafeAreaView: ({ edges, ...p }) => mundo.jsx('View', p), useSafeAreaInsets: () => margen },
      '@react-navigation/bottom-tabs': { BottomTabBarHeightContext: { valor: undefined, contexto: true } },
      'src/shared/ui/Vidrio.tsx': { Vidrio: () => null },
      'src/theme/index.ts': new Proxy({}, { get: (_, k) => mundo.cargar('src/theme/tokens.ts')[k] ?? cualquiera() }),
    });
    const { Screen } = mundo.cargar('src/shared/ui/Screen.tsx');
    return plano([mundo.montar(mundo.jsx(Screen, { children: null, ...props }))].flat()[0].props.style);
  };
  const casos = [
    ['normal', {}, 40, 24],
    ['con scroll', { scroll: true }, 40, 24],
    ['con footer', { footer: 'pie' }, 40, 24],
    ['pestaña', { edges: ['top'] }, 40, 0],
    ['sin orillas', { edges: [] }, 0, 0],
  ];
  for (const [nombre, props, arriba, abajo] of casos) {
    const raiz = dibujar(props);
    assert.deepEqual([raiz.paddingTop ?? 0, raiz.paddingBottom ?? 0], [arriba, abajo], `${nombre}: abre sin su margen`);
  }
});

prueba('todas las pantallas del navegador ponen su margen, y ninguna con el SafeAreaView de la librería', () => {
  const archivos = fs.readdirSync(path.join(ROOT, 'src'), { recursive: true }).filter((f) => /\.tsx?$/.test(f)).map((f) => `src/${f.split(path.sep).join('/')}`);
  const conNativo = archivos.filter((f) => /import\s*\{[^}]*\bSafeAreaView\b[^}]*\}/.test(leer(f)));
  assert.deepEqual(conNativo, [], 'usa Screen o useSafeAreaInsets');

  const pantallas = archivos.filter((f) => /\/screens\/[^/]+Screen\.tsx$/.test(f) || f.endsWith('BootScreen.tsx'));
  assert.ok(pantallas.length > 40, `solo encontró ${pantallas.length} pantallas`);
  const sinMargen = pantallas.filter((f) => !/<Screen\b|useSafeAreaInsets\(\)/.test(leer(f)));
  assert.deepEqual(sinMargen, []);
});

prueba('las pastillas de Cázala se leen normal: cada letra con su ancho', () => {
  const mundo = crearMundo({
    'react-native': RN,
    'react-native-reanimated': { default: { View: 'View', Text: 'Text' }, __esModule: true, Easing: cualquiera(), useSharedValue: (v) => ({ get: () => v, set() {} }), useAnimatedReaction() {}, useAnimatedStyle: (f) => f(), withTiming: (v) => v, LinearTransition: cualquiera(), Keyframe: class {} },
    'src/theme/index.ts': new Proxy({}, { get: (_, k) => mundo.cargar('src/theme/tokens.ts')[k] ?? mundo.cargar('src/theme/typography.ts')[k] ?? mundo.cargar('src/theme/motion.ts')[k] ?? cualquiera() }),
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => false },
  });
  const { FraseMorph } = mundo.cargar('src/features/juegos/cazala/components/FraseMorph.tsx');
  const texto = (n) => n.texto ?? (n.hijos ?? []).map(texto).join('');
  for (const [reducida, completa] of [["chillin'", 'chilling'], ['gonna', 'going to'], ['lemme', 'let me'], ["'cause", 'because'], ['outta', 'out of']]) {
    const arbol = [mundo.montar(mundo.jsx(FraseMorph, { reducciones: [{ reducida, completa, suena: null, t: 1 }], pos: { get: () => 0 } }, reducida))].flat();
    const nodos = mundo.aplanar(arbol);
    for (const n of nodos) {
      const { width, minWidth, letterSpacing } = plano(n.props?.style);
      assert.deepEqual([width, minWidth, letterSpacing], [undefined, undefined, undefined], `${completa}: una letra con ancho fijo se lee separada`);
    }
    // Antes de que suene se lee la reducida; al terminar, la completa. Las que se ven son las de opacidad 1.
    const opacidad = (n) => plano(n.props?.style).opacity ?? 1;
    const letras = nodos.filter((n) => n.type === 'Text');
    const leer = (cuales) => cuales.map(texto).join('').replaceAll('\u00A0', ' ');
    const quietas = leer(letras.filter((n) => plano(n.props.style).transform === undefined));
    assert.equal(leer(letras.filter((n) => opacidad(n) === 1)), reducida);
    assert.equal(quietas + leer(letras.filter((n) => opacidad(n) === 0)), completa);
    // Las viejas y las nuevas van una sobre otra: las viejas no ocupan alto.
    const vieja = nodos.find((n) => plano(n.props?.style).height === 0);
    assert.ok(vieja, `${completa}: las dos palabras quedan una debajo de otra`);
    assert.equal(plano(vieja.props.style).alignItems, 'flex-start', 'sin esto las letras viejas miden 0');
    const etiqueta = nodos.find((n) => n.props?.accessibilityLabel);
    assert.equal(etiqueta.props.accessibilityLabel, `${reducida}, forma completa: ${completa}`);
  }
});

console.log(`\ncheck:margen-pantalla: ${total} pruebas ok`);
