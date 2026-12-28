/**
 * Lo que la pantalla Descargas dice mientras baja todo Wero: npm run check:descarga-pantalla
 *
 * Monta la pantalla real con el servicio real de «Descargar todo»; solo son de mentira la red, el disco y la base.
 *  - al sacar un zip dice «Preparando archivos… (pack X de N)» y la barra avanza;
 *  - los packs y el contador se ponen al día solos;
 *  - lo que hay más lo que falta da siempre el mismo total, y ese total es el peso real.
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
const { PESOS, PAQUETE_MB, parteDe, pesoEstimado, rutaRemota } = await importarTs('src/config/medios.ts');
const MB = 1_048_576;
/** Más que AVISO_MS: el servicio no avisa más seguido. */
const respiro = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const AVISO = 420;

const rutas = (n, id) => Array.from({ length: n }, (_, i) => `aud/${id + i}_en.mp3`);
const porPack = new Map([['a', rutas(100, 1000)], ['b', rutas(100, 2000)]]);
const gramatica = Array.from({ length: 100 }, (_, i) => `aud/gram/g${i}.mp3`);
const zip = (n, suyas) => ({ ruta: `paquetes/${n}.zip`, bytes: 1000, md5: 'x', archivos: suyas.map(rutaRemota) });
const publicados = [zip('uno', porPack.get('a')), zip('dos', porPack.get('b')), zip('tres', gramatica)];
const PACKS = ['a', 'b'].map((id) => ({ id, nombre: `Pack ${id}`, orden: 1, mundo: 'm', total_entradas: 100, peso_mb: 1.5 }));

function telefono({ enDisco = [], descargar } = {}) {
  const g = { enDisco: new Set(enDisco), pausas: [], red: true };
  /** Un punto donde la descarga espera a que la prueba mire. */
  const alto = (donde) => new Promise((seguir) => g.pausas.push({ donde, seguir }));
  const caja = ({ children }) => children;
  const boton = ({ label, onPress }) => mundo.jsx('Pressable', { onPress, label, children: `[${label}]` });
  const contenido = { packs: { packs: PACKS, version: 1 }, gramatica: { temas: gramatica } };
  const medios = {
    suscribir() {}, invalidate() {}, isBundled: () => false, packIncluido: () => false, redPermite: () => g.red, fileFor: (r) => r,
    anotarDescargados: async (rs) => rs.forEach((r) => g.enDisco.add(r)),
    descargar: descargar ?? (async (r) => (g.enDisco.add(r), true)),
  };
  const mundo = crearMundo({
    '@react-native-async-storage/async-storage': { default: { getItem: async () => null, setItem: async () => {} }, __esModule: true },
    '@react-navigation/native': { useNavigation: () => ({ goBack() {} }), useRoute: () => ({ params: undefined }), useFocusEffect() {}, NavigationRouteContext: { valor: undefined } },
    'expo-file-system': { Directory: class {}, File: class {} },
    'src/theme/index.ts': cualquiera(),
    'src/data/contenido.ts': { loadContent: () => contenido },
    'src/data/escenarios.ts': { getEscenarios: () => [] },
    'src/data/repos/frases.ts': { getMediosPorPack: async () => porPack, getPackEntries: async (id) => porPack.get(id).map((audio_en) => ({ audio_en, audio_es: null, imagen: null })) },
    'src/data/repos/medios.ts': { rutasDescargadas: async () => [...g.enDisco] },
    'src/data/repos/packs.ts': { marcarDescargado: async () => {} },
    'src/estado/useAuthStore.ts': { useAuthStore: (f) => f({ user: { id: 1 } }) },
    'src/services/cuenta/consentimiento.ts': { vigente: async () => true },
    'src/services/fallas.ts': { registrarFalla: async (e) => { throw e; }, sinEsperar() {} },
    'src/services/media.ts': medios,
    'src/services/paquetesZip.ts': {
      pedirPaquetes: async () => publicados,
      bajarPaquete: async (p, _, alAvanzar) => {
        alAvanzar(0);
        alAvanzar(p.bytes / 2);
        await alto(`bajando ${p.ruta}`);
        alAvanzar(p.bytes);
        return 'ok';
      },
      sacarPaquete: async (p, destinos, seguir, alSacar) => {
        const todas = [...destinos.keys()];
        await alto(`sacando ${p.ruta}`);
        await alSacar(todas.slice(0, 50));
        await alto(`a medias ${p.ruta}`);
        if (!seguir()) return false;
        await alSacar(todas.slice(50));
        return true;
      },
    },
    'src/shared/hooks/useSinConexion.ts': { useSinConexion: () => false },
    'src/shared/ui/HojaConsentimiento.tsx': { useConsentimiento: () => ({ pedir: async () => true, hoja: null }) },
    'src/shared/ui/index.ts': {
      Card: caja, Screen: caja, Header: () => null, EmptyState: () => null, Button: boton, pedirRecompensa: async () => 'visto', razonMuro: () => '',
      Carga: ({ carga, children }) => (carga.datos ? children(carga.datos) : null),
      Icon: ({ accessibilityLabel }) => mundo.jsx('Text', { children: accessibilityLabel ? `(${accessibilityLabel})` : '' }),
      ProgressBar: ({ value, total: de }) => mundo.jsx('Barra', { value, de }),
    },
  });
  const { DownloadsScreen } = mundo.cargar('src/features/ajustes/screens/DownloadsScreen.tsx');
  const nodos = () => mundo.aplanar(mundo.montar(mundo.jsx(DownloadsScreen, {})));
  const texto = () => nodos().map((n) => n.texto ?? '').join(' ').replace(/\s+/g, ' ');
  return {
    g,
    texto,
    servicio: mundo.cargar('src/services/paqueteCompleto.ts'),
    barra: () => nodos().find((n) => n.type === 'Barra').props.value,
    tocar: (label, cual = 0) => nodos().filter((n) => n.props?.label === label)[cual].props.onPress(),
    /** Dibuja, deja correr lo que se pidió y vuelve a dibujar. */
    ver: async () => { texto(); await respiro(); await respiro(); return texto(); },
    async hasta(donde) {
      for (let i = 0; i < 200 && !g.pausas.some((p) => p.donde.startsWith(donde)); i++) await respiro(2);
      const i = g.pausas.findIndex((p) => p.donde.startsWith(donde));
      assert.ok(i >= 0, `nunca llegó a «${donde}»`);
      return g.pausas.splice(i, 1)[0].seguir;
    },
  };
}

