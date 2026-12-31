/**
 * «Sin conexión» solo cuando es verdad: npm run check:conexion
 *
 * Android le corta la red a la app en segundo plano (blocked=APP_BACKGROUND) y se la devuelve al volver, pero
 * expo-network no avisa de lo segundo: solo escucha onAvailable, onLost y onCapabilitiesChanged. La app se quedaba
 * diciendo «no hay conexión» con wifi, y «Practica una palabra» con su botón apagado. Aquí se imita ese teléfono: en
 * segundo plano los temporizadores no corren, y al volver corre el que quedó pendiente.
 */
import assert from 'node:assert/strict';
import { crearMundo, cualquiera } from './lib/montar.mjs';

const WIFI = { type: 'WIFI', isConnected: true, isInternetReachable: true };
const NADA = { type: 'NONE', isConnected: false, isInternetReachable: false };
const RARO = { type: 'UNKNOWN', isConnected: false, isInternetReachable: false };
const respiro = async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); };

function telefono(red) {
  const t = { red, evento: null, timers: new Map(), preguntas: 0, falla: false };
  let id = 0;
  const reloj = globalThis.setTimeout;
  t.mundo = crearMundo({
    'react-native': { View: 'View', Text: 'Text', KeyboardAvoidingView: 'View', SectionList: ({ ListHeaderComponent }) => ListHeaderComponent, StyleSheet: { create: (x) => x } },
    'expo-network': {
      NetworkStateType: { NONE: 'NONE', UNKNOWN: 'UNKNOWN', WIFI: 'WIFI', ETHERNET: 'ETHERNET', CELLULAR: 'CELLULAR' },
      addNetworkStateListener: (fn) => ((t.evento = fn), { remove() {} }),
      getNetworkStateAsync: async () => { t.preguntas += 1; if (t.falla) throw new Error('sin módulo'); return t.red; },
    },
    '@react-navigation/native': { useNavigation: () => ({ navigate: (...a) => t.idas.push(a), goBack() {} }) },
    'src/theme/index.ts': new Proxy({}, { get: () => cualquiera() }),
    'src/features/conversacion/hooks/usePracticaPalabra.ts': { usePracticaPalabra: () => ({ texto: 'gonna', error: null, dificiles: [], sugeridas: [], escribir() {}, elegida: () => 'gonna', agregar() {}, quitar() {}, alAzar() {} }) },
    'src/shared/ui/index.ts': {
      Screen: ({ children, footer }) => [children, footer], Button: 'Button', Header: 'Header', Input: 'Input', Icon: 'Icon', IconButton: 'IconButton',
      NotaInfo: ({ children }) => children, Presionable: 'Presionable', LetraWero: 'LetraWero', AvisoSinRed: (p) => t.mundo.cargar('src/shared/ui/AvisoSinRed.tsx').AvisoSinRed(p),
    },
    'src/shared/ui/SectionTitle.tsx': { SectionTitle: () => null },
  });
  t.idas = [];
  t.conReloj = async (fn) => {
    globalThis.setTimeout = (f) => (t.timers.set((id += 1), f), id);
    try { await fn(); await respiro(); } finally { globalThis.setTimeout = reloj; }
  };
  t.conexion = t.mundo.cargar('src/services/conexion.ts');
  t.arrancar = () => t.conReloj(() => t.conexion.escucharRed());
  t.avisa = (e) => t.conReloj(() => t.evento(e));
  t.pasaElTiempo = () => t.conReloj(() => { const ya = [...t.timers.values()]; t.timers.clear(); for (const fn of ya) fn(); });
  t.practicar = () => {
    const { PracticaPalabraScreen } = t.mundo.cargar('src/features/conversacion/screens/PracticaPalabraScreen.tsx');
    const nodos = t.mundo.aplanar(t.mundo.montar(t.mundo.jsx(PracticaPalabraScreen, {})));
    return { boton: nodos.find((n) => n.type === 'Button' && n.props.label === 'Practicar con Wero'), aviso: nodos.some((n) => /no hay conexión/.test(n.texto ?? '')) };
  };
  return t;
}

let pruebas = 0;
async function prueba(nombre, fn) {
  await fn();
  pruebas += 1;
  console.log(`  ok  ${nombre}`);
}

/** Wi-Fi, se sale de la app, Android le corta la red, y se la devuelve sin que expo-network avise. */
async function volverDeSegundoPlano() {
  const t = telefono(WIFI);
  await t.arrancar();
  t.red = NADA;
  await t.avisa(NADA);
  assert.equal(t.conexion.sinConexion(), true, 'en segundo plano, sin red de verdad');
  return t;
}

await prueba('al volver a la app con wifi deja de decir «sin conexión» y se puede practicar', async () => {
  const t = await volverDeSegundoPlano();
  let avisos = 0;
  t.conexion.suscribirRed(() => { avisos += 1; });
  t.red = WIFI;
  await t.pasaElTiempo();
  assert.equal(t.conexion.sinConexion(), false, 'sigue diciendo «sin conexión» con wifi');
  assert.ok(avisos > 0, 'las pantallas abiertas se enteran');
  const { boton, aviso } = t.practicar();
  assert.equal(aviso, false);
  assert.equal(boton.props.disabled, false);
  boton.props.onPress();
  assert.deepEqual(t.idas, [['ConversacionVoz', { palabra: 'gonna' }]]);
});

await prueba('si Android tarda en devolver la red, se vuelve a preguntar sola', async () => {
  const t = await volverDeSegundoPlano();
  await t.pasaElTiempo();
  assert.equal(t.conexion.sinConexion(), true);
  t.falla = true;
  await t.pasaElTiempo();
  t.falla = false;
  t.red = WIFI;
  await t.pasaElTiempo();
  assert.equal(t.conexion.sinConexion(), false, 'nadie volvió a preguntar');
  assert.equal(t.timers.size, 0, 'con red ya no hace falta preguntar');
});

await prueba('sin red de verdad sí avisa, y el botón se apaga', async () => {
  const t = telefono(NADA);
  await t.arrancar();
  await t.pasaElTiempo();
  assert.equal(t.conexion.sinConexion(), true);
  const { boton, aviso } = t.practicar();
  assert.equal(aviso, true);
  assert.equal(boton.props.disabled, true);
});

await prueba('una red que Android no sabe nombrar no cuenta como «sin conexión»', async () => {
  const t = telefono(RARO);
  await t.arrancar();
  assert.equal(t.conexion.sinConexion(), false);
});

await prueba('con varios avisos seguidos hay una sola comprobación pendiente', async () => {
  const t = await volverDeSegundoPlano();
  await t.avisa(NADA);
  await t.avisa(NADA);
  assert.equal(t.timers.size, 1);
});

console.log(`check-conexion: ${pruebas} pruebas en verde`);
