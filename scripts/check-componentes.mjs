/**
 * Falla si los componentes del diseño nuevo pierden lo que los hace usables, montándolos de verdad:
 *  - todo par de `tono` y todo texto de Chip, Button y Badge pasa 4.5:1 sobre su fondo;
 *  - lo que se toca mide 44 dp o más, aunque se vea más chico;
 *  - presionar, deshabilitar y elegir llegan al lector de pantalla y al dedo.
 *
 *   npm run check:componentes
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { crearMundo } from './lib/montar.mjs';
import { contraste } from './lib/contraste.mjs';

const TOQUE_MIN = 44;
const TEXTO_MIN = 4.5;

const StyleSheet = { create: (x) => x, absoluteFill: {}, hairlineWidth: 1, flatten: (x) => x };
const mundo = crearMundo({
  'react-native': { View: 'View', Text: 'Text', TextInput: 'TextInput', FlatList: ({ data, renderItem, keyExtractor }) => data.map((item, index) => ({ ...renderItem({ item, index }), key: keyExtractor(item) })), ActivityIndicator: 'Girando', StyleSheet, Platform: { OS: 'android', select: (o) => o.android ?? o.default } },
  'src/services/haptics.ts': { tapLight() {}, tapMedium() {} },
  'src/shared/ui/Icon.tsx': { Icon: (p) => mundo.jsx('Icon', p) },
  'src/shared/ui/Presionable.tsx': { Presionable: ({ children, ...p }) => mundo.jsx('Pressable', { ...p, children }) },
  'src/shared/ui/ProgressBar.tsx': { ProgressBar: (p) => mundo.jsx('Barra', p) },
  'src/shared/hooks/useHayMedio.ts': { useHayMedio: (ruta) => ruta !== 'falta.mp3' },
});
const { tono, layout } = mundo.cargar('src/theme/index.ts');
const ui = (archivo) => mundo.cargar(`src/shared/ui/${archivo}.tsx`);
const estilo = (n) => Object.assign({}, ...[n.props?.style].flat(Infinity).filter((e) => e && typeof e === 'object'));
const arbol = (Componente, props) => mundo.aplanar(mundo.montar(mundo.jsx(Componente, props)));
const tocables = (nodos) => nodos.filter((n) => n.type === 'Pressable');
const alto = (n) => Math.max(estilo(n).height ?? 0, estilo(n).minHeight ?? 0);
const nada = () => {};

let pruebas = 0;
function prueba(nombre, correr) {
  correr();
  pruebas++;
  console.log(`ok  ${nombre}`);
}

/** El fondo y el color del texto que de verdad se pintan: el último fondo antes del texto. */
function parDeTexto(nodos) {
  const i = nodos.findIndex((n) => n.type === 'Text');
  const fondo = nodos.slice(0, i).map((n) => estilo(n).backgroundColor).filter(Boolean).at(-1);
  return [estilo(nodos[i]).color, fondo];
}

prueba('cada par de tono se lee: 4.5:1 o más', () => {
  assert.ok(Object.keys(tono).length >= 9, 'faltan tonos del diseño');
  for (const [nombre, { fondo, texto }] of Object.entries(tono)) {
    assert.ok(contraste(fondo, texto) >= TEXTO_MIN, `${nombre}: ${contraste(fondo, texto).toFixed(2)}:1`);
  }
});

prueba('Button: las variantes con fondo se leen y miden lo del diseño', () => {
  const { Button } = ui('Button');
  for (const variant of ['primary', 'dark', 'secondary', 'danger']) {
    const nodos = arbol(Button, { label: 'Seguir', onPress: nada, variant });
    const [texto, fondo] = parDeTexto(nodos);
    assert.ok(contraste(texto, fondo) >= TEXTO_MIN, `${variant}: ${texto} sobre ${fondo}`);
    assert.equal(alto(tocables(nodos)[0]), layout.boton);
  }
  assert.ok(alto(tocables(arbol(Button, { label: 'Ver', onPress: nada, size: 'sm' }))[0]) >= TOQUE_MIN);
});

prueba('Button: deshabilitado o cargando no dispara y lo dice', () => {
  const { Button } = ui('Button');
  for (const extra of [{ disabled: true }, { loading: true }]) {
    let veces = 0;
    const [boton] = tocables(arbol(Button, { label: 'Seguir', onPress: () => veces++, ...extra }));
    boton.props.onPress();
    assert.equal(veces, 0, `${JSON.stringify(extra)}: el botón disparó`);
    assert.equal(boton.props.accessibilityState.disabled, true);
    assert.ok(estilo(boton).opacity < 1, 'no se ve apagado');
  }
});

prueba('IconButton: todos los tamaños se tocan en 44 o más y tienen nombre', () => {
  const { IconButton } = ui('IconButton');
  for (const tamano of ['xs', 'sm', 'md', 'lg']) {
    const [boton] = tocables(arbol(IconButton, { icono: 'back', etiqueta: 'Atrás', onPress: nada, tamano }));
    assert.ok(estilo(boton).width >= TOQUE_MIN && estilo(boton).height >= TOQUE_MIN, `${tamano} se toca en menos de 44`);
    assert.equal(boton.props.accessibilityLabel, 'Atrás');
  }
});

prueba('Badge: cada tono se lee', () => {
  const { Badge } = ui('Badge');
  for (const tone of ['neutral', 'warn', 'strong', 'accent', 'good', 'dark']) {
    const [texto, fondo] = parDeTexto(arbol(Badge, { label: 'Repaso', tone }));
    assert.ok(contraste(texto, fondo) >= TEXTO_MIN, `${tone}: ${texto} sobre ${fondo}`);
  }
});