/** Los tres números que se ven, en MB. */
function numeros(t) {
  const [, hay, de] = /([\d.,]+) MB de ([\d.,]+) MB en tu teléfono/.exec(t);
  const falta = /Faltan unos ([\d.,]+) MB/.exec(t)?.[1] ?? '0';
  return { hay: Number(hay), de: Number(de), falta: Number(falta) };
}
const cuadra = ({ hay, de, falta }) => assert.ok(Math.abs(hay + falta - de) < 0.051 || falta === 0.1, `${hay} + ${falta} no da ${de}`);
const bajados = (t) => (t.match(/\(Ya está en tu teléfono\)/g) ?? []).length;

await prueba('toda la descarga: texto al preparar, barra que avanza, packs y contador al día sin salir', async () => {
  const p = telefono();
  const inicio = await p.ver();
  assert.deepEqual([numeros(inicio).hay, bajados(inicio)], [0, 0]);
  cuadra(numeros(inicio));
  const { de } = numeros(inicio);
  p.tocar('Descargar todo');
  let antes = -1;
  let hayAntes = -1;
  const mira = async () => {
    await respiro(AVISO);
    const t = await p.ver();
    const n = numeros(t);
    cuadra(n);
    assert.equal(n.de, de, 'el total cambió a media descarga');
    assert.ok(n.hay >= hayAntes, 'el contador bajó');
    assert.ok(p.barra() > antes, `la barra no avanzó: ${antes} → ${p.barra()}`);
    [antes, hayAntes] = [p.barra(), n.hay];
    return t;
  };
  for (const [i, nombre] of ['uno', 'dos', 'tres'].entries()) {
    const bajar = await p.hasta(`bajando paquetes/${nombre}`);
    const bajando = await mira();
    assert.doesNotMatch(bajando, /Preparando/);
    if (i === 0) {
      const mitad = (50 * pesoEstimado(porPack.get('a')[0])) / MB;
      assert.ok(Math.abs(numeros(bajando).hay - mitad) < 0.1, `a medio zip el contador dice ${numeros(bajando).hay} y van ${mitad}`);
    }
    assert.equal(bajados(bajando), Math.min(i, 2), 'un pack ya completo no tiene su palomita');
    bajar();
    const sacar = await p.hasta('sacando');
    assert.match(await mira(), new RegExp(`Preparando archivos… \\(pack ${i + 1} de 3\\)`));
    sacar();
    const terminar = await p.hasta('a medias');
    await mira();
    terminar();
  }
  await respiro(20);
  const fin = await p.ver();
  assert.match(fin, /ya están en tu teléfono/);
  assert.deepEqual([numeros(fin), bajados(fin)], [{ hay: de, de, falta: 0 }, 2]);
  assert.doesNotMatch(fin, /Preparando|\[Descargar\]/);
});

