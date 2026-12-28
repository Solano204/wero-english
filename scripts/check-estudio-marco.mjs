/**
 * The study card as the FrasesDia design draws it (the real StudyCardView, its phrase block and MarcoImagen, mounted):
 *
 *   npm run check:estudio-marco
 *
 *  - in the six exercises the image is 84×84 and sits inside the white card;
 *  - in all six it shows from the start, answered or not (Javier, 27 Dec 2026; before, two of them hid it);
 *  - all six can play the phrase, normal and slow; where that gives the answer away it counts as a hint;
 *  - once answered, right or wrong: the English phrase, its Spanish, the explanation and the sound of both languages;
 *  - the options go below the card and are the only thing that scrolls when they do not fit: the card never shrinks.
 */
import assert from 'node:assert/strict';
import { leer } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';

const LADO = 84;
const TIPOS = ['reconocer', 'escuchar', 'construir', 'completar', 'dictado', 'escribir'];
const CON_OPCIONES = ['reconocer', 'escuchar', 'completar'];

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const conResto = (o) => new Proxy(o, { get: (x, k) => (k in x ? x[k] : cualquiera()) });
/** Shared values that really keep what is set; an animated style stays a function, to be read after the image loads. */
const reanimated = conResto({
  __esModule: true,
  default: { View: 'View', Text: 'Text', ScrollView: 'ScrollView', createAnimatedComponent: (c) => c },
  Keyframe: class {
    duration() {
      return this;
    }
    delay() {
      return this;
    }
  },
  useSharedValue: (v) => ({ get: () => v, set: (n) => void (v = n) }),
  useAnimatedStyle: (fn) => ({ animado: fn }),
  withTiming: (v) => v,
  withSpring: (v) => v,
  withDelay: (_, v) => v,
});

const estilo = (n) =>
  Object.assign({}, ...[n.props?.style].flat(Infinity).filter(Boolean).map((e) => (typeof e.animado === 'function' ? e.animado() : e)));

function tarjeta(kind, { contestada = false, reducido = false, alto = 873 } = {}) {
  const caja = (nombre) => (p) => mundo.jsx(nombre, p);
  const mundo = crearMundo({
    'react-native': {
      View: 'View', Text: 'Text', ScrollView: 'ScrollView', Keyboard: { dismiss() {} },
      Platform: { OS: 'android', select: (o) => o.android ?? o.default },
      StyleSheet: { create: (x) => x, absoluteFill: {}, hairlineWidth: 1, flatten: (x) => x },
      useWindowDimensions: () => ({ width: 393, height: alto }),
    },
    'react-native-reanimated': reanimated,
    'expo-asset': { Asset: { fromModule: () => ({ width: 1024, height: 1024 }) } },
    'expo-image': { Image: 'Imagen' },
    'expo-linear-gradient': { LinearGradient: 'Degradado' },
    'react-native-svg': { __esModule: true, default: 'Svg', Defs: 'Defs', Line: 'Line', Pattern: 'Pattern', Rect: 'Rect' },
    'src/shared/ui/Icon.tsx': { Icon: () => null },
    'src/shared/ui/PuntoMundo.tsx': { PuntoMundo: () => null },
    'src/shared/ui/esqueleto/index.ts': { Hueso: () => null, ProveedorEsqueleto: () => null },
    'src/shared/ui/PrecargaImagen.tsx': { PrecargaImagen: () => null },
    'src/shared/ui/OptionButton.tsx': { OptionButton: caja('Opcion') },
    'src/shared/ui/AudioButton.tsx': { AudioButton: caja('Audio') },
    'src/shared/ui/index.ts': { Badge: caja('Badge'), RiskBadge: () => null },
    'src/shared/ui/fx/FraseKaraoke.tsx': { FraseKaraoke: caja('Karaoke') },
    'src/shared/ui/fx/OndaVoz.tsx': { OndaVoz: caja('Onda') },
    'src/shared/ui/fx/useVozEnVivo.ts': { useVozEnVivo: () => ({ duracion: 1 }) },
    'src/shared/ui/fx/useDesfaseVentana.ts': { useDesfaseVentana: () => ({ alAcomodar() {}, desfase: { x: 0, y: 0 }, ref: { current: null } }) },
    'src/shared/hooks/useEfectoResultado.ts': { useEfectoResultado: () => ({ estilo: {}, disparar() {} }) },
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => reducido },
    'src/shared/hooks/useHayMedio.ts': { useHayMedio: () => true },
    'src/services/media.ts': { imageSource: () => 1, CACHE_IMAGEN: 'disk' },
    'src/services/marcas.ts': { marcasDe: () => null },
    'src/services/audio.ts': { play: async () => true, stop() {} },
    'src/features/estudio/components/PalabraVoladora.tsx': { PalabraVoladora: () => null },
    'src/features/estudio/components/TileBuilder.tsx': { TileBuilder: caja('Fichas') },
    'src/features/estudio/components/ZonaEscribir.tsx': { ZonaEscribir: caja('Escribir') },
  });
  const { StudyCardView } = mundo.cargar('src/features/estudio/components/StudyCardView.tsx');
  const { color } = mundo.cargar('src/theme/index.ts');
  const conOpciones = CON_OPCIONES.includes(kind);
  const card = {
    entry: { id: 7, phrase: 'Pie in the sky', phrase_tts: 'Pie in the sky', ipa: '/paɪ/', spanish_main: 'Castillos en el aire', imagen: 'img/7.webp', mundo: 'calle', vulgaridad: 0, audio_en: 'aud/7_en.mp3' },
    state: { repeticiones: 0, ultimo_repaso: null },
    kind,
    options: conOpciones ? ['pie', 'dos', 'tres', 'cuatro'] : kind === 'construir' ? ['Pie', 'in'] : [],
    answer: 'pie',
    isRelearn: false,
  };
  const nodos = mundo.aplanar(
    mundo.montar(mundo.jsx(StudyCardView, { card, locked: contestada, chosen: contestada ? 'pie' : null, autoAudio: false, onAnswer() {}, onChoose() {}, children: contestada ? mundo.jsx('Explicacion', {}) : null }))
  );
  const dentro = (n) => mundo.aplanar(n.hijos ?? []);
  const blanca = nodos.find((n) => n.type === 'View' && n.props.style && estilo(n).backgroundColor === color.cardVidrio);
  return { nodos, dentro, blanca, texto: mundo.textoDe };
}

