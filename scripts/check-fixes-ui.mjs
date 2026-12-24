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

await prueba('02: una sola decisión en el onboarding y la barra cuenta lo mismo que el texto', async () => {
  const P = await importarTs('src/domain/perfilInicial.ts');
  assert.deepEqual(P.AVISOS_INICIO.map((o) => o.porDia), [2, 4, 8]);
  assert.equal(P.TOTAL_PREGUNTAS, P.PREGUNTAS_PERFIL.length);
  assert.ok(!P.PREGUNTAS_PERFIL.includes('resumen'));
  assert.equal(P.textoProgreso(P.PREGUNTAS_PERFIL.at(-1)), `Pregunta ${P.PREGUNTAS_PERFIL.length} de ${P.PREGUNTAS_PERFIL.length}`);
  assert.match(leer('src/features/cuenta/components/ProgresoPerfil.tsx'), /\{PREGUNTAS_PERFIL\.map\(/);
  const paso = leer('src/shared/ui/PasoCuantas.tsx');
  assert.match(paso, /\{!sencillo && valor > 0 \? \(/, 'el horario sale también en el modo sencillo');
  assert.match(paso, /sencillo\s*\?\s*AVISOS_INICIO\.map/);
  assert.match(leer('src/features/cuenta/screens/OnboardingScreen.tsx'), /<PasoCuantas[^>]*\bsencillo\b/s);
  assert.doesNotMatch(leer('src/features/ajustes/screens/PerfilScreen.tsx'), /\bsencillo\b/, 'Mi perfil perdió los valores finos');
  const ajustes = leer('src/features/ajustes/components/SeccionRecordatorios.tsx');
  for (const campo of ['notifPorDia', 'notifDesde', 'notifHasta']) assert.ok(ajustes.includes(`'${campo}'`), `Ajustes no cambia ${campo}`);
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

await prueba('10: la celda actual mide lo mismo que las demás y su anillo fijo no se sale', () => {
  const celda = leer('src/features/juegos/niveles/components/CeldaNivel.tsx');
  assert.doesNotMatch(celda, /actual: \{ transform/);
  assert.doesNotMatch(celda, /scale: ESCALA_ACTUAL/);
  const anillo = leer('src/features/juegos/niveles/components/AnilloActual.tsx');
  assert.equal(Number(anillo.match(/ESCALA_ANILLO = ([\d.]+)/)[1]), 1);
  assert.ok(Number(anillo.match(/ESCALA_ONDA = ([\d.]+)/)[1]) <= 1.25);
  assert.doesNotMatch(anillo, /transform: \[\{ scale: ESCALA_ANILLO \}\]/);
});

await prueba('13: la pausa de Caída sale al centro, con velo, igual al acertar y al fallar', () => {
  const h = leer('src/features/juegos/caida/components/HojaPausa.tsx');
  assert.match(h, /<Hoja\s+visible=\{visible\}\s+posicion="centro"\s+velo="bloquea"/);
  assert.equal(h.match(/<Hoja\b/g).length, 1, 'acierto y error tienen que ser la misma tarjeta');
  assert.match(h, /label="Siguiente"/);
  const hoja = leer('src/shared/ui/Hoja.tsx');
  assert.match(hoja, /centro \? styles\.hojaCentro : styles\.hoja/);
  assert.match(hoja, /hojaCentro: \{[^}]*justifyContent: 'center'/);
});

await prueba('14: las filas de modos no llevan foto y el dato va en el flujo del texto', () => {
  const f = leer('src/features/practicar/components/FilaModo.tsx');
  assert.doesNotMatch(f, /<Image\b|imagen/);
  assert.match(f, /<Text style=\{styles\.corta\}>\{corta\}<\/Text>\s*\{meta \? \(\s*<View style=\{styles\.meta\}>/);
  assert.doesNotMatch(leer('src/features/practicar/screens/PracticeScreen.tsx'), /imagen=\{PORTADA_JUEGO/);
});

await prueba('06: el marco de Estudio es cuadrado y la imagen lo llena', () => {
  const v = leer('src/features/estudio/components/StudyCardView.tsx');
  assert.match(v, /const altoImagen = Math\.min\(anchoContenido, ventana\.height \* TOPE_ALTO_IMAGEN\);/);
  assert.match(v, /const anchoImagen = altoImagen;/);
  assert.match(v, /ancho=\{anchoImagen\}\s*alto=\{altoImagen\}/);
});

await prueba('18: ninguna tarjeta con barra lateral de color ni fondo beige', () => {
  const conBarra = archivos('src').filter((f) => /borderLeftWidth/.test(leer(f)) && !f.endsWith('Reticulo.tsx'));
  assert.deepEqual(conBarra, []);
  assert.doesNotMatch(leer('src/shared/ui/NotaInfo.tsx'), /filo/);
  const sec = leer('src/features/errores/components/SecuenciaMalentendido.tsx');
  assert.doesNotMatch(sec, /styles\.filo|styles\.velo/);
  assert.match(sec, /styles\.rotulo, styles\.rotuloMal\]\}>Lo que dices/);
  assert.match(sec, /styles\.rotulo, styles\.rotuloBien\]\}>Lo correcto/);
  const fon = leer('src/features/sonidos/components/PaginaFonema.tsx');
  assert.doesNotMatch(fon, /riskWarnSoft|bloqueAviso|bloqueAccent/);
  assert.match(fon, /<Card style=\{styles\.bloque\}>/);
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
