/**
 * Los fixes visuales del 22 dic 2026 (fixes_wero.zip: 02, 06, 09, 10, 13, 14, 18, 21):
 *
 *   npm run check:fixes-ui
 *
 *  - 02: el onboarding pregunta solo «cuántas» (pocas 2 / normal 4 / muchas 8), sin horario; Ajustes conserva todo;
 *        «Pregunta X de N» y los segmentos de la barra salen de la misma lista;
 *  - 06: el marco de la imagen en Estudio es cuadrado como el arte (1024x1024): sin franjas a los lados;
 *  - 09: dentro de las pestañas, el hueco de la barra va al final del estilo de Screen y ninguna pantalla lo pisa;
 *  - 10: la celda del nivel actual mide lo mismo que las demás (sin escala) y su anillo fijo no se sale;
 *  - 13: la pausa de Caída es una tarjeta al centro con el fondo atenuado, igual al acertar y al fallar;
 *  - 14: las filas de Juegos / Oír y hablar no llevan foto y su dato va dentro del flujo del texto;
 *  - 18: ninguna tarjeta lleva barra lateral de color ni fondo beige; el significado va en el encabezado;
 *  - 21: la respuesta de Aventura suena sola al elegir y sale justo debajo de la opción elegida.
 *        Lo de OpcionesNodo se prueba por conducta (se monta y se toca), no leyendo el archivo: cada opción se
 *        puede oír sin elegirla.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, importarTs, leer } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}
const archivos = (dir) =>
  fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? archivos(path.join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(dir, e.name)] : []
  );

/** Pressables of a mounted tree, with their accessible name. */
const tocablesDe = (mundo, arbol) => arbol.filter((n) => n.props?.onPress).map((n) => ({ nodo: n, nombre: n.props.accessibilityLabel ?? mundo.textoDe(n) }));
const uiBasica = (mundo) => ({
  'src/theme/index.ts': cualquiera(),
  'src/shared/ui/Presionable.tsx': { Presionable: ({ children, ...p }) => mundo.jsx('Pressable', { ...p, children }) },
  'src/shared/ui/Button.tsx': { Button: ({ label, onPress }) => mundo.jsx('Pressable', { onPress, accessibilityLabel: label, children: mundo.jsx('Text', { children: label }) }) },
  'src/shared/ui/Card.tsx': { Card: ({ children }) => mundo.jsx('Card', { children }) },
  'src/shared/ui/Icon.tsx': { Icon: (p) => mundo.jsx('Icon', p) },
});

await prueba('02: el onboarding pregunta solo «cuántas» (2, 4 u 8) sin horario; fuera de él siguen los valores finos y el horario', async () => {
  const P = await importarTs('src/domain/perfilInicial.ts');
  assert.deepEqual(P.AVISOS_INICIO.map((o) => o.porDia), [2, 4, 8]);
  const g = { elegidas: [], ventanas: [] };
  const mundoReal = crearMundo(uiBasica({ jsx: (...a) => mundoReal.jsx(...a) }));
  const { PasoCuantas } = mundoReal.cargar('src/shared/ui/PasoCuantas.tsx');
  const dibujar = (extra) => mundoReal.aplanar(mundoReal.montar(mundoReal.jsx(PasoCuantas, {
    valor: 4, desde: '08:00', hasta: '22:00', textoBoton: 'Siguiente', titulo: 'Avisos', onSiguiente() {},
    onChange: (n) => g.elegidas.push(n), onVentana: (d, h) => g.ventanas.push([d, h]), ...extra,
  })));
  const radios = (arbol) => arbol.filter((n) => n.props?.accessibilityRole === 'radio');

  const sencillo = dibujar({ sencillo: true });
  assert.equal(radios(sencillo).length, P.AVISOS_INICIO.length, 'en el onboarding solo se elige entre pocas, normal y muchas');
  radios(sencillo).forEach((r) => r.props.onPress());
  assert.deepEqual(g.elegidas, [2, 4, 8]);
  assert.deepEqual(g.ventanas, [], 'el onboarding no debe cambiar el horario');
  assert.ok(!sencillo.some((n) => n.texto === 'A qué horas'), 'el horario sale también en el modo sencillo');

  const fino = dibujar({});
  assert.ok(fino.some((n) => n.texto === 'A qué horas'), 'fuera del onboarding se perdió el horario');
  assert.ok(radios(fino).length > P.AVISOS_INICIO.length + P.VENTANAS_AVISO.length - 1, 'fuera del onboarding se perdieron los valores finos');
  const delHorario = radios(fino).filter((r) => P.VENTANAS_AVISO.some((v) => v.label === r.props.accessibilityLabel));
  assert.equal(delHorario.length, P.VENTANAS_AVISO.length);
  delHorario[0].props.onPress();
  assert.deepEqual(g.ventanas, [[P.VENTANAS_AVISO[0].desde, P.VENTANAS_AVISO[0].hasta]]);
  assert.ok(!dibujar({ valor: 0 }).some((n) => n.texto === 'A qué horas'), 'sin avisos no hay horario que elegir');
});