/** What the person sees of the image once it has loaded: 0 is nothing. */
function visible(t) {
  const imagen = t.nodos.find((n) => n.type === 'Imagen');
  assert.ok(imagen, 'la tarjeta no pinta la imagen');
  imagen.props.onLoad({ source: { width: 1024, height: 1024 } });
  return t.nodos
    .filter((n) => n.type === 'View' && t.dentro(n).includes(imagen))
    .reduce((o, n) => o * (estilo(n).opacity ?? 1), 1);
}

prueba('en los seis ejercicios la imagen mide 84×84 y va dentro de la tarjeta blanca', () => {
  for (const kind of TIPOS) {
    for (const alto of [640, 873]) {
      const t = tarjeta(kind, { alto });
      assert.ok(t.blanca, `${kind}: no hay tarjeta blanca`);
      const marco = t.dentro(t.blanca).find((n) => n.type === 'View' && t.dentro(n).some((h) => h.type === 'Imagen') && estilo(n).width);
      assert.ok(marco, `${kind}: la imagen no está dentro de la tarjeta`);
      assert.deepEqual([estilo(marco).width, estilo(marco).height], [LADO, LADO], `${kind} con ventana de ${alto}`);
    }
  }
});

prueba('en los seis ejercicios la imagen se ve desde el inicio, contestada o no', () => {
  for (const kind of TIPOS) {
    for (const reducido of [false, true]) {
      for (const contestada of [false, true]) {
        assert.equal(visible(tarjeta(kind, { reducido, contestada })), 1, `${kind}: contestada ${contestada}`);
      }
    }
  }
});

prueba('los seis ejercicios se pueden oír, normal y lento; si el audio da la respuesta, cuenta como pista', () => {
  for (const kind of TIPOS) {
    const pistas = [];
    const t = tarjeta(kind, { onAnswer: (...a) => pistas.push(a[2]) });
    const audios = t.dentro(t.blanca).filter((n) => n.type === 'Audio');
    assert.deepEqual(audios.map((a) => [a.props.path, Boolean(a.props.slow)]), [['aud/7_en.mp3', false], ['aud/7_en.mp3', true]], kind);
    assert.equal(Boolean(audios[0].props.onBeforePlay), kind === 'completar' || kind === 'escribir', `${kind}: pista`);
  }
});