prueba('Chip: activo e inactivo se leen, se tocan en 44 o más y dicen si están elegidos', () => {
  const { Chip, FilaChips } = ui('Chip');
  for (const activo of [true, false]) {
    const nodos = arbol(Chip, { label: 'Todas', activo, onPress: nada });
    const [chip] = tocables(nodos);
    assert.ok(alto(chip) >= TOQUE_MIN, 'el chip se toca en menos de 44');
    assert.equal(chip.props.accessibilityState.selected, activo);
    const [texto, fondo] = parDeTexto(nodos);
    assert.ok(contraste(texto, fondo) >= TEXTO_MIN, `activo ${activo}: ${texto} sobre ${fondo}`);
  }
  let elegido = '';
  const opciones = [{ id: 'todas', label: 'Todas' }, { id: 'clips', label: 'Clips' }];
  const chips = tocables(arbol(FilaChips, { opciones, valor: 'todas', onCambio: (id) => (elegido = id) }));
  assert.deepEqual(chips.map((c) => c.props.accessibilityState.selected), [true, false]);
  chips[1].props.onPress();
  assert.equal(elegido, 'clips');
});

prueba('Fila: con acción es botón con flecha; sin acción no se toca; ListaFilas separa sin sobrar líneas', () => {
  const { Fila, ListaFilas } = ui('Fila');
  const con = arbol(Fila, { titulo: 'Clips', detalle: 'Escenas', onPress: nada });
  assert.equal(tocables(con)[0].props.accessibilityLabel, 'Clips. Escenas');
  assert.ok(alto(tocables(con)[0]) >= TOQUE_MIN);
  assert.ok(con.some((n) => n.type === 'Icon' && n.props.name === 'chevron-right'), 'perdió la flecha');
  const sin = arbol(Fila, { titulo: 'Clips' });
  assert.equal(tocables(sin).length, 0);
  assert.ok(!sin.some((n) => n.type === 'Icon'), 'una fila sin acción lleva flecha');
  const filas = [1, 2, 3].map((n) => mundo.jsx(Fila, { titulo: `Fila ${n}` }, n));
  const lineas = arbol(ListaFilas, { children: [filas[0], null, filas[1], false, filas[2]] }).filter((n) => estilo(n).height === 1);
  assert.equal(lineas.length, 2, 'tres filas llevan dos líneas');
});

prueba('BotonMicrofono: grabando cambia de ícono, de color y de nombre', () => {
  const { BotonMicrofono } = ui('BotonMicrofono');
  const ver = (props) => {
    const nodos = arbol(BotonMicrofono, { onPress: nada, ...props });
    return { boton: tocables(nodos)[0], icono: nodos.find((n) => n.type === 'Icon').props.name, fondos: nodos.map((n) => estilo(n).backgroundColor).filter(Boolean).join() };
  };
  const quieto = ver({});
  const grabando = ver({ grabando: true });
  assert.equal(quieto.icono, 'microphone');
  assert.equal(grabando.icono, 'stop');
  assert.notEqual(quieto.fondos, grabando.fondos);
  assert.notEqual(quieto.boton.props.accessibilityLabel, grabando.boton.props.accessibilityLabel);
  assert.equal(ver({ disabled: true }).boton.props.disabled, true);
});

prueba('GrupoAudio: se toca en 44 o más y un audio que no está no se toca', () => {
  const { GrupoAudio } = ui('GrupoAudio');
  const control = (ruta) => ({ clave: ruta, etiqueta: 'Escuchar', descripcion: 'Escuchar', icono: 'play', ruta, lento: false, suena: false });
  const [hay, falta] = tocables(arbol(GrupoAudio, { controles: [control('hay.mp3'), control('falta.mp3')], alSonar: nada }));
  assert.ok(alto(hay) >= TOQUE_MIN);
  assert.equal(hay.props.disabled, false);
  assert.equal(falta.props.disabled, true);
});

prueba('AvanceSesion: un trazo por paso, y una barra cuando son demasiados', () => {
  const { AvanceSesion } = ui('AvanceSesion');
  const trazos = (props) => arbol(AvanceSesion, props).filter((n) => estilo(n).height === 6).map((n) => estilo(n).backgroundColor);
  const cinco = trazos({ hechos: 2, total: 5 });
  assert.equal(cinco.length, 5);
  assert.equal(cinco[0], cinco[1]);
  assert.equal(new Set(cinco).size, 3, 'hecho, actual y pendiente tienen que verse distintos');
  assert.ok(arbol(AvanceSesion, { hechos: 2, total: 80 }).some((n) => n.type === 'Barra'));
  assert.equal(trazos({ hechos: 2, total: 80 }).length, 0);
});

prueba('Buscador: el botón de vaciar solo está cuando hay texto, y vacía', () => {
  const { Buscador } = ui('Buscador');
  assert.equal(tocables(arbol(Buscador, { valor: '', onCambio: nada, pista: 'Busca' })).length, 0);
  let valor = 'touch';
  const [borrar] = tocables(arbol(Buscador, { valor, onCambio: (t) => (valor = t), pista: 'Busca' }));
  assert.ok(alto(borrar) >= TOQUE_MIN);
  borrar.props.onPress();
  assert.equal(valor, '');
});

prueba('ninguna pantalla usa el diálogo del teléfono: las preguntas son las de Wero (Confirmacion)', () => {
  const conAlert = fs
    .readdirSync('src', { recursive: true })
    .filter((f) => /\.tsx?$/.test(f) && /\bAlert\s*\.\s*(alert|prompt)\b|import[^;]*\bAlert\b[^;]*'react-native'/.test(fs.readFileSync(`src/${f}`, 'utf8')));
  assert.deepEqual(conAlert, []);
});

console.log(`check:componentes ok (${pruebas} pruebas)`);