await prueba('02: «Pregunta X de N» y los segmentos de la barra salen de la misma lista', async () => {
  const P = await importarTs('src/domain/perfilInicial.ts');
  assert.equal(P.TOTAL_PREGUNTAS, P.PREGUNTAS_PERFIL.length);
  assert.ok(!P.PREGUNTAS_PERFIL.includes('resumen'));
  const mundo = crearMundo({
    'src/theme/index.ts': cualquiera(),
    'src/shared/ui/index.ts': { Presionable: ({ children, ...p }) => mundo.jsx('Pressable', { ...p, children }) },
  });
  const { ProgresoPerfil } = mundo.cargar('src/features/cuenta/components/ProgresoPerfil.tsx');
  for (const paso of P.PREGUNTAS_PERFIL) {
    const arbol = mundo.aplanar(mundo.montar(mundo.jsx(ProgresoPerfil, { paso, alIr() {}, onIr() {}, respondidas: P.PREGUNTAS_PERFIL, visitados: P.PREGUNTAS_PERFIL })));
    const segmentos = arbol.filter((n) => n.type === 'Pressable');
    assert.equal(segmentos.length, P.PREGUNTAS_PERFIL.length, `en «${paso}» la barra no tiene un segmento por pregunta`);
    assert.ok(arbol.some((n) => n.texto === P.textoProgreso(paso) || mundo.textoDe(n) === P.textoProgreso(paso)), `en «${paso}» el texto no dice ${P.textoProgreso(paso)}`);
  }
});

/** The real Screen, mounted inside the tabs (bar height given) or outside them (no bar). */
function pantallaBase(altoBarra) {
  const barra = { valor: altoBarra };
  const mundo = crearMundo({
    'src/theme/index.ts': cualquiera(),
    'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView', useSafeAreaInsets: () => ({ top: 0, bottom: 10, left: 0, right: 0 }) },
    '@react-navigation/bottom-tabs': { BottomTabBarHeightContext: barra },
    'expo-linear-gradient': { LinearGradient: 'LinearGradient' },
    'expo-blur': { BlurView: 'BlurView' },
  });
  const { Screen } = mundo.cargar('src/shared/ui/Screen.tsx');
  /** The bottom padding the content really ends up with: the last value in its style list wins, as in React Native. */
  const huecoFinal = (props) => {
    const arbol = mundo.aplanar(mundo.montar(mundo.jsx(Screen, { ...props, children: mundo.jsx('Text', { children: 'CONTENIDO' }) })));
    const listas = arbol.flatMap((n) => [n.props?.contentContainerStyle, n.props?.style]).filter((e) => Array.isArray(e) && e.some((x) => x && 'paddingBottom' in x));
    assert.equal(listas.length, 1, 'no se encontró el contenedor que reserva el hueco de abajo');
    return Object.assign({}, ...listas[0].flat(Infinity).filter(Boolean)).paddingBottom;
  };
  return { huecoFinal };
}
const VARIANTES_SCREEN = [{}, { scroll: true }, { scroll: true, scrollY: { value: 0 } }, { transicionCarga: 'contenido' }];

await prueba('09: dentro de las pestañas, ninguna pantalla puede pisar el hueco de la barra con su estilo', () => {
  const ALTO_BARRA = 80;
  const { huecoFinal } = pantallaBase(ALTO_BARRA);
  for (const variante of VARIANTES_SCREEN) {
    const nombre = JSON.stringify(variante);
    const normal = Number(huecoFinal(variante));
    assert.ok(normal > ALTO_BARRA, `${nombre}: el contenido acaba debajo de la barra de pestañas (${normal})`);
    for (const pisa of [0, 4, 16]) {
      assert.equal(Number(huecoFinal({ ...variante, style: { paddingBottom: pisa } })), normal, `${nombre}: un estilo con paddingBottom ${pisa} pisó el hueco de la barra`);
    }
  }
});

await prueba('09: fuera de las pestañas hay un respiro abajo, y una pantalla sí lo puede ajustar', () => {
  const { huecoFinal } = pantallaBase(undefined);
  for (const variante of VARIANTES_SCREEN) {
    const nombre = JSON.stringify(variante);
    assert.ok(Number(huecoFinal(variante)) > 0, `${nombre}: sin pestañas el contenido queda pegado al borde`);
    assert.equal(huecoFinal({ ...variante, style: { paddingBottom: 6 } }), 6, `${nombre}: fuera de las pestañas la pantalla no pudo ajustar su hueco`);
  }
});

