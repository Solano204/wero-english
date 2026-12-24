/**
 * The image frame of a study card gives way so the four options fit without scrolling (src/domain/marcoEstudio.ts and
 * the real StudyCardView, mounted):
 *
 *   npm run check:estudio-marco
 *
 *  - a short card keeps the full frame; a long one shrinks it exactly as much as needed, and everything fits;
 *  - the frame is always square, never bigger than its base size, never smaller than the minimum;
 *  - cards that are not answered with options keep the full frame;
 *  - measuring settles: the frame does not bounce between two sizes.
 */
import assert from 'node:assert/strict';
import { importarTs } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';

const { altoImagenQueCabe, ALTO_MINIMO_IMAGEN } = await importarTs('src/domain/marcoEstudio.ts');
const { space, layout } = await importarTs('src/theme/tokens.ts');

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

/** The real study card on a window of the given size. Children are simple stand-ins; the frame records what it gets. */
function tarjeta(ventana, kind = 'reconocer') {
  const g = { marco: null };
  const caja = (nombre) => (p) => mundo.jsx(nombre, p);
  const tema = new Proxy({ space, layout }, { get: (o, k) => (k in o ? o[k] : cualquiera()) });
  const mundo = crearMundo({
    'react-native': {
      View: 'View', Text: 'Text', ScrollView: 'ScrollView', Keyboard: { dismiss() {} },
      StyleSheet: { create: (x) => x, absoluteFill: {} }, useWindowDimensions: () => ventana,
    },
    'src/theme/index.ts': tema,
    'src/shared/ui/MarcoImagen.tsx': { MarcoImagen: (p) => ((g.marco = p), mundo.jsx('Marco', p)) },
    'src/shared/ui/PrecargaImagen.tsx': { PrecargaImagen: () => null },
    'src/shared/ui/OptionButton.tsx': { OptionButton: ({ label, onPress }) => mundo.jsx('Pressable', { onPress, children: mundo.jsx('Text', { children: label }) }) },
    'src/shared/ui/index.ts': { RiskBadge: () => null },
    'src/shared/hooks/useEfectoResultado.ts': { useEfectoResultado: () => ({ estilo: {}, disparar() {} }) },
    'src/shared/ui/fx/useDesfaseVentana.ts': { useDesfaseVentana: () => ({ alAcomodar() {}, desfase: { x: 0, y: 0 }, ref: { current: null } }) },
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => true },
    'src/services/audio.ts': { play: async () => true, playAndWait: async () => true, stop() {} },
    'src/features/estudio/components/BloqueVoz.tsx': { BloqueVoz: caja('BloqueVoz') },
    'src/features/estudio/components/FraseHueco.tsx': { FraseHueco: caja('FraseHueco') },
    'src/features/estudio/components/PalabraVoladora.tsx': { PalabraVoladora: () => null },
    'src/features/estudio/components/TileBuilder.tsx': { TileBuilder: caja('TileBuilder') },
    'src/features/estudio/components/ZonaEscribir.tsx': { ZonaEscribir: caja('ZonaEscribir') },
  });
  const { StudyCardView } = mundo.cargar('src/features/estudio/components/StudyCardView.tsx');
  const card = {
    entry: { id: 7, phrase: 'Pie in the sky', ipa: '/paɪ/', spanish_main: 'Castillos en el aire', imagen: 'img/7.webp', mundo: 'calle', vulgaridad: 0, audio_en: 'aud/7_en.mp3' },
    state: { repeticiones: 0 },
    kind,
    options: kind === 'escribir' ? [] : ['Uno', 'Dos', 'Tres', 'Cuatro'],
    answer: 'Uno',
    isRelearn: false,
  };
  const elemento = mundo.jsx(StudyCardView, { card, locked: false, chosen: null, autoAudio: false, onAnswer() {}, onChoose() {} });
  const dibujar = () => mundo.aplanar(mundo.montar(elemento));
  const alto = (h) => ({ nativeEvent: { layout: { height: h, width: ventana.width, x: 0, y: 0 } } });

  /**
   * What the phone's layout would report for a card whose instruction, phrase (without image) and options have these
   * natural heights, inside a card area of `tarjeta` dp. Repeats until the frame stops changing.
   */
  function acomodar({ tarjeta: altoTarjeta, instruccion, frase, opciones }) {
    const vistos = [];
    for (let vuelta = 0; vuelta < 8; vuelta++) {
      const arbol = dibujar();
      vistos.push(g.marco.alto);
      const conLayout = arbol.filter((n) => n.props?.onLayout);
      const marcoNodo = arbol.find((n) => n.type === 'Marco');
      const bloque = conLayout.find((n) => mundo.aplanar(n.hijos ?? []).includes(marcoNodo) && n.props.style !== undefined && !Array.isArray(n.props.style));
      const raiz = conLayout[0];
      const fila = conLayout.find((n) => n !== raiz && n !== bloque);
      assert.ok(raiz && fila && bloque, 'la tarjeta no mide su alto, su instrucción o su bloque de frase');
      raiz.props.onLayout(alto(altoTarjeta));
      fila.props.onLayout(alto(instruccion));
      bloque.props.onLayout(alto(frase + g.marco.alto));
      arbol.find((n) => n.props?.onContentSizeChange)?.props.onContentSizeChange(ventana.width, opciones);
      if (vistos.length > 1 && vistos.at(-1) === vistos.at(-2)) break;
    }
    assert.equal(vistos.at(-1), vistos.at(-2), `el marco no se asienta: ${vistos.join(' → ')}`);
    return { marco: g.marco, vistos };
  }
  const compacto = ventana.height < 700;
  const huecos = (compacto ? space.sm : space.md) * 2 + (compacto ? space.xs : space.lg);
  const base = Math.min(ventana.width - layout.screenPad * 2, ventana.height * 0.22);
  return { acomodar, dibujar, g, huecos, base };
}
const POCO = { width: 393, height: 873 };
const cabe = (m, marco, huecos) => m.instruccion + marco.alto + m.frase + m.opciones + huecos <= m.tarjeta;

