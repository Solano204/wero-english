/**
 * «Practica una palabra» es de las principales de Inicio: npm run check:inicio-palabra
 *
 *  - va justo debajo de «Hablar con Wero» y antes de la rutina, compacta como la cabecera de la rutina:
 *    ícono a la izquierda del texto, sin alto mínimo ni hueco entre los dos;
 *  - al tocarla se abre el modo, sin pasar por otra pantalla;
 *  - la fila de Clips y Shadowing cabe completa sobre la barra de pestañas en un teléfono de 390×844.
 */
import assert from 'node:assert/strict';
import { crearMundo, cualquiera } from './lib/montar.mjs';

const idas = [];
const nav = { navigate: (...a) => idas.push(a) };
const hijos = ({ children }) => children ?? null;
const datos = { racha: 0, hechas: 0, meta: 15, repasos: 3, nuevas: 5, nuevasCatalogo: 100, minutos: 'Te quedan 5 minutos' };
const mundo = crearMundo({
  'src/theme/index.ts': new Proxy({}, { get: () => cualquiera() }),
  'react-native': { View: 'View', Text: 'Text', StyleSheet: { create: (x) => x } },
  'src/features/inicio/hooks/useInicio.ts': { useInicio: () => ({ nav, carga: { estado: 'listo', datos, refrescar() {}, reintentar() {} }, pendientes: null, nombre: 'Ana', falloMigracion: false }) },
  'src/features/inicio/components/OfertaDescarga.tsx': { OfertaDescarga: () => null },
  'src/shared/navegacion/iconosModo.ts': { ICONO_MODO: { phrasal: 'link' } },
  'src/shared/navegacion/modos.ts': { MODOS: { gramatica: { titulo: 'Gramática', corta: 'g' }, phrasal: { titulo: 'Phrasal', corta: 'p' } } },
  'src/shared/ui/SectionTitle.tsx': { SectionTitle: ({ title }) => title },
  'src/shared/ui/esqueleto/index.ts': { Hueso: () => null, ProveedorEsqueleto: hijos },
  'src/shared/ui/esqueleto.tsx': { Hueso: () => null, ProveedorEsqueleto: hijos },
  'src/shared/ui/index.ts': {
    Screen: hijos, Card: hijos, ListaFilas: hijos, TituloGrande: ({ titulo }) => titulo, Fila: ({ titulo }) => titulo,
    Presionable: 'Presionable', FichaIcono: 'FichaIcono', Button: ({ label }) => label,
    AvanceSesion: () => null, ErrorCarga: () => null, Icon: () => null, IconButton: () => null, ProgressBar: () => null,
  },
});
const { InicioScreen } = mundo.cargar('src/features/inicio/screens/InicioScreen.tsx');
const nodos = mundo.aplanar(mundo.montar(mundo.jsx(InicioScreen, {})));
const textos = nodos.map((n) => n.texto).filter(Boolean);
const tarjeta = (titulo) => nodos.find((n) => n.type === 'Presionable' && n.props.accessibilityLabel?.startsWith(`${titulo}. `));

const orden = ['Hablar con Wero', 'Practica una palabra', 'Tu rutina de hoy', 'Clips', 'Shadowing', 'Modo aventura'].map((t) => textos.indexOf(t));
assert.ok(orden.every((i) => i >= 0), `falta una de las principales: ${orden}`);
assert.deepEqual(orden, [...orden].sort((a, b) => a - b), 'el orden de las principales');
console.log('  ok  está entre las principales, debajo de «Hablar con Wero»');

assert.ok(textos.includes('Elige una palabra o frase corta y Wero te ayuda a usarla'));
assert.ok(tarjeta('Practica una palabra') && tarjeta('Shadowing'), 'las dos se tocan');
tarjeta('Practica una palabra').props.onPress();
assert.deepEqual(idas, [['PracticaPalabra']]);
console.log('  ok  abre directo el modo');

const estilo = Object.assign({}, ...[tarjeta('Practica una palabra').props.style].flat(Infinity).filter(Boolean));
assert.equal(estilo.flexDirection, 'row', 'el ícono va a la izquierda del texto, no arriba');
assert.equal(estilo.alignItems, 'center', 'el ícono va centrado con el texto');
assert.equal(estilo.minHeight, undefined, 'sin alto mínimo: la tarjeta mide lo que su texto');
assert.notEqual(estilo.justifyContent, 'space-between', 'sin hueco entre el ícono y el título');
const dentro = mundo.aplanar(tarjeta('Practica una palabra').hijos);
const icono = dentro.findIndex((n) => n.type === 'FichaIcono');
assert.ok(icono >= 0 && icono < dentro.findIndex((n) => n.texto === 'Practica una palabra'), 'primero el ícono y luego el título');
console.log('  ok  compacta: ícono a la izquierda del texto, sin hueco');

/*
 * Alto de Inicio con el tema y los componentes reales. Suma como Yoga: en columna se suman los hijos, en fila gana el
 * más alto. Los renglones van a mano: son los que ocupa cada texto a 390 dp de ancho, medidos en el teléfono.
 */