await prueba('10: la celda del nivel actual mide lo mismo que las demás y nada en ella se agranda', () => {
  const mundo = crearMundo({
    'src/theme/index.ts': cualquiera(),
    'expo-linear-gradient': { LinearGradient: 'LinearGradient' },
    '@react-navigation/native': { useIsFocused: () => true, useFocusEffect() {} },
    'src/shared/ui/Icon.tsx': { Icon: () => null },
    'src/shared/ui/Presionable.tsx': { Presionable: ({ children, ...p }) => mundo.jsx('Pressable', { ...p, children }) },
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => true },
    'src/shared/ui/fx/BordePunteado.tsx': { BordePunteado: () => null },
    'src/features/juegos/niveles/components/DesbloqueoCelda.tsx': { DesbloqueoCelda: () => null },
    'src/features/juegos/niveles/components/EstrellasCelda.tsx': { EstrellasCelda: () => null },
  });
  const { CeldaNivel } = mundo.cargar('src/features/juegos/niveles/components/CeldaNivel.tsx');
  const anillo = mundo.cargar('src/features/juegos/niveles/components/AnilloActual.tsx');
  const LADO = 64;
  const dibujar = (estado) => mundo.aplanar(mundo.montar(mundo.jsx(CeldaNivel, { n: 5, estado, estrellas: 0, lado: LADO, onPress() {} })));
  const estilos = (arbol) => arbol.map((n) => Object.assign({}, ...[n.props?.style].flat(Infinity).filter((x) => x && typeof x === 'object')));
  /** The outer box: the first node that takes the side it was given. */
  const caja = (arbol) => estilos(arbol).find((e) => e.width === LADO && e.height === LADO);
  const escalas = (arbol) => estilos(arbol).flatMap((e) => (Array.isArray(e.transform) ? e.transform : [])).map((t) => t.scale).filter((x) => typeof x === 'number');

  for (const estado of ['actual', 'abierto', 'hecho', 'bloqueado']) {
    const arbol = dibujar(estado);
    assert.ok(caja(arbol), `${estado}: la celda no mide el lado que le toca`);
    for (const e of estilos(arbol)) {
      assert.ok(!(typeof e.width === 'number' && e.width > LADO) && !(typeof e.height === 'number' && e.height > LADO), `${estado}: algo dentro de la celda mide más que la celda`);
    }
    assert.ok(escalas(arbol).every((x) => x <= 1), `${estado}: algo en la celda está agrandado con una escala`);
  }
  assert.equal(anillo.ESCALA_ANILLO, 1, 'el anillo fijo del nivel actual no se agranda');
  assert.ok(anillo.ESCALA_ONDA <= 1.25, 'la onda del nivel actual se sale demasiado');
});

await prueba('13: la pausa de Caída es una sola tarjeta al centro, con velo, igual al acertar y al fallar', () => {
  const g = { hojas: [], siguiente: 0 };
  const mundo = crearMundo({
    'src/theme/index.ts': cualquiera(),
    'src/shared/ui/Button.tsx': { Button: ({ label, onPress, disabled }) => mundo.jsx('Pressable', { onPress, disabled, accessibilityLabel: label, children: mundo.jsx('Text', { children: label }) }) },
    'src/shared/ui/Hoja.tsx': { Hoja: (p) => (g.hojas.push(p), mundo.jsx('Hoja', p)) },
    'src/shared/ui/Icon.tsx': { Icon: () => null },
    'src/shared/ui/fx/FraseKaraoke.tsx': { FraseKaraoke: () => null },
    'src/shared/ui/fx/useVozEnVivo.ts': { useVozEnVivo: () => cualquiera() },
    'src/services/marcas.ts': { marcasDe: () => undefined },
    'src/shared/hooks/useUltimo.ts': { useUltimo: (v) => v },
  });
  const { HojaPausa } = mundo.cargar('src/features/juegos/caida/components/HojaPausa.tsx');
  const entry = { id: 3, phrase: 'Break a leg', spanish_main: 'Mucha suerte', ipa: '/breɪk/', audio_en: 'aud/3_en.mp3' };
  for (const correct of [true, false]) {
    g.hojas.length = 0;
    const arbol = mundo.aplanar(mundo.montar(mundo.jsx(HojaPausa, { entry, correct, visible: true, avanzando: false, onContinuar: () => g.siguiente++ })));
    assert.equal(arbol.filter((n) => n.type === 'Hoja').length, 1, `${correct ? 'acierto' : 'error'}: tiene que ser una sola tarjeta`);
    const hoja = arbol.find((n) => n.type === 'Hoja');
    assert.equal(hoja.props.posicion, 'centro', `${correct ? 'acierto' : 'error'}: la pausa no sale al centro`);
    assert.equal(hoja.props.velo, 'bloquea', `${correct ? 'acierto' : 'error'}: el fondo no queda atenuado y bloqueado`);
    assert.equal(hoja.props.visible, true);
    const siguiente = arbol.find((n) => n.props?.onPress && n.props.accessibilityLabel === 'Siguiente');
    assert.ok(siguiente, `${correct ? 'acierto' : 'error'}: falta el botón «Siguiente»`);
    siguiente.props.onPress();
  }
  assert.equal(g.siguiente, 2, '«Siguiente» no avanza');
});

await prueba('13: la hoja «al centro» centra su tarjeta; la normal no', () => {
  const mundo = crearMundo({
    'src/theme/index.ts': cualquiera(),
    'react-native-gesture-handler': cualquiera(),
    'expo-linear-gradient': { LinearGradient: 'LinearGradient' },
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => true },
  });
  const { Hoja } = mundo.cargar('src/shared/ui/Hoja.tsx');
  const centrada = (extra) => {
    const arbol = mundo.aplanar(mundo.montar(mundo.jsx(Hoja, { visible: true, onCerrar() {}, children: mundo.jsx('Text', { children: 'X' }), ...extra })));
    return arbol.some((n) => [n.props?.style].flat(Infinity).some((e) => e && e.justifyContent === 'center'));
  };
  assert.equal(centrada({ posicion: 'centro', velo: 'bloquea' }), true, 'con posicion="centro" la tarjeta no queda centrada');
  assert.equal(centrada({}), false, 'la hoja normal (desde abajo) quedó centrada');
});

