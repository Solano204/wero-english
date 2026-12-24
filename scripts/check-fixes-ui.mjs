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

await prueba('09: el hueco de la barra de pestañas no se puede pisar', () => {
  const s = leer('src/shared/ui/Screen.tsx');
  assert.match(s, /const reservaPestanas = altoPestanas > 0 && !footer \? \{ paddingBottom: huecoAbajo \} : null;/);
  assert.equal(s.match(/\{ paddingBottom: huecoAbajo \}, style, reservaPestanas\]/g)?.length, 4);
  for (const f of ['src/features/phrasal/screens/PhrasalScreen.tsx', 'src/features/phrasal/screens/PhrasalVerboScreen.tsx']) {
    assert.doesNotMatch(leer(f), /pantalla: \{ paddingBottom: 0 \}/, `${f} vuelve a quitar el hueco`);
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

await prueba('21: la respuesta suena sola y sale debajo de la opción elegida', () => {
  assert.match(leer('src/features/aventura/hooks/useAventura.ts'), /await audio\.playAndWait\(opcion\.respuesta_audio\);/);
  const pantalla = leer('src/features/aventura/screens/AventuraScreen.tsx');
  assert.match(pantalla, /bajoElegida=\{\s*\(fase === 'respuesta' \|\| fase === 'shadowing'\) && eleccion \?/);
  assert.match(pantalla, /<AudioButton\s+path=\{eleccion\.opcion\.respuesta_audio\}/);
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

await prueba('21: la respuesta del personaje sale justo debajo de la opción elegida', () => {
  const { dibujar, mundo } = aventura();
  for (const [elegida, letra] of [[0, 'a'], [1, 'b'], [2, 'c']]) {
    const arbol = dibujar({ elegidaIndice: elegida, bajoElegida: mundo.jsx('Text', { children: 'LA RESPUESTA' }) });
    const orden = arbol.filter((n) => n.texto).map((n) => n.texto).filter((t) => /^Frase [abc]$|^LA RESPUESTA$/.test(t));
    const esperado = ['a', 'b', 'c'].flatMap((x) => (x === letra ? [`Frase ${x}`, 'LA RESPUESTA'] : [`Frase ${x}`]));
    assert.deepEqual(orden, esperado, `con la opción ${elegida + 1} elegida`);
  }
  const sinElegir = dibujar({ bajoElegida: mundo.jsx('Text', { children: 'LA RESPUESTA' }) });
  assert.ok(!sinElegir.some((n) => n.texto === 'LA RESPUESTA'), 'sin elegir nada no hay respuesta que mostrar');
});

console.log(`\ncheck:fixes-ui ${total} pruebas ok`);