const ALTO_PANTALLA = 844;
const BARRA_ESTADO = 40;
const BARRA_PESTANAS = 64 + 8;
const AIRE = 8;
const DOS_RENGLONES = ['¿Qué practicamos hoy?', 'Platica en inglés. Te corrijo al momento y te explico por qué.', 'Elige una palabra o frase corta y Wero te ayuda a usarla'];
const caja = (width, height) => () => real.jsx('View', { style: { width, height } });
const real = crearMundo({
  'react-native': { View: 'View', Text: 'Text', Platform: { OS: 'android', select: (o) => o.android ?? o.default }, StyleSheet: { create: (x) => x, hairlineWidth: 0.5, absoluteFill: {} } },
  'src/features/inicio/hooks/useInicio.ts': { useInicio: () => ({ nav, carga: { estado: 'listo', datos: { ...datos, racha: 1 }, refrescar() {}, reintentar() {} }, pendientes: null, nombre: 'Ana', falloMigracion: false }) },
  'src/features/inicio/components/OfertaDescarga.tsx': { OfertaDescarga: () => null },
  'src/services/haptics.ts': cualquiera(),
  'src/shared/navegacion/iconosModo.ts': { ICONO_MODO: {} },
  'src/shared/navegacion/modos.ts': { MODOS: { gramatica: {}, phrasal: {} } },
  'src/shared/ui/SectionTitle.tsx': { SectionTitle: () => null },
  'src/shared/ui/esqueleto/index.ts': { Hueso: () => null, ProveedorEsqueleto: hijos },
  'src/shared/ui/esqueleto.tsx': { Hueso: () => null, ProveedorEsqueleto: hijos },
  'src/shared/ui/Presionable.tsx': { Presionable: 'View' },
  'src/shared/ui/Icon.tsx': { Icon: caja(22, 22) },
  'src/shared/ui/index.ts': {
    Screen: ({ children, style }) => real.jsx('View', { id: 'pantalla', style: [{ padding: 16 }, style], children }),
    Card: ({ children, style }) => real.jsx('View', { style: [{ padding: 16, gap: 12 }, style], children }),
    TituloGrande: (p) => real.cargar('src/shared/ui/TituloGrande.tsx').TituloGrande(p),
    Button: (p) => real.cargar('src/shared/ui/Button.tsx').Button(p),
    Presionable: 'View', FichaIcono: caja(40, 40), AvanceSesion: caja(300, 6), IconButton: caja(48, 48), Icon: caja(22, 22),
    ListaFilas: () => null, Fila: () => null, ErrorCarga: () => null, ProgressBar: () => null,
  },
});
const plano = (n) => Object.assign({}, ...[n.props?.style].flat(Infinity).filter(Boolean));
const borde = (e, lado) => (e[`padding${lado}`] ?? e.paddingVertical ?? e.padding ?? 0) + (e.borderWidth ?? 0);
function alto(n) {
  const e = plano(n);
  if (e.height !== undefined) return e.height;
  if (n.type === 'Text') {
    const renglones = DOS_RENGLONES.includes(real.textoDe(n)) ? 2 : 1;
    return renglones * (e.lineHeight ?? e.fontSize * 1.25) + borde(e, 'Top') + borde(e, 'Bottom');
  }
  const altos = (n.hijos ?? []).map(alto);
  const dentro = e.flexDirection === 'row' ? Math.max(0, ...altos) : altos.reduce((a, b) => a + b, 0) + (e.gap ?? 0) * Math.max(0, altos.length - 1);
  return Math.max(e.minHeight ?? 0, dentro + borde(e, 'Top') + borde(e, 'Bottom'));
}
const arbol = [real.montar(real.jsx(real.cargar('src/features/inicio/screens/InicioScreen.tsx').InicioScreen, {}))].flat();
const pantalla = real.aplanar(arbol).find((n) => n.props?.id === 'pantalla');
const fila = pantalla.hijos.at(-1);
const [clips, shadowing] = fila.hijos;
assert.deepEqual([clips, shadowing].map((n) => n.props.accessibilityLabel.split('. ')[0]), ['Clips', 'Shadowing'], 'la última fila visible es Clips y Shadowing');
assert.deepEqual([clips, shadowing].map((n) => [plano(n).flex, alto(n)]), [[1, alto(clips)], [1, alto(clips)]], 'las dos del mismo tamaño');
const finFila = BARRA_ESTADO + alto(pantalla) - borde(plano(pantalla), 'Bottom');
const tope = ALTO_PANTALLA - BARRA_PESTANAS - AIRE;
assert.ok(finFila <= tope, `Clips y Shadowing terminan en ${finFila.toFixed(0)} dp y la barra las tapa desde ${tope + AIRE}: achica espacios en Inicio`);
console.log(`  ok  Clips y Shadowing caben completas en 390×844 (terminan en ${finFila.toFixed(0)}, la barra empieza en ${tope + AIRE})`);
console.log('check-inicio-palabra: 4 pruebas en verde');