await prueba('14: las filas de modos no llevan foto y el dato va después de la descripción, en el flujo del texto', () => {
  const mundo = crearMundo({
    'src/theme/index.ts': cualquiera(),
    'expo-linear-gradient': { LinearGradient: 'LinearGradient' },
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => true },
    'src/shared/ui/index.ts': { Icon: (p) => mundo.jsx('Icon', p), Presionable: ({ children, ...p }) => mundo.jsx('Pressable', { ...p, children }) },
    'src/features/practicar/components/MetaModo.tsx': { MetaModo: (p) => mundo.jsx('Meta', p) },
    'src/features/practicar/logic/metadatos.ts': { textoMeta: () => 'dato' },
  });
  const { FilaModo } = mundo.cargar('src/features/practicar/components/FilaModo.tsx');
  const dibujar = (meta) => mundo.aplanar(mundo.montar(mundo.jsx(FilaModo, { titulo: 'Colmena', corta: 'Arma la palabra', icono: 'hexagon', meta, primera: true, onPress() {} })));
  const con = dibujar({ tipo: 'niveles', hechos: 3, total: 200 });
  const tipos = con.map((n) => n.type).filter(Boolean);
  assert.ok(!tipos.some((t) => /image|marco|foto/i.test(String(t))), 'la fila volvió a llevar una foto');
  assert.ok(!con.some((n) => n.props && ('source' in n.props || 'path' in n.props || 'imagen' in n.props)), 'la fila volvió a recibir una imagen');
  const orden = con.map((n) => n.texto ?? (n.type === 'Meta' ? '<dato>' : null)).filter(Boolean);
  assert.deepEqual(orden.filter((x) => ['Colmena', 'Arma la palabra', '<dato>'].includes(x)), ['Colmena', 'Arma la palabra', '<dato>'], 'el dato no va después de la descripción');
  const absoluto = (n) => [n.props?.style].flat(Infinity).some((e) => e && e.position === 'absolute');
  const dato = con.find((n) => n.type === 'Meta');
  const cadena = con.filter((n) => n.hijos && mundo.aplanar(n.hijos).includes(dato));
  assert.ok(!cadena.some(absoluto), 'el dato flota encima del texto en vez de ir en su flujo');
  assert.ok(!dibujar(null).some((n) => n.type === 'Meta'), 'sin dato no debe salir una insignia vacía');
});

// 06 (the Study frame is square and gives way on long cards) is proven by behaviour in check:estudio-marco.

await prueba('18: la nota informativa es una tarjeta normal con su ícono, sin barra lateral de color', () => {
  const mundo = crearMundo({ 'src/theme/index.ts': cualquiera(), 'src/shared/ui/Icon.tsx': { Icon: (p) => mundo.jsx('Icon', p) } });
  const { NotaInfo } = mundo.cargar('src/shared/ui/NotaInfo.tsx');
  const arbol = mundo.aplanar(mundo.montar(mundo.jsx(NotaInfo, { children: mundo.jsx('Text', { children: 'Ojo con esto' }) })));
  const estilos = arbol.map((n) => Object.assign({}, ...[n.props?.style].flat(Infinity).filter((x) => x && typeof x === 'object')));
  assert.ok(!estilos.some((e) => 'borderLeftWidth' in e || 'borderStartWidth' in e), 'la nota volvió a marcarse con una barra lateral');
  assert.ok(arbol.some((n) => n.type === 'Icon' && n.props.name === 'info'), 'la nota perdió el ícono que la distingue');
  assert.ok(arbol.some((n) => n.texto === 'Ojo con esto'), 'la nota no dibuja su texto');
  // The error sequence (labels in words, no side bar) is proven on the 193 real errors in check:error-escena.
});