await prueba('si solo falta un zip, dice su lugar entre todos; en pausa ya no dice «Preparando»', async () => {
  const p = telefono({ enDisco: [...porPack.get('a'), ...porPack.get('b')] });
  await p.ver();
  p.tocar('Seguir descargando');
  (await p.hasta('bajando'))();
  const sacar = await p.hasta('sacando');
  assert.match(await p.ver(), /pack 3 de 3/);
  p.tocar('Pausar');
  const t = await p.ver();
  assert.match(t, /En pausa/);
  assert.doesNotMatch(t, /Preparando/);
  sacar();
});

await prueba('bajar un pack suelto también mueve el contador', async () => {
  const p = telefono();
  const { de } = numeros(await p.ver());
  await p.tocar('Descargar');
  await respiro(20);
  const t = await p.ver();
  assert.equal(bajados(t), 1);
  assert.ok(numeros(t).hay > 0);
  assert.equal(numeros(t).de, de);
  cuadra(numeros(t));
});

await prueba('lo que no se pudo bajar sigue contando como faltante', async () => {
  const p = telefono({ enDisco: [...porPack.get('a'), ...porPack.get('b'), ...gramatica.slice(0, 60)], descargar: async (r) => r !== gramatica[60] });
  await p.ver();
  await p.servicio.descargarTodo();
  const e = p.servicio.estadoPaquete();
  assert.deepEqual([e.fase, e.hechos, Math.round(e.bytesFaltan)], ['fallo', 299, Math.round(pesoEstimado(gramatica[60]))]);
});

await prueba('el peso sale de lo medido en el bucket: la suma de todo es el total que se anuncia', () => {
  const casos = { 'aud/200_en_lento.mp3': 'frases', 'aud/esc/esc01_a1n1.mp3': 'esc', 'aud/gram/x.mp3': 'gram', 'aud/phrasal/1.mp3': 'phrasal', 'aud/caza/c.mp3': 'otros', 'img/err/e.webp': 'img', 'img/200.webp': 'img' };
  for (const [ruta, parte] of Object.entries(casos)) assert.equal(parteDe(ruta), parte, ruta);
  const real = Object.values(PESOS).reduce((s, [, bytes]) => s + bytes, 0);
  const suma = Object.entries({ frases: 'aud/200_en.mp3', esc: 'aud/esc/x.mp3', gram: 'aud/gram/x.mp3', phrasal: 'aud/phrasal/x.mp3', otros: 'aud/err/x.mp3', img: 'img/200.webp' })
    .reduce((s, [parte, ruta]) => s + PESOS[parte][0] * pesoEstimado(ruta), 0);
  assert.ok(Math.abs(suma - real) < 1);
  assert.equal(PAQUETE_MB, Math.round(real / MB));
  // Los packs son solo una parte (las frases): nunca pesan más que todo.
  const packs = JSON.parse(leer('assets/data/packs.json')).packs.reduce((s, x) => s + x.peso_mb, 0);
  const frasesEImagenes = (PESOS.frases[1] + PESOS.img[1]) / MB;
  assert.ok(packs > 0 && packs <= frasesEImagenes, `los packs dicen ${packs} MB y sus partes pesan ${frasesEImagenes}`);
});

console.log(`\ncheck:descarga-pantalla: ${total} pruebas ok`);
