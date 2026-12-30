/**
 * Los 8 detalles que dejó la prueba en modo avión del APK 19 (30 dic 2026): npm run check:detalles-avion
 *
 *  1. Descargas dice que está revisando desde el primer cuadro: no se queda en blanco.
 *  2. Hablar con Wero sin red no invita a tocar el micrófono apagado.
 *  3. Practica una palabra nunca sugiere algo mal dicho.
 *  4. Clips sin red no pide el permiso de YouTube ni abre el video.
 *  5. En Clips el aviso sin conexión no va pegado al buscador.
 *  6. En el mapa de la boca ningún punto tapa «cerrada» ni «abierta».
 *  7. Ninguna ficha dice que una vocal es la única que ya traes.
 *  8. Descargas con todo guardado no habla de escoger packs.
 *  9. Practica una palabra solo sugiere lo corregido desde el Worker 520c098c: antes adivinaba («like an arco» → «like a dog»).
 */
import assert from 'node:assert/strict';
import { importarTs, leer } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}
const caja = ({ children }) => children ?? null;
const nada = () => null;
const RN = { View: 'View', Text: 'Text', StyleSheet: { create: (x) => x } };
const TEMA = { color: cualquiera(), font: cualquiera(), radius: cualquiera(), space: { sm: 8, md: 12, lg: 16 }, layout: { screenPad: 16 } };
const plano = (style) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));
const ver = (m, Pantalla, props = {}) => {
  const nodos = m.aplanar(m.montar(m.jsx(Pantalla, props)));
  return { nodos, texto: nodos.map((n) => n.texto ?? '').join(' ') };
};

function descargas(s) {
  const m = crearMundo({
    'react-native': RN,
    'src/theme/index.ts': TEMA,
    'src/shared/ui/index.ts': { Screen: caja, Card: caja, Header: nada, Icon: nada, Button: nada, EmptyState: nada, ProgressBar: nada, Carga: ({ carga, children }) => (carga.estado === 'listo' ? children(carga.datos) : null) },
    'src/features/ajustes/components/AvanceBorrado.tsx': { AvanceBorrado: nada },
    'src/features/ajustes/components/ContadorDescarga.tsx': { ContadorDescarga: nada },
    'src/features/ajustes/components/TarjetaPaquete.tsx': { TarjetaPaquete: nada },
    'src/services/fallas.ts': { sinEsperar() {} },
    'src/shared/hooks/usePaquete.ts': { usePaquete: () => ({ fase: s.fase }) },
    'src/features/ajustes/hooks/useDescargas.ts': {
      todoIncluido: () => Boolean(s.incluido),
      useDescargas: () => ({ nav: {}, progress: {}, errors: {}, packs: [{ id: 'a', nombre: 'Pack a', total_entradas: 1, peso_mb: 1 }], enTelefono: () => true, carga: { estado: s.estado, datos: new Set() }, borrado: null, hoja: null }),
    },
  });
  return ver(m, m.cargar('src/features/ajustes/screens/DownloadsScreen.tsx').DownloadsScreen).texto;
}

await prueba('1. Descargas dice que está revisando desde el primer cuadro, y lo quita al terminar', () => {
  assert.match(descargas({ estado: 'cargando', fase: 'quieto' }), /Revisando lo que ya está en tu teléfono/);
  for (const estado of ['listo', 'error']) assert.doesNotMatch(descargas({ estado, fase: 'quieto' }), /Revisando/);
});

await prueba('2. Hablar con Wero sin red no invita a tocar; con red, sí', () => {
  const m = crearMundo({ 'react-native': RN, 'src/theme/index.ts': TEMA, 'src/shared/ui/index.ts': { Button: nada } });
  const { InicioVoz } = m.cargar('src/features/conversacion/components/InicioVoz.tsx');
  const texto = (sinRed) => ver(m, InicioVoz, { palabra: '', minutos: '', plan: '', queda: 1, sinRed }).texto;
  assert.doesNotMatch(texto(true), /Toca para empezar/);
  assert.match(texto(true), /Conéctate a internet para empezar/);
  assert.match(texto(false), /Toca para empezar/);
  assert.match(leer('src/features/conversacion/screens/ConversacionVozScreen.tsx'), /<InicioVoz[^>]*\bsinRed=\{sinRed\}/, 'la pantalla le dice si hay red');
});