// Restores what two source-reading assertions used to guard (fix 18, phoneme page): "how it is made" and "what goes
// wrong" are ordinary cards, not tinted warning boxes. Proven on every real phoneme.
await prueba('18: en la ficha de fonema, «Cómo se hace» y «Qué sale mal» son tarjetas normales, sin fondo de aviso ni barra', async () => {
  const { color } = await importarTs('src/theme/paleta.ts');
  const { fonemas } = JSON.parse(leer('assets/data/fonemas.json'));
  const tema = new Proxy({ color }, { get: (o, k) => (k in o ? o[k] : cualquiera()) });
  const anfitrion = (nombre) => (props) => mundo.jsx(nombre, props);
  const mundo = crearMundo({
    'src/theme/index.ts': tema,
    'src/services/audio.ts': cualquiera(),
    'src/shared/hooks/useHayMedio.ts': { useHayMedio: (ruta) => Boolean(ruta) },
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => true },
    'src/shared/hooks/useTemporizador.ts': { useTemporizador: () => ({ cuadro() {}, esperar() {} }) },
    'src/shared/ui/index.ts': { Badge: () => null, Icon: () => null, Button: anfitrion('Button'), Card: ({ children, style }) => mundo.jsx('Card', { style, children }) },
    'src/shared/ui/esqueleto/index.ts': cualquiera(),
    'src/shared/ui/fx/OndaVoz.tsx': { OndaVoz: () => null },
    'src/shared/ui/fx/useVozEnVivo.ts': { useVozEnVivo: () => ({ sonando: false, duracion: 0 }) },
    'src/features/sonidos/components/DueloPar.tsx': { DueloPar: anfitrion('DueloPar') },
    'src/features/sonidos/components/MapaBoca.tsx': { MapaBoca: () => null },
    'src/features/sonidos/components/RenglonPalabra.tsx': { RenglonPalabra: anfitrion('RenglonPalabra') },
    'src/features/sonidos/components/ViajeSimbolo.tsx': { SIMBOLO_GRANDE: {} },
  });
  const { PaginaFonema } = mundo.cargar('src/features/sonidos/components/PaginaFonema.tsx');
  const DE_AVISO = new Set(Object.entries(color).filter(([k]) => /warn|aviso|risk|wrongSoft|accentSoft/i.test(k)).map(([, v]) => v));
  assert.ok(DE_AVISO.size >= 2, 'la paleta ya no trae tonos de aviso con qué comparar');
  const estilo = (n) => Object.assign({}, ...[n.props?.style].flat(Infinity).filter((x) => x && typeof x === 'object'));
  let bloques = 0;
  for (const f of fonemas) {
    const raiz = mundo.montar(mundo.jsx(PaginaFonema, { key: f.id, fonema: f, esActual: true, simboloOculto: false, repitiendo: false, alRepetir() {}, alPracticar() {} }));
    const arbol = mundo.aplanar(raiz);
    for (const cuerpo of [f.como_producirlo, f.el_error_tipico].filter(Boolean)) {
      const cadena = arbol.filter((n) => n.hijos && mundo.aplanar(n.hijos).some((h) => h.texto === cuerpo));
      assert.ok(cadena.length > 0, `${f.id}: no se dibuja «${cuerpo.slice(0, 30)}…»`);
      assert.ok(cadena.some((n) => n.type === 'Card'), `${f.id}: ese texto no va dentro de una tarjeta`);
      // From the card inwards: whatever wraps the text must not be tinted or marked with a side bar.
      const desdeLaTarjeta = cadena.slice(cadena.findLastIndex((n) => n.type === 'Card'));
      for (const n of desdeLaTarjeta) {
        const e = estilo(n);
        assert.ok(!DE_AVISO.has(e.backgroundColor), `${f.id}: el bloque volvió a tener un fondo de aviso (${e.backgroundColor})`);
        assert.ok(!('borderLeftWidth' in e) && !('borderStartWidth' in e), `${f.id}: el bloque volvió a llevar barra lateral`);
      }
      bloques++;
    }
  }
  assert.ok(bloques >= fonemas.length, `solo se revisaron ${bloques} bloques en ${fonemas.length} fonemas`);
});

// The one rule of this file that is still read from the source, on purpose: it is a rule about every file of the app
// ("no component draws a coloured side bar"), not about how one component behaves.
await prueba('18: ningún componente de la app dibuja una barra lateral de color', () => {
  const conBarra = archivos('src').filter((f) => /borderLeftWidth|borderStartWidth/.test(leer(f)) && !f.endsWith('Reticulo.tsx'));
  assert.deepEqual(conBarra, []);
});

/* ── 21, by behaviour: the real OpcionesNodo, OptionButton and AudioButton, mounted and pressed ── */

function aventura() {
  const g = { sonaron: [], elegidas: [] };
  const mundo = crearMundo({
    'src/theme/index.ts': cualquiera(),
    'expo-linear-gradient': { LinearGradient: 'LinearGradient' },
    'src/services/audio.ts': { play: async (r) => (g.sonaron.push(r), true), playSlow: async (r) => (g.sonaron.push(r), true) },
    'src/services/haptics.ts': cualquiera(),
    'src/services/media.ts': { estaLocal: () => true },
    'src/shared/hooks/useHayMedio.ts': { useHayMedio: (ruta) => Boolean(ruta) },
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => true },
    'src/shared/ui/Icon.tsx': { Icon: () => null },
    'src/shared/ui/Presionable.tsx': { Presionable: ({ children, ...p }) => mundo.jsx('Pressable', { ...p, children }) },
    'src/shared/ui/index.ts': {
      get AudioButton() { return mundo.cargar('src/shared/ui/AudioButton.tsx').AudioButton; },
      get OptionButton() { return mundo.cargar('src/shared/ui/OptionButton.tsx').OptionButton; },
    },
  });
  const { OpcionesNodo } = mundo.cargar('src/features/aventura/components/OpcionesNodo.tsx');
  const opciones = ['a', 'b', 'c'].map((x) => ({ texto: `Frase ${x}`, audio: `aud/esc/${x}_op.mp3`, puntos: 0, respuesta_audio: `aud/esc/${x}.mp3`, respuesta_texto: `Respuesta ${x}` }));
  const dibujar = (extra = {}) =>
    mundo.aplanar(mundo.montar(mundo.jsx(OpcionesNodo, { opciones, elegidaIndice: null, habilitadas: true, onElegir: (i, o) => g.elegidas.push([i, o.texto]), ...extra })));
  const tocables = (nodos) => nodos.filter((n) => n.props?.onPress && !n.props.disabled);
  /** The pressables that are not one of the three options: whatever lets the user hear an option. */
  const deEscuchar = (nodos) => tocables(nodos).filter((n) => !/^Frase [abc]/.test(n.props.accessibilityLabel ?? mundo.textoDe(n)) || /scuchar/i.test(n.props.accessibilityLabel ?? ''));
  const deOpcion = (nodos, x) => tocables(nodos).find((n) => !deEscuchar(nodos).includes(n) && mundo.textoDe(n).includes(`Frase ${x}`));
  return { g, opciones, dibujar, deEscuchar, deOpcion, mundo };
}

