/**
 * Borrar lo descargado y las barras de Descargas: npm run check:borrar-descargas
 *
 * Monta Ajustes, Descargas e Inicio reales con sus servicios reales; solo son de mentira la red, el disco y la base.
 *  - la barra no retrocede aunque el dato baje, y Reanimated no olvida el valor final de una animación;
 *  - al confirmar, el diálogo se va luego luego y se ve «Borrando…» con su avance; «Cancelar» siempre lo cierra;
 *  - mientras se borra no se puede descargar, y una descarga en curso se detiene antes;
 *  - Inicio y Descargas dicen el mismo total.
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
const respiro = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const { PESOS, rutaRemota } = await importarTs('src/config/medios.ts');

/** Tantas rutas de cada parte como hay de verdad en el bucket: el total que se ve es el real. */
const MUESTRA = { frases: (i) => `aud/${i}_en.mp3`, esc: (i) => `aud/esc/e${i}.mp3`, gram: (i) => `aud/gram/g${i}.mp3`, phrasal: (i) => `aud/phrasal/p${i}.mp3`, otros: (i) => `aud/err/r${i}.mp3`, img: (i) => `img/${i}.webp` };
const TODAS = Object.entries(MUESTRA).flatMap(([parte, ruta]) => Array.from({ length: PESOS[parte][0] }, (_, i) => ruta(i)));
const DEL_PACK = TODAS.slice(0, 1000);