prueba('la regla: sin medidas el marco va completo; con espacio de sobra también; si falta, cede justo lo que falta', () => {
  assert.equal(altoImagenQueCabe(190, null), 190);
  assert.equal(altoImagenQueCabe(190, { tarjeta: 700, instruccion: 26, frase: 150, opciones: 268, huecos: 40 }), 190);
  assert.equal(altoImagenQueCabe(190, { tarjeta: 700, instruccion: 26, frase: 200, opciones: 300, huecos: 40 }), 134);
  assert.equal(altoImagenQueCabe(190, { tarjeta: 700, instruccion: 26, frase: 330, opciones: 320, huecos: 40 }), ALTO_MINIMO_IMAGEN);
  assert.equal(altoImagenQueCabe(50, { tarjeta: 700, instruccion: 26, frase: 330, opciones: 320, huecos: 40 }), 50, 'el mínimo nunca agranda un marco que ya era más chico');
});

prueba('tarjeta corta: el marco se queda completo y cuadrado', () => {
  const t = tarjeta(POCO);
  const m = { tarjeta: 700, instruccion: 26, frase: 150, opciones: 268 };
  const { marco } = t.acomodar(m);
  assert.equal(marco.alto, Math.floor(t.base));
  assert.equal(marco.ancho, marco.alto, 'el marco dejó de ser cuadrado');
  assert.ok(cabe(m, marco, t.huecos));
});

prueba('tarjeta larga: el marco se achica hasta que las cuatro opciones caben sin deslizar, y sigue cuadrado', () => {
  for (const m of [
    { tarjeta: 700, instruccion: 26, frase: 230, opciones: 268 },
    { tarjeta: 700, instruccion: 26, frase: 260, opciones: 300 },
    { tarjeta: 640, instruccion: 40, frase: 190, opciones: 290 },
  ]) {
    const t = tarjeta(POCO);
    const { marco } = t.acomodar(m);
    assert.ok(marco.alto < Math.floor(t.base), `${JSON.stringify(m)}: el marco no cedió`);
    assert.ok(marco.alto >= ALTO_MINIMO_IMAGEN);
    assert.equal(marco.ancho, marco.alto, 'el marco dejó de ser cuadrado');
    assert.ok(cabe(m, marco, t.huecos), `${JSON.stringify(m)}: con el marco en ${marco.alto} las opciones siguen sin caber`);
    const sobra = m.tarjeta - (m.instruccion + marco.alto + m.frase + m.opciones + t.huecos);
    assert.ok(sobra < 2, `${JSON.stringify(m)}: el marco cedió ${sobra} dp de más`);
  }
});

prueba('tarjeta larguísima: el marco no baja del mínimo (de ahí en adelante se desliza)', () => {
  const t = tarjeta(POCO);
  const { marco } = t.acomodar({ tarjeta: 700, instruccion: 26, frase: 330, opciones: 340 });
  assert.equal(marco.alto, ALTO_MINIMO_IMAGEN);
  assert.equal(marco.ancho, marco.alto);
});

prueba('teléfono chico (640 dp): también cabe, con sus huecos más apretados', () => {
  const t = tarjeta({ width: 360, height: 640 });
  const m = { tarjeta: 500, instruccion: 26, frase: 130, opciones: 240 };
  const { marco } = t.acomodar(m);
  assert.ok(cabe(m, marco, t.huecos), 'en el teléfono chico las opciones no caben');
  assert.equal(marco.ancho, marco.alto);
});

prueba('una tarjeta que no se responde con opciones conserva su marco completo', () => {
  const t = tarjeta(POCO, 'escribir');
  t.dibujar();
  assert.equal(t.g.marco.alto, t.base);
  assert.equal(t.g.marco.ancho, t.g.marco.alto);
});

console.log(`\ncheck:estudio-marco ${total} pruebas ok`);
process.exit(0);