await prueba('21: oír una opción la hace sonar y NO la elige; tocar la opción sí la elige', async () => {
  const { g, opciones, dibujar, deEscuchar, deOpcion } = aventura();
  const arbol = dibujar();
  const botones = deEscuchar(arbol);
  assert.equal(botones.length, 3, 'cada opción debe traer su propio botón para oírla');
  for (const [i, b] of botones.entries()) {
    g.sonaron.length = 0;
    await b.props.onPress();
    assert.deepEqual(g.sonaron, [opciones[i].audio], `el botón de la opción ${i + 1} no hizo sonar su audio`);
    assert.deepEqual(g.elegidas, [], `oír la opción ${i + 1} la eligió`);
  }
  g.sonaron.length = 0;
  deOpcion(arbol, 'b').props.onPress();
  assert.deepEqual(g.elegidas, [[1, 'Frase b']], 'tocar la opción no la eligió');
  assert.deepEqual(g.sonaron, [], 'elegir una opción no debe sonar su propio audio: lo que suena es la respuesta del personaje');
});

// Spec changed on purpose (24 dec 2026, plan 02-ARREGLAR/3-A): the options that were not chosen used to stay, greyed out.
await prueba('21: al elegir, las otras dos opciones se van; queda la elegida y, justo debajo, la respuesta del personaje', () => {
  const { dibujar, mundo } = aventura();
  const frases = (arbol) => arbol.filter((n) => n.texto).map((n) => n.texto).filter((t) => /^Frase [abc]$|^LA RESPUESTA$/.test(t));
  for (const [elegida, letra] of [[0, 'a'], [1, 'b'], [2, 'c']]) {
    const arbol = dibujar({ elegidaIndice: elegida, bajoElegida: mundo.jsx('Text', { children: 'LA RESPUESTA' }) });
    assert.deepEqual(frases(arbol), [`Frase ${letra}`, 'LA RESPUESTA'], `con la opción ${elegida + 1} elegida`);
  }
  const sinElegir = dibujar({ bajoElegida: mundo.jsx('Text', { children: 'LA RESPUESTA' }) });
  assert.deepEqual(frases(sinElegir), ['Frase a', 'Frase b', 'Frase c'], 'sin elegir se ven las tres y ninguna respuesta');
});

/* ── 21, the whole screen: the real AventuraScreen and useAventura on the real first scenario ── */

