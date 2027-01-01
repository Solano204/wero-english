/**
 * check:error-escena — every error card illustration that exists is drawn, inside "Lo que entienden".
 *
 * 193 error scenes sat in R2 with no screen drawing them. Each one pictures what the other person understood
 * ("I am constipated": Wero on the doctor's table), so it goes in that card of the error detail, under its text.
 * By behaviour: the real SecuenciaMalentendido is mounted for each of the 193 real errors and its tree inspected.
 *
 *   npm run check:error-escena
 */
import assert from 'node:assert/strict';
import { leer } from './lib/importarTs.mjs';
import { crearMundo, cualquiera } from './lib/montar.mjs';

const { errores } = JSON.parse(leer('assets/data/errores.json'));

// The sequence schedules its animation with timers: nothing to wait for here.
globalThis.setTimeout = () => 0;
globalThis.clearTimeout = () => {};

const anfitrion = (nombre) => (props) => mundo.jsx(nombre, props);
const mundo = crearMundo({
  'src/theme/index.ts': cualquiera(),
  'src/services/audio.ts': cualquiera(),
  'src/services/marcas.ts': { marcasDe: () => undefined },
  'src/domain/marcas.ts': { analizar: () => ({ palabras: [], envolvente: [] }) },
  'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => true },
  'src/shared/ui/index.ts': { Icon: () => null, Button: anfitrion('Button'), Card: ({ children }) => mundo.jsx('Card', { children }) },
  'src/shared/ui/GrupoAudio.tsx': { GrupoAudio: () => null },
  'src/shared/ui/MarcoImagen.tsx': { MarcoImagen: anfitrion('MarcoImagen') },
  'src/shared/ui/fx/CableTrazo.tsx': { CableTrazo: () => null },
  'src/shared/ui/fx/FraseKaraoke.tsx': { FraseKaraoke: () => null },
  'src/shared/ui/fx/useVozEnVivo.ts': { useVozEnVivo: () => ({ sonando: false, lenta: false, duracion: 0 }) },
  'src/shared/ui/CorreccionFrase.tsx': { VistaCorreccion: ({ bien }) => mundo.jsx('Text', { children: bien }), useCorreccion: () => cualquiera() },
  'src/features/errores/components/SenalRota.tsx': { SenalRota: ({ texto }) => mundo.jsx('Text', { children: texto }) },
});
const { SecuenciaMalentendido } = mundo.cargar('src/features/errores/components/SecuenciaMalentendido.tsx');

function secuencia(error) {
  const arbol = mundo.aplanar(mundo.montar(mundo.jsx(SecuenciaMalentendido, { key: error.id, error })));
  const lugar = (texto) => arbol.findIndex((n) => n.texto === texto);
  return {
    marcos: arbol.filter((n) => n.type === 'MarcoImagen'),
    iMarco: arbol.findIndex((n) => n.type === 'MarcoImagen'),
    iRotuloEntienden: lugar('Lo que entienden'),
    iEntienden: lugar(error.lo_que_entienden),
    iRotuloCorrecto: lugar('Lo correcto'),
    iRotuloDices: lugar('Lo que dices'),
    estilos: arbol.map((n) => Object.assign({}, ...[n.props?.style].flat(Infinity).filter((x) => x && typeof x === 'object'))),
  };
}

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

/** 28 dic 2026 (autorizado por Javier): tarjetas nuevas cuya ilustración falta generar; se dibujan sin marco. */
const SIN_ILUSTRACION = ['err_002', 'err_157', 'err_158', 'err_159'];
const conIlustracion = errores.filter((e) => e.imagen);

prueba('los datos traen las ilustraciones', () => {
  assert.ok(errores.length >= 150);
  assert.deepEqual(errores.filter((e) => !e.imagen).map((e) => e.id), SIN_ILUSTRACION, 'otro error se quedó sin imagen: revisa esta prueba');
  for (const id of SIN_ILUSTRACION) assert.equal(secuencia(errores.find((e) => e.id === id)).marcos.length, 0, `${id}: dibuja un marco vacío`);
});

prueba('ninguna ilustración se queda sin dibujar: cada error muestra la suya, una sola vez', () => {
  for (const e of conIlustracion) {
    const { marcos } = secuencia(e);
    assert.equal(marcos.length, 1, `${e.id}: se dibujan ${marcos.length} ilustraciones`);
    assert.equal(marcos[0].props.path, e.imagen, `${e.id}: dibuja la imagen de otro error`);
  }
});

prueba('va dentro de «Lo que entienden»: bajo ese texto y antes de «Lo correcto»', () => {
  for (const e of conIlustracion) {
    const p = secuencia(e);
    assert.ok(p.iRotuloEntienden >= 0 && p.iEntienden > p.iRotuloEntienden && p.iRotuloCorrecto > p.iEntienden, `${e.id}: la secuencia perdió sus tres partes`);
    assert.ok(p.iMarco > p.iEntienden, `${e.id}: la ilustración va antes de lo que se entendió`);
    assert.ok(p.iMarco < p.iRotuloCorrecto, `${e.id}: la ilustración quedó en «Lo correcto» o después`);
  }
});

// Fix 18 of 22 dec 2026, by behaviour: the three parts are labelled in words, and no card is marked with a side bar.
prueba('las tres partes van rotuladas con palabras y ninguna tarjeta lleva barra lateral de color', () => {
  for (const e of errores) {
    const p = secuencia(e);
    assert.ok(p.iRotuloDices >= 0 && p.iRotuloDices < p.iRotuloEntienden && p.iRotuloEntienden < p.iRotuloCorrecto, `${e.id}: faltan o están en desorden «Lo que dices», «Lo que entienden» y «Lo correcto»`);
    assert.ok(!p.estilos.some((x) => 'borderLeftWidth' in x || 'borderStartWidth' in x), `${e.id}: una tarjeta volvió a llevar barra lateral`);
  }
});

// 31 dic 2026 (autorizado por Javier): el marco apaisado dejaba bandas a los lados de la ilustración cuadrada.
prueba('el marco es cuadrado (1:1), como la ilustración', () => {
  for (const e of conIlustracion) {
    const [marco] = secuencia(e).marcos;
    const razon = marco.props.ancho && marco.props.alto ? marco.props.ancho / marco.props.alto : marco.props.razon;
    assert.equal(Number(razon), 1, `${e.id}: el marco mide ${razon} de ancho por 1 de alto`);
  }
});

prueba('un error sin ilustración no deja hueco', () => {
  const sin = { ...errores[0], id: 'sin_imagen', imagen: '' };
  assert.equal(secuencia(sin).marcos.length, 0);
});

console.log(`\ncheck:error-escena ${total} pruebas ok (${conIlustracion.length} ilustraciones)`);
process.exit(0);