function telefono({ enDisco = [], rutas = TODAS } = {}) {
  const g = { disco: new Set(enDisco.map(rutaRemota)), tabla: new Set(enDisco), bajadas: 0, zip: null, alBorrar() {} };
  class File {
    constructor(...partes) { this.uri = partes.map((p) => p.uri ?? p).join('/').replace(/^doc\/media\//, ''); }
    get exists() { return g.disco.has(this.uri); }
    get size() { return 1; }
    delete() { g.disco.delete(this.uri); g.alBorrar(); }
  }
  class Directory { constructor(...partes) { this.uri = partes.map((p) => p.uri ?? p).join('/'); } get exists() { return false; } }
  const caja = ({ children }) => children;
  const boton = ({ label, onPress, disabled, accessibilityLabel }) => mundo.jsx('Pressable', { onPress, disabled: Boolean(disabled), label: accessibilityLabel ?? label, children: `[${label}]` });
  const reales = Object.fromEntries(['ProgressBar', 'Confirmacion'].map((n) => [n, (p) => mundo.cargar(`src/shared/ui/${n}.tsx`)[n](p)]));
  const ui = {
    Card: caja, Screen: caja, ListaFilas: caja, Presionable: caja, Header: () => null, Badge: () => null, EmptyState: () => null, Button: boton,
    Fila: ({ titulo, detalle, derecha }) => [titulo, ' ', detalle, ' ', derecha], Icon: () => null, pedirRecompensa: async () => 'visto', razonMuro: () => '',
    Carga: ({ carga, children }) => (carga.datos ? children(carga.datos) : null),
    ProgressBar: ({ value, total: de }) => mundo.jsx('Barra', { value, de }), Confirmacion: reales.Confirmacion,
  };
  const mundo = crearMundo({
    'react-native': { View: 'View', Text: 'Text', Keyboard: { dismiss() {} }, AccessibilityInfo: { sendAccessibilityEvent() {} }, BackHandler: { addEventListener: () => ({ remove() {} }) }, StyleSheet: { create: (x) => x, absoluteFill: {} }, Platform: { OS: 'android' }, useWindowDimensions: () => ({ width: 360, height: 800 }) },
    '@react-native-async-storage/async-storage': { default: { getItem: async () => null, setItem: async () => {} }, __esModule: true },
    '@react-navigation/native': { useNavigation: () => ({ goBack() {}, navigate() {} }), useRoute: () => ({ params: undefined }), useFocusEffect() {}, NavigationRouteContext: { valor: undefined } },
    'expo-constants': { default: {}, __esModule: true },
    'expo-asset': { Asset: {} },
    'expo-file-system': { Directory, File, Paths: { document: 'doc' } },
    'src/theme/index.ts': cualquiera(),
    'src/assets/bundled.ts': { PACKS_INCLUIDOS: [], bundledModule: () => null, isBundled: () => false, BUNDLED_COUNT: 0 },
    'src/data/contenido.ts': { loadContent: () => ({ packs: { packs: [{ id: 'a', nombre: 'Pack a', orden: 1, mundo: 'm', total_entradas: 9, peso_mb: 1 }], version: 1 }, gramatica: rutas }) },
    'src/data/escenarios.ts': { getEscenarios: () => [] },
    'src/data/repos/frases.ts': { getMediosPorPack: async () => new Map([['a', DEL_PACK]]), getPackEntries: async () => DEL_PACK.map((audio_en) => ({ audio_en, audio_es: null, imagen: null })) },
    'src/data/repos/medios.ts': {
      rutasDescargadas: async () => [...g.tabla],
      resumenMedios: async () => ({ archivos: g.tabla.size, bytes: g.tabla.size * 1_048_576 }),
      registrarMedio: async (r) => g.tabla.add(r), registrarMedios: async (ms) => ms.forEach((m) => g.tabla.add(m.ruta)),
      olvidarMedios: async (rs) => (rs ? rs.forEach((r) => g.tabla.delete(r)) : g.tabla.clear()),
    },
    'src/data/repos/packs.ts': { marcarDescargado: async () => {} },
    'src/estado/useAuthStore.ts': { useAuthStore: (f) => f({ user: { id: 1 } }) },
    'src/services/cuenta/consentimiento.ts': { vigente: async () => true, alGuardar() {} },
    'src/services/fallas.ts': { registrarFalla: async (e) => { throw e; }, sinEsperar() {} },
    'src/services/conexion.ts': { esWifi: () => true, escucharRed: async () => {}, sinConexion: () => false, suscribirRed() {} },
    'src/services/faltaAudio.ts': { avisarFalta() {} },
    'src/services/trasArranque.ts': { trasArranque: (f) => void f() },
    'src/services/bajarMedio.ts': { concurrenciaPermitida: () => 3, bajarConReintentos: async () => (g.bajadas++, 'red') },
    'src/services/paquetesZip.ts': {
      pedirPaquetes: async () => [{ ruta: 'paquetes/uno.zip', bytes: 1000, md5: 'x', archivos: rutas.map(rutaRemota) }],
      bajarPaquete: async (_, __, alAvanzar) => (g.bajadas++, alAvanzar(1000), 'ok'),
      // Saca de 100 en 100, soltando el hilo, hasta que le digan que pare. Lo escrito queda en el disco y en la tabla.
      sacarPaquete: async (_, destinos, seguir, alSacar) => {
        const nombres = [...destinos.keys()];
        for (let i = 0; i < nombres.length; i += 100) {
          if (!seguir()) return false;
          g.zip = 'abierto';
          await respiro(5);
          nombres.slice(i, i + 100).forEach((n) => g.disco.add(n));
          await alSacar(nombres.slice(i, i + 100));
          g.zip = null;
        }
        return true;
      },
    },
    'src/shared/hooks/useSinConexion.ts': { useSinConexion: () => false },
    'src/shared/hooks/useMovimientoReducido.ts': { useMovimientoReducido: () => false },
    'src/shared/ui/HojaConsentimiento.tsx': { useConsentimiento: () => ({ pedir: async () => true, hoja: null }) },
    'src/shared/ui/index.ts': ui,
    'src/shared/ui/SectionTitle.tsx': { SectionTitle: () => null },
    'src/shared/ui/Hoja.tsx': { Hoja: (p) => mundo.jsx('Hoja', p) },
    'src/shared/ui/Button.tsx': { Button: boton },
    'src/shared/ui/FichaIcono.tsx': { FichaIcono: () => null },
    'src/features/ajustes/hooks/useAjustes.ts': { useAjustes: () => ({ nav: { goBack() {}, navigate() {} }, user: null, s: {}, micEstado: {}, notifEstado: {}, reporte: 'listo', cambiar() {}, hoja: null, pedirConsentimiento: async () => true }) },
    'src/domain/perfilInicial.ts': { resumenRespuestas: () => [] },
    ...Object.fromEntries(['ControlesAjustes', 'FilaPrivacidadAnuncios', 'Identidad', 'SeccionRecordatorios', 'SeccionSesion'].map((n) => [`src/features/ajustes/components/${n}.tsx`, { FilaLibre: caja, Toggle: () => null, FilaPrivacidadAnuncios: () => null, Identidad: () => null, SeccionRecordatorios: () => null, SeccionSesion: () => null, SeccionSonido: () => null }])),
  });
  /** `vez` distinta es montarla de nuevo: el montador no olvida el estado de lo que se quita. */
  const pantalla = (archivo, nombre, vez = 1) => {
    const C = mundo.cargar(archivo)[nombre];
    const nodos = () => mundo.aplanar(mundo.montar([mundo.jsx(C, {}, `${nombre}${vez}`)]));
    const texto = () => nodos().map((n) => n.texto ?? '').join(' ').replace(/\s+/g, ' ');
    return {
      nodos, texto,
      botones: (label) => nodos().filter((n) => n.props?.label === label),
      tocar: (label, cual = 0) => nodos().filter((n) => n.props?.label === label).at(cual).props.onPress(),
      dialogo: () => nodos().some((n) => n.type === 'Hoja'),
      barras: () => nodos().filter((n) => n.type === 'Barra').map((n) => n.props.value / n.props.de),
      ver: async () => { texto(); await respiro(20); texto(); await respiro(); return texto(); },
    };
  };
  return {
    g, mundo,
    ajustes: () => pantalla('src/features/ajustes/screens/SettingsScreen.tsx', 'SettingsScreen'),
    descargas: (vez) => pantalla('src/features/ajustes/screens/DownloadsScreen.tsx', 'DownloadsScreen', vez),
    inicio: () => pantalla('src/features/inicio/components/OfertaDescarga.tsx', 'OfertaDescarga'),
    paquete: () => mundo.cargar('src/services/paqueteCompleto.ts'),
    borrado: () => mundo.cargar('src/services/estadoBorrado.ts'),
  };
}

await prueba('la barra se queda quieta si el dato baja, y sigue cuando lo alcanza; el número dice la verdad', () => {
  const g = { bytesTotal: 100 * 1_048_576, bytesFaltan: 0, fase: 'bajando', hechos: 0, total: 100, preparando: null };
  const mundo = crearMundo({
    'src/theme/index.ts': cualquiera(),
    'src/shared/hooks/usePaquete.ts': { usePaquete: () => ({ ...g }) },
    'src/shared/hooks/useSinConexion.ts': { useSinConexion: () => false },
    'src/services/paqueteCompleto.ts': { pausarPaquete: async () => {} },
    'src/services/fallas.ts': { sinEsperar() {} },
    'src/shared/ui/index.ts': { Card: ({ children }) => children, Button: () => null, Icon: () => null, ProgressBar: ({ value }) => mundo.jsx('Barra', { value }) },
  });
  for (const [archivo, nombre] of [['ContadorDescarga', 'ContadorDescarga'], ['TarjetaPaquete', 'TarjetaPaquete']]) {
    const C = mundo.cargar(`src/features/ajustes/components/${archivo}.tsx`)[nombre];
    const pinta = (hay) => {
      Object.assign(g, { hechos: hay, bytesFaltan: (100 - hay) * 1_048_576 });
      const nodos = mundo.aplanar(mundo.montar(mundo.jsx(C, {})));
      return [nodos.find((n) => n.type === 'Barra').props.value, nodos.map((n) => n.texto ?? '').join(' ')];
    };
    const vistos = [10, 43, 32, 40, 46].map(pinta);
    assert.deepEqual(vistos.map(([barra]) => barra), [10, 43, 43, 43, 46], nombre);
    assert.match(vistos[2][1], /32/, 'el número se congeló con la barra');
  }
});

await prueba('Reanimated guarda el valor final de cada animación: la opción que lo olvida está apagada', () => {
  const opcion = 'FORCE_REACT_RENDER_FOR_SETTLED_ANIMATIONS';
  assert.equal(JSON.parse(leer('package.json')).reanimated?.staticFeatureFlags?.[opcion], false);
  // Si la librería le cambia el nombre, apagarla ya no haría nada.
  assert.ok(opcion in JSON.parse(leer('node_modules/react-native-reanimated/src/featureFlags/staticFlags.json')), 'la opción ya no existe en Reanimated');
  assert.match(leer('node_modules/react-native-reanimated/android/build.gradle.kts'), /packageJson\["reanimated"\][\s\S]{0,60}staticFeatureFlags/);
});

await prueba('«Cancelar» cierra el diálogo y no borra nada', async () => {
  const p = telefono({ enDisco: DEL_PACK });
  const a = p.ajustes();
  await a.ver();
  assert.equal(a.dialogo(), false);
  a.tocar('Borrar lo descargado');
  assert.equal(a.dialogo(), true);
  a.tocar('Cancelar');
  assert.equal(a.dialogo(), false, 'el diálogo sigue ahí');
  await respiro(30);
  assert.equal(p.g.disco.size, DEL_PACK.length);
});

await prueba('al confirmar: el diálogo se va, se ve el avance hasta el final y nada bloquea el hilo', async () => {
  const p = telefono({ enDisco: DEL_PACK });
  const a = p.ajustes();
  assert.match(await a.ver(), /1,?000 archivos/);
  // Cuántos archivos se borran sin soltar el hilo.
  let seguidos = 0;
  let maximo = 0;
  p.g.alBorrar = () => { maximo = Math.max(maximo, ++seguidos); setTimeout(() => { seguidos = 0; }, 0); };
  a.tocar('Borrar lo descargado');
  a.tocar('Borrar lo descargado', -1);
  assert.equal(a.dialogo(), false, 'el diálogo sigue después de confirmar');
  assert.match(a.texto(), /Borrando…/);
  assert.ok(p.g.disco.size > 0, 'borró todo antes de poder pintar');
  const avances = new Set();
  while (p.borrado().avanceBorrado()) {
    const t = a.texto();
    assert.match(t, /Borrando…/);
    assert.equal(a.botones('Borrar lo descargado').length, 0, 'se puede volver a pedir');
    avances.add(a.barras()[0]);
    await respiro(1);
  }
  const orden = [...avances];
  assert.ok(orden.length >= 3, `solo se vieron ${orden.length} avances`);
  assert.deepEqual(orden, [...orden].sort((x, y) => x - y), 'el avance retrocede');
  assert.ok(maximo <= 50, `borra ${maximo} archivos sin soltar el hilo`);
  assert.match(await a.ver(), /Nada todavía/);
  assert.doesNotMatch(a.texto(), /Borrando/);
  assert.deepEqual([p.g.disco.size, p.g.tabla.size], [0, 0]);
});

await prueba('mientras se borra no se descarga: ni «Descargar todo», ni un pack, ni un archivo suelto', async () => {
  const p = telefono({ enDisco: TODAS.slice(1000, 3000) });
  const d = p.descargas();
  await d.ver();
  assert.equal(d.botones('Seguir descargando').length, 1);
  assert.equal(d.botones('Descargar')[0].props.disabled, false);
  const fin = p.mundo.cargar('src/services/borrarMedios.ts').borrarDescargados();
  const t = d.texto();
  assert.match(t, /Borrando…/);
  assert.doesNotMatch(t, /\[(Descargar todo|Seguir descargando)\]/);
  assert.equal(d.botones('Descargar')[0].props.disabled, true);
  assert.equal(d.barras().length, 1, 'las barras de la descarga siguen montadas: guardarían su tope de antes');
  // Ni aunque el toque llegue por otro lado (Inicio, un enlace, la precarga).
  const pack = p.mundo.cargar('src/services/descargas.ts').downloadPack(1, 'a', () => {}, () => true);
  await p.paquete().descargarTodo();
  assert.equal(await p.mundo.cargar('src/services/media.ts').descargar('aud/9999_en.mp3'), false);
  assert.equal((await pack).kind, 'error');
  assert.ok(p.borrado().avanceBorrado(), 'ya había terminado: no probó nada');
  assert.equal(p.g.bajadas, 0);
  await fin;
  // Descargas se pone al día sola, y sus barras vuelven a montarse desde cero.
  assert.match(await d.ver(), /\[Descargar todo\]/);
  const nueva = p.descargas(2);
  await nueva.ver();
  assert.deepEqual(nueva.barras(), [0, 0]);
  assert.equal(d.botones('Descargar')[0].props.disabled, false);
});

await prueba('borrar a media descarga: primero se detiene, y no queda nada', async () => {
  const p = telefono({ rutas: TODAS.slice(0, 3000) });
  void p.paquete().descargarTodo();
  for (let i = 0; i < 400 && p.g.tabla.size < 500; i++) await respiro(5);
  assert.ok(p.g.tabla.size >= 500 && p.g.tabla.size < 3000);
  let encimados = 0;
  p.g.alBorrar = () => { if (p.g.zip) encimados++; };
  await p.mundo.cargar('src/services/borrarMedios.ts').borrarDescargados();
  assert.equal(encimados, 0, 'borra con la descarga todavía sacando archivos');
  await respiro(50);
  assert.deepEqual([p.g.disco.size, p.g.tabla.size, p.paquete().estadoPaquete().fase], [0, 0, 'quieto']);
});

await prueba('Inicio y Descargas dicen el mismo total', async () => {
  const p = telefono();
  const inicio = await p.inicio().ver();
  const descargas = await p.descargas().ver();
  const [, enInicio] = /unos ([\d.,]+) MB/.exec(inicio);
  const [, enDescargas] = /de ([\d.,]+) MB en tu teléfono/.exec(descargas);
  const [, falta] = /Faltan unos ([\d.,]+) MB/.exec(descargas);
  assert.equal(enDescargas, falta);
  assert.equal(Number(enInicio), Math.round(Number(enDescargas)), `Inicio dice ${enInicio} y Descargas ${enDescargas}`);
  assert.deepEqual([enInicio, enDescargas], ['368', '367.9']);
});

console.log(`\ncheck:borrar-descargas: ${total} pruebas ok`);