async function pantallaAventura() {
  const { conRutasDeAudio } = await importarTs('src/data/escenariosRutas.ts');
  const { estadoInicial } = await importarTs('src/domain/aventura.ts');
  const escenario = conRutasDeAudio(JSON.parse(leer('assets/data/escenarios/esc_01.json')));
  const g = { solas: [], tocadas: [], pendientes: [], bloque: null };
  const datos = { escenario, avanceInicial: estadoInicial(escenario.id) };
  /** What plays by itself goes through playAndWait and only ends when the test says so; a tapped button uses play. */
  const audio = {
    playAndWait: (r) => (g.solas.push(r), new Promise((fin) => g.pendientes.push(fin))),
    play: async (r) => (g.tocadas.push(r), true),
    playSlow: async (r) => (g.tocadas.push(r), true),
    stop() {},
  };
  const caja = (nombre) => ({ children }) => mundo.jsx(nombre, { children });
  const mundo = crearMundo({
    'src/theme/index.ts': cualquiera(),
    'expo-linear-gradient': { LinearGradient: 'LinearGradient' },
    '@react-navigation/native': { useRoute: () => ({ params: { escenarioId: escenario.id } }), useNavigation: () => ({ goBack() {} }) },
    'src/services/audio.ts': audio,
    'src/services/haptics.ts': cualquiera(),
    'src/services/media.ts': { estaLocal: () => true },
    'src/data/escenarios.ts': { getEscenario: () => escenario },
    'src/data/repos/aventura.ts': { getAvanceEscenario: async () => null, guardarAvanceEscenario: async () => {}, reiniciarEscenario: async () => {} },
    'src/data/repos/progreso.ts': { touchStreak: async () => {} },
    'src/estado/useAuthStore.ts': { useAuthStore: (sel) => sel({ user: { id: 1 } }) },
    'src/shared/hooks/useCarga.ts': { useCarga: () => ({ datos, estado: 'listo', demora: false, reintentar() {} }) },
    'src/shared/hooks/useCortarAudioAlSalir.ts': { useCortarAudioAlSalir() {} },
    'src/shared/hooks/useHayMedio.ts': { useHayMedio: (ruta) => Boolean(ruta) },
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => true },
    'src/shared/ui/Icon.tsx': { Icon: () => null },
    'src/shared/ui/Presionable.tsx': { Presionable: ({ children, ...p }) => mundo.jsx('Pressable', { ...p, children }) },
    'src/shared/ui/esqueleto/index.ts': { Hueso: () => null, HuesoBoton: () => null, ProveedorEsqueleto: () => null },
    'src/features/aventura/components/EscenaActo.tsx': { EscenaActo: () => null },
    'src/features/aventura/components/BloqueShadowing.tsx': { BloqueShadowing: (p) => ((g.bloque = p), null) },
    'src/features/aventura/components/VistaFinalAventura.tsx': { VistaFinalAventura: () => null },
    'src/shared/ui/index.ts': {
      get AudioButton() { return mundo.cargar('src/shared/ui/AudioButton.tsx').AudioButton; },
      get OptionButton() { return mundo.cargar('src/shared/ui/OptionButton.tsx').OptionButton; },
      Button: ({ label, onPress, disabled }) => mundo.jsx('Pressable', { onPress, disabled, accessibilityLabel: label, children: mundo.jsx('Text', { children: label }) }),
      Card: caja('Card'), Screen: caja('Screen'), Header: () => null, ProgressBar: () => null, EmptyState: () => null,
      Carga: ({ carga, children }) => children(carga.datos),
    },
  });
  const { AventuraScreen } = mundo.cargar('src/features/aventura/screens/AventuraScreen.tsx');
  /** Draws, lets promises and effects settle, and draws again until nothing moves. */
  const dibujar = async () => {
    let arbol = mundo.montar(mundo.jsx(AventuraScreen, {}));
    for (let k = 0; k < 20; k++) {
      for (let m = 0; m < 10; m++) await new Promise((r) => setImmediate(r));
      if (!mundo.sucio()) break;
      arbol = mundo.montar(mundo.jsx(AventuraScreen, {}));
    }
    return mundo.aplanar(arbol);
  };
  const terminarLoQueSuena = () => g.pendientes.splice(0).forEach((fin) => fin(true));
  return { g, escenario, dibujar, terminarLoQueSuena, mundo };
}

await prueba('21: al elegir, la respuesta del personaje suena sola y queda bajo la opción con su botón para repetirla', async () => {
  const { g, escenario, dibujar, terminarLoQueSuena, mundo } = await pantallaAventura();
  const nodo = escenario.actos[0].nodos[0];
  await dibujar();
  assert.deepEqual(g.solas, [nodo.audio], 'al abrir el nodo debe sonar solo el personaje');
  terminarLoQueSuena();
  let arbol = await dibujar();
  const textos = (a) => a.filter((n) => n.texto).map((n) => n.texto);
  for (const o of nodo.opciones) assert.ok(!textos(arbol).includes(o.respuesta_texto), 'se ve una respuesta antes de elegir');

  for (const [i, elegida] of nodo.opciones.entries()) {
    if (i > 0) continue; // one choice per mounted screen: the node moves on after it
    const boton = arbol.find((n) => n.props?.onPress && !n.props.disabled && !/scuchar/i.test(n.props.accessibilityLabel ?? '') && mundo.textoDe(n).includes(elegida.texto));
    assert.ok(boton, 'la opción no se puede tocar cuando termina de hablar el personaje');
    g.solas.length = 0;
    boton.props.onPress();
    arbol = await dibujar();
    assert.deepEqual(g.solas, [elegida.respuesta_audio], 'al elegir no sonó sola la respuesta del personaje a ESA opción');
    assert.deepEqual(g.tocadas, [], 'elegir no debe sonar nada más');

    const orden = textos(arbol);
    const iOpcion = orden.indexOf(elegida.texto);
    const iRespuesta = orden.indexOf(elegida.respuesta_texto);
    // Spec changed on purpose (24 dec 2026): the other two options leave the screen once one is chosen.
    assert.ok(iOpcion >= 0 && iRespuesta > iOpcion, 'la respuesta no quedó debajo de la opción elegida');
    for (const otra of nodo.opciones.filter((o) => o !== elegida)) assert.ok(!orden.includes(otra.texto), 'una opción que no se eligió sigue en pantalla');
    for (const otra of nodo.opciones.filter((o) => o !== elegida)) assert.ok(!orden.includes(otra.respuesta_texto), 'se ve la respuesta de una opción que no se eligió');

    const repetir = arbol.filter((n) => n.props?.onPress && !n.props.disabled);
    let repitio = false;
    for (const b of repetir) {
      g.tocadas.length = 0;
      await b.props.onPress();
      if (g.tocadas.length === 1 && g.tocadas[0] === elegida.respuesta_audio) repitio = true;
    }
    assert.ok(repitio, 'no hay un botón que vuelva a hacer sonar la respuesta del personaje');
  }
});