await prueba('3. Practica una palabra no sugiere correcciones sin verbo ni lo que la persona dijo mal', async () => {
  const { sugerencias } = await importarTs('src/domain/palabraVoz.ts');
  const plática = (inicio, ...pares) => ({ inicio, lineas: [{ id: 1, quien: 'tu', texto: 't', cerrada: true, errores: pares.map(([dijo, correcto]) => ({ clase: 'error', dijo, correcto, porque: 'p' })) }] });
  const de = (...pares) => sugerencias([plática(1, ...pares)], []);
  assert.deepEqual(de(['Tú mi hermano', 'You my brother']), [], 'el caso real');
  assert.deepEqual(de(['Tú mi hermano', "You're my brother"]), ["You're my brother"], 'la buena sí se sugiere');
  for (const mala of ['He a doctor', 'but they my friends', 'We the best', 'you an artist']) assert.deepEqual(de(['x', mala]), [], mala);
  for (const buena of ['my brother', 'I like my job', 'She has a dog', 'it depends', 'tell the truth']) assert.deepEqual(de(['x', buena]), [buena], buena);
  assert.deepEqual(sugerencias([plática(1, ['he go', 'he goes']), plática(2, ['x', 'He go'])], []), ['he goes'], 'lo marcado como error en otra plática tampoco');
});

function clips(s) {
  const m = crearMundo({
    'react-native': { ...RN, SectionList: ({ sections, renderItem }) => sections.flatMap((section) => section.data.map((item) => renderItem({ item, section }))) },
    '@react-navigation/native': { useNavigation: () => ({ navigate: (...a) => s.idas.push(a) }), useRoute: () => ({ params: s.params }) },
    'src/theme/index.ts': TEMA,
    'src/shared/hooks/useSinConexion.ts': { useSinConexion: () => s.sinRed },
    'src/shared/ui/HojaConsentimiento.tsx': { useConsentimiento: () => ({ pedir: async (que) => (s.pedidos.push(que), true), hoja: null }) },
    'src/features/clips/hooks/useClips.ts': { GRUPO_SUELTAS: 'Sueltas', useClips: () => ({ carga: {}, grupos: [{ titulo: 'Serie', data: [{ id: 'c1', video: 'v' }] }], consulta: '', setConsulta() {} }) },
    'src/features/clips/components/FilaClip.tsx': { FilaClip: ({ clip, onAbrir }) => m.jsx('Fila', { onPress: () => onAbrir(clip.id) }) },
    'src/shared/ui/Buscador.tsx': { Buscador: nada },
    'src/shared/ui/SectionTitle.tsx': { SectionTitle: nada },
    'src/shared/ui/index.ts': { Screen: caja, Header: nada, EmptyState: nada, SectionTitle: nada, Buscador: nada, NotaInfo: caja, Carga: ({ children }) => children({ caidos: {}, avance: new Map() }) },
  });
  return ver(m, m.cargar('src/features/clips/screens/ClipsScreen.tsx').ClipsScreen);
}
const respiro = () => new Promise((r) => setTimeout(r, 5));

await prueba('4. Clips sin red: ni pide el permiso de YouTube ni abre el video, y lo dice; con red, sí', async () => {
  for (const params of [undefined, { abrir: { clipId: 'c1' } }]) {
    const s = { sinRed: true, idas: [], pedidos: [], params };
    const p = clips(s);
    p.nodos.find((n) => n.type === 'Fila').props.onPress();
    await respiro();
    assert.deepEqual([s.pedidos, s.idas], [[], []], params ? 'al seguir desde Inicio' : 'al tocar');
    assert.match(p.texto, /Los videos necesitan internet y no hay conexión/);
  }
  const s = { sinRed: false, idas: [], pedidos: [] };
  const p = clips(s);
  p.nodos.find((n) => n.type === 'Fila').props.onPress();
  await respiro();
  assert.deepEqual([s.pedidos, s.idas], [['youtube'], [['Clip', { clipId: 'c1', linea: undefined }]]]);
  assert.doesNotMatch(p.texto, /internet/);
});

await prueba('5. Clips: hay aire entre el buscador y el aviso', () => {
  const aviso = clips({ sinRed: true, idas: [], pedidos: [] }).nodos.find((n) => n.props?.accessibilityLiveRegion);
  assert.ok(plano(aviso.props.style).marginTop >= 8);
});