prueba('ya contestada: la frase en inglés, su español, la explicación y cómo suenan las dos', () => {
  const entry = { id: 7, phrase: 'Pie in the sky', spanish_main: 'Castillos en el aire', note: 'Algo que no va a pasar.', audio_en: 'aud/7_en.mp3', audio_es: 'aud/7_es.mp3' };
  const caja = (nombre) => (p) => mundo.jsx(nombre, p);
  const mundo = crearMundo({
    'react-native-reanimated': reanimated,
    'src/theme/index.ts': cualquiera(),
    'src/shared/ui/Icon.tsx': { Icon: () => null },
    'src/shared/ui/Button.tsx': { Button: caja('Boton') },
    'src/shared/ui/IconButton.tsx': { IconButton: () => null },
    'src/shared/ui/BotonNota.tsx': { BotonNota: () => null },
    'src/shared/ui/AudioButton.tsx': { AudioButton: caja('Audio') },
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => true },
    'src/features/estudio/hooks/useEnMazo.ts': { useEnMazo: () => ({ enMazo: false, alternar() {} }) },
    'src/services/audio.ts': { waitUntilDone: async () => {} },
  });
  const { Explicacion } = mundo.cargar('src/features/estudio/components/HojaVeredicto.tsx');
  for (const correct of [true, false]) {
    const arbol = mundo.aplanar(mundo.montar(mundo.jsx(Explicacion, { correct, entry, nota: 'No la uses en el trabajo.', onDetail() {} })));
    const texto = arbol.filter((n) => n.texto).map((n) => n.texto);
    for (const t of [entry.phrase, entry.spanish_main, entry.note, 'No la uses en el trabajo.']) assert.ok(texto.includes(t), `${correct ? 'acierto' : 'fallo'}: falta «${t}»`);
    const audios = arbol.filter((n) => n.type === 'Audio').map((n) => `${n.props.path}${n.props.slow ? ' lento' : ''}`);
    assert.deepEqual(audios, ['aud/7_en.mp3', 'aud/7_en.mp3 lento', 'aud/7_es.mp3']);
  }
});

prueba('las opciones van debajo de la tarjeta y son lo único que se desliza si no caben', () => {
  for (const kind of CON_OPCIONES) {
    for (const contestada of [false, true]) {
      const t = tarjeta(kind, { contestada });
      const opciones = t.nodos.filter((n) => n.type === 'Opcion');
      assert.equal(opciones.length, 4);
      const listas = t.nodos.filter((n) => n.type === 'ScrollView');
      assert.equal(listas.length, 1, `${kind}: debe haber una sola zona que se desliza`);
      const [lista] = listas;
      assert.ok(opciones.every((o) => t.dentro(lista).includes(o)), `${kind}: hay opciones fuera de la zona que se desliza`);
      assert.notEqual(lista.props.scrollEnabled, false, `${kind}: las opciones no se pueden deslizar`);
      // Sin encogerse, la lista mide lo que miden sus opciones: se sale de la pantalla y no hay nada que deslizar.
      assert.ok(estilo(lista).flexShrink > 0, `${kind}: la lista no se encoge, así que no desliza`);
      assert.ok(!t.dentro(t.blanca).includes(lista) && t.nodos.indexOf(t.blanca) < t.nodos.indexOf(lista), `${kind}: las opciones van debajo de la tarjeta`);
      const hermanos = t.nodos[0].hijos;
      if (contestada) assert.equal(hermanos[hermanos.indexOf(lista) + 1]?.type, 'Explicacion', `${kind}: la explicación va justo debajo de las opciones`);
      assert.equal(estilo(t.blanca).flexShrink, 0, `${kind}: la tarjeta se encoge`);
      assert.equal(estilo(t.nodos[0]).flex, 1, `${kind}: la tarjeta entera no se limita al alto de la pantalla`);
    }
  }
  assert.match(leer('src/features/estudio/screens/StudyScreen.tsx'), /<View style=\{styles\.body\}>[\s\S]*\n {2}body: \{ flex: 1,/);
});

console.log(`\ncheck:estudio-marco ${total} pruebas ok`);
process.exit(0);