/* ── Aventura, "your turn": hear the line first, repeat after (plan 02-ARREGLAR/3-B, 24 dec 2026) ── */

await prueba('aventura: en «tu turno» la frase suena sola antes de repetir, y las repeticiones esperan a que termine', async () => {
  const { g, escenario, dibujar, terminarLoQueSuena, mundo } = await pantallaAventura();
  const nodo = escenario.actos[0].nodos[0];
  const elegida = nodo.opciones[0];
  await dibujar();
  terminarLoQueSuena();
  const arbol = await dibujar();
  const boton = arbol.find((n) => n.props?.onPress && !n.props.disabled && !/scuchar/i.test(n.props.accessibilityLabel ?? '') && mundo.textoDe(n).includes(elegida.texto));
  g.solas.length = 0;
  boton.props.onPress();
  await dibujar();
  assert.deepEqual(g.solas, [elegida.respuesta_audio]);
  assert.equal(g.bloque, null, 'el turno de repetir salió antes de que el personaje terminara de contestar');

  terminarLoQueSuena();
  await dibujar();
  assert.deepEqual(g.solas, [elegida.respuesta_audio, elegida.audio], 'la frase que hay que repetir no sonó sola al llegar el turno');
  assert.ok(g.bloque, 'no salió el turno de repetir');
  assert.equal(g.bloque.oyendo, true, 'mientras suena la frase, el bloque debe decir que se está oyendo');
  assert.equal(g.bloque.audio, elegida.audio, 'el bloque no recibe el audio de la frase elegida');
  assert.equal(g.bloque.ronda, 1);
  assert.equal(g.bloque.completo, false);

  terminarLoQueSuena();
  await dibujar();
  assert.equal(g.bloque.oyendo, false, 'la frase ya terminó y el bloque sigue «oyendo»: las repeticiones nunca arrancarían');
  assert.deepEqual(g.tocadas, [], 'nada de esto es un botón tocado');
});

await prueba('aventura: el botón de oír la frase sale solo si su audio existe y está en el teléfono, y hace sonar ese audio', () => {
  const g = { sonaron: [], hay: true };
  const mundo = crearMundo({
    'src/theme/index.ts': cualquiera(),
    'src/shared/hooks/useHayMedio.ts': { useHayMedio: (ruta) => Boolean(ruta) && g.hay },
    'src/shared/ui/fx/PuntosRepeticion.tsx': { PuntosRepeticion: () => null },
    'src/shared/ui/index.ts': {
      AudioButton: ({ path, label }) => mundo.jsx('Pressable', { accessibilityLabel: label, onPress: () => g.sonaron.push(path), children: mundo.jsx('Text', { children: label }) }),
      Button: ({ label, onPress }) => mundo.jsx('Pressable', { onPress, accessibilityLabel: label, children: mundo.jsx('Text', { children: label }) }),
      Card: ({ children }) => mundo.jsx('Card', { children }),
    },
  });
  const { BloqueShadowing } = mundo.cargar('src/features/aventura/components/BloqueShadowing.tsx');
  const base = { opcionTexto: 'Could I get a coffee?', ronda: 1, activo: true, completo: false, esUltimoPaso: false, onAlternar() {}, onSiguiente() {} };
  const dibujar = (extra) => mundo.aplanar(mundo.montar(mundo.jsx(BloqueShadowing, { ...base, ...extra })));
  const deOir = (arbol) => arbol.filter((n) => n.props?.onPress && /scuchar/i.test(n.props.accessibilityLabel ?? ''));
  const textos = (arbol) => arbol.filter((n) => n.texto).map((n) => n.texto).join(' | ');

  const con = dibujar({ audio: 'aud/esc/esc01_a1n1_a_op.mp3' });
  assert.equal(deOir(con).length, 1, 'con audio debe haber un botón para oír la frase');
  deOir(con)[0].props.onPress();
  assert.deepEqual(g.sonaron, ['aud/esc/esc01_a1n1_a_op.mp3']);
  assert.match(textos(con), /Could I get a coffee\?/);
  assert.match(textos(con), /Repite en voz alta/);
  assert.match(textos(con), /Repetición 1 de 3/);

  assert.equal(deOir(dibujar({ audio: null })).length, 0, 'sin audio no debe salir un botón muerto');
  assert.equal(deOir(dibujar({})).length, 0, 'sin audio no debe salir un botón muerto');
  g.hay = false;
  assert.equal(deOir(dibujar({ audio: 'aud/esc/esc01_a1n1_a_op.mp3' })).length, 0, 'si el audio no está en el teléfono, el botón no sale');
  g.hay = true;

  const oyendo = textos(dibujar({ audio: 'aud/esc/esc01_a1n1_a_op.mp3', oyendo: true }));
  assert.match(oyendo, /Escucha primero/);
  assert.doesNotMatch(oyendo, /Repetición 1 de 3/, 'mientras se oye la frase todavía no se cuenta ninguna repetición');
});

console.log(`\ncheck:fixes-ui ${total} pruebas ok`);