await prueba('6. El mapa de la boca: los puntos no tapan «cerrada» ni «abierta», ni al latir', () => {
  const valor = (v) => ({ get: () => v, set() {} });
  const ANCHO = 392;
  const m = crearMundo({
    'react-native': { ...RN, useWindowDimensions: () => ({ width: ANCHO }) },
    'react-native-svg': { default: caja, __esModule: true, Svg: caja, Polygon: nada, Line: nada },
    'react-native-reanimated': { default: { View: 'Animada' }, __esModule: true, useSharedValue: valor, useAnimatedStyle: (f) => f(), withDelay: nada, withSpring: nada, interpolate: () => 0, Extrapolation: {} },
    'src/theme/index.ts': { ...TEMA, motionDuration: { lento: 1 }, motionSpring: {} },
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => true },
  });
  const { MapaBoca } = m.cargar('src/features/sonidos/components/MapaBoca.tsx');
  const LATE = Number(/const LATIDO = ([\d.]+)/.exec(leer('src/features/sonidos/components/MapaBoca.tsx'))[1]);
  const RADIO = Number(/const RADIO_PUNTO = (\d+)/.exec(leer('src/features/sonidos/components/MapaBoca.tsx'))[1]);
  for (const ipa of ['/iː/', '/uː/', '/ʊ/', '/ɑː/', '/ɒ/', '/ɔː/']) {
    const { nodos } = ver(m, MapaBoca, { ipa, esActual: true, voz: { pos: valor(0), activa: valor(0) } });
    const eje = (t) => plano(nodos.filter((n) => m.textoDe(n) === t).at(0).props.style);
    const u = plano(nodos.find((n) => n.type === 'View' && m.textoDe(n) === 'u').props.style);
    const punto = plano(nodos.find((n) => n.type === 'Animada').props.style).transform;
    const orilla = Math.max(u.left + u.width, punto[0].translateX + RADIO + RADIO * (1 + LATE));
    for (const t of ['cerrada', 'abierta']) {
      assert.ok(eje(t).left >= orilla, `${ipa}: «${t}» empieza en ${eje(t).left} y el punto llega a ${orilla}`);
      // 42 dp: what «cerrada» measured on the POCO.
      assert.ok(eje(t).left + 42 <= ANCHO - 2 * TEMA.layout.screenPad, `«${t}» se sale del mapa`);
    }
  }
});

await prueba('7. Ninguna ficha dice ser la única vocal que ya traes: hay varias que existen en español', () => {
  const { fonemas } = JSON.parse(leer('assets/data/fonemas.json'));
  const vocales = fonemas.filter((f) => f.tipo === 'vocal_simple');
  assert.ok(vocales.filter((f) => f.existe_en_espanol).length > 1);
  for (const f of vocales) assert.doesNotMatch(JSON.stringify(f), /única vocal/i, f.nombre);
});

await prueba('8. Descargas con todo guardado no habla de escoger packs; si falta algo, sí', () => {
  assert.doesNotMatch(descargas({ estado: 'listo', fase: 'completo' }), /decides|escog/);
  assert.match(descargas({ estado: 'listo', fase: 'quieto' }), /Lo único que decides aquí/);
  assert.match(descargas({ estado: 'listo', fase: 'completo', incluido: true }), /No hay nada que descargar/);
});

await prueba('9. Practica una palabra no sugiere correcciones de antes del Worker 520c098c; las de después, sí', async () => {
  const { CORRECTOR_CONFIABLE_DESDE: DESDE } = await importarTs('src/domain/palabraVoz.ts');
  const platica = (inicio, dijo, correcto) => ({ inicio, lineas: [{ id: 1, quien: 'tu', texto: 't', cerrada: true, errores: [{ clase: 'error', dijo, correcto, porque: 'p' }] }] });
  // The talk of 19:05 on 29 dec, still with Worker 7a5ecaf4.
  const vieja = platica(Date.UTC(2026, 11, 30, 1, 5), 'like working like an arco', 'like a dog');
  const sugeridas = async (historial) => {
    const m = crearMundo({
      'react-native': RN,
      'src/data/repos/palabraAzar.ts': { palabraAlAzar: async () => null },
      'src/estado/useAuthStore.ts': { useAuthStore: (f) => f({ user: { id: 1 } }) },
      'src/services/fallas.ts': { sinEsperar() {} },
      'src/services/historialVoz.ts': { leerHistorialVoz: async () => historial },
      'src/services/palabrasDificiles.ts': { leerDificiles: async () => [], guardarDificiles: async () => {} },
    });
    const { usePracticaPalabra } = m.cargar('src/features/conversacion/hooks/usePracticaPalabra.ts');
    let vistas;
    const Lista = () => ((vistas = usePracticaPalabra().sugeridas), null);
    const elemento = m.jsx(Lista, {});
    m.montar(elemento);
    await respiro();
    m.montar(elemento);
    return vistas;
  };
  assert.deepEqual(await sugeridas([vieja]), []);
  assert.deepEqual(await sugeridas([vieja, platica(DESDE, 'I goes', 'I go')]), ['I go']);
});

console.log(`check-detalles-avion: ${total} pruebas en verde`);
