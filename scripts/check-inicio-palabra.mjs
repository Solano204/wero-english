/**
 * «Practica una palabra» es de las principales de Inicio: npm run check:inicio-palabra
 *
 *  - va justo debajo de «Hablar con Wero» y antes de la rutina, con la misma tarjeta que Clips y Shadowing;
 *  - al tocarla se abre el modo, sin pasar por otra pantalla.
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
    Presionable: 'Presionable', FichaIcono: () => null, Button: ({ label }) => label,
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
assert.ok(tarjeta('Practica una palabra') && tarjeta('Shadowing'), 'es la misma tarjeta que Clips y Shadowing');
tarjeta('Practica una palabra').props.onPress();
assert.deepEqual(idas, [['PracticaPalabra']]);
console.log('  ok  misma tarjeta que Clips y Shadowing, y abre directo el modo');
console.log('check-inicio-palabra: 2 pruebas en verde');
